// Servicios PetVida: catálogo, órdenes pagadas en línea, laboratorio, teleconsulta, planes, tienda y reservas.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, terminar, pedir, usuario, clinica, admin, enviados, firmar } from './ayuda.js';

let A, B, adminA, vetA, recA, adminB, carla, diego, toby, mishi;
const cat = {};
const aviso = (pagoId, monto, ref) => { const s = JSON.stringify({ pago_id: pagoId, referencia: ref, monto_centavos: monto }); return pedir('POST', '/api/pagos/aviso', { crudo: s, headers: { 'content-type': 'application/json', 'x-firma': firmar(s) } }); };
const enHoras = (h) => new Date(Date.now() + h * 3600e3).toISOString();
async function entrarApp(tel) {
  await pedir('POST', '/api/app/codigo', { body: { telefono: tel } });
  const codigo = /código es (\d{6})/.exec(enviados.at(-1).mensaje)[1];
  return (await pedir('POST', '/api/app/ingresar', { body: { telefono: tel, codigo } })).body.token;
}
const comprar = (token, body) => pedir('POST', '/api/app/ordenes', { token, body: { clinica_id: A, medio: 'tarjeta', ...body } });
const stock = async (id) => (await admin.query('SELECT stock FROM kv.catalogo WHERE id = $1', [id])).rows[0].stock;

before(async () => {
  await iniciar();
  A = await clinica('Clínica Los Pinos', 'lospinos'); B = await clinica('Vet Sur', 'vetsur');
  adminA = await usuario('admin@lospinos.bo', 'admin_clinica', A); vetA = await usuario('vet@lospinos.bo', 'veterinario', A);
  recA = await usuario('rec@lospinos.bo', 'recepcion', A); adminB = await usuario('admin@vetsur.bo', 'admin_clinica', B);
  const reg = async (tok, nombre, tel, mascota) => (await pedir('POST', '/api/pacientes', { token: tok, body: { propietario: { nombre, telefono: tel }, mascota: { nombre: mascota, especie: 'canino' } } })).body.mascotaId;
  toby = await reg(recA, 'Carla Méndez', '+59170000021', 'Toby');
  mishi = await reg(adminB, 'Diego Rojas', '+59170000055', 'Mishi');
  carla = await entrarApp('+59170000021'); diego = await entrarApp('+59170000055');
});
after(terminar);

test('catálogo: lo publica la administración; cada clínica ve el suyo; el propietario ve el de sus clínicas', async () => {
  const alta = (tok, body) => pedir('POST', '/api/catalogo', { token: tok, body });
  cat.alimento = (await alta(adminA, { tipo: 'producto', nombre: 'Alimento Premium 15 kg', categoria: 'Alimentos', precio_centavos: 25000, stock: 5 })).body.id;
  cat.antipulgas = (await alta(adminA, { tipo: 'producto', nombre: 'Antipulgas', categoria: 'Medicamentos', precio_centavos: 7000, stock: 2 })).body.id;
  cat.hemograma = (await alta(adminA, { tipo: 'analisis', nombre: 'Hemograma', precio_centavos: 12000, detalle: { muestra: 'Sangre' } })).body.id;
  cat.tele = (await alta(adminA, { tipo: 'teleconsulta', nombre: 'Teleconsulta general', precio_centavos: 12000 })).body.id;
  cat.plan = (await alta(adminA, { tipo: 'plan', nombre: 'Bienestar Canino', precio_centavos: 9900, detalle: { coberturas: ['Consultas', 'Vacunas'] } })).body.id;
  cat.hotel = (await alta(adminA, { tipo: 'hospedaje', nombre: 'Hospedaje estándar', precio_centavos: 12000 })).body.id;
  assert.ok(Object.values(cat).every(Boolean));
  assert.equal((await alta(vetA, { tipo: 'producto', nombre: 'Collar', precio_centavos: 100, stock: 1 })).status, 403);
  assert.equal((await alta(adminA, { tipo: 'analisis', nombre: 'Sin stock', precio_centavos: 100, stock: 3 })).status, 400);
  assert.equal((await pedir('GET', '/api/catalogo', { token: adminB })).body.catalogo.length, 0, 'Vet Sur no ve el catálogo de Los Pinos');
  const app = (await pedir('GET', '/api/app/catalogo', { token: carla })).body.catalogo;
  assert.equal(app.length, 6);
  assert.ok(!('stock' in app[0]), 'el propietario no ve el stock exacto');
  assert.equal((await pedir('GET', '/api/app/catalogo', { token: diego })).body.catalogo.length, 0);
});

test('tienda: el total lo calcula la base, el stock se reserva y sólo el aviso del banco activa el pedido', async () => {
  const r = await comprar(carla, { tipo: 'producto', items: [{ catalogo_id: cat.alimento, cantidad: 2 }, { catalogo_id: cat.antipulgas }], entrega: 'delivery', direccion: 'Av. Banzer 4to anillo, casa 12' });
  assert.equal(r.status, 201);
  assert.equal(r.body.total_centavos, 2 * 25000 + 7000);
  assert.equal(await stock(cat.alimento), 3);
  const o = (await pedir('GET', '/api/ordenes?tipo=producto', { token: recA })).body.ordenes[0];
  assert.equal(o.estado, 'pendiente_pago');
  assert.equal(o.pago.estado, 'pendiente');
  const forzar = await pedir('PATCH', `/api/ordenes/${o.id}`, { token: adminA, body: { estado: 'pagado' } });
  assert.equal(forzar.status, 409); assert.equal(forzar.body.error, 'KV021');
  const av = await aviso(r.body.pagoId, r.body.total_centavos, 'TRX-9001'); assert.equal(av.body.resultado, 'confirmado', JSON.stringify(av.body));
  let mia = (await pedir('GET', '/api/app/ordenes', { token: carla })).body.ordenes[0];
  assert.equal(mia.estado, 'pagado'); assert.equal(mia.pago.estado, 'confirmado'); assert.ok(!('telefono' in mia));
  for (const e of ['preparando', 'en_camino', 'entregado']) assert.equal((await pedir('PATCH', `/api/ordenes/${o.id}`, { token: recA, body: { estado: e } })).status, 200);
  const salto = await pedir('PATCH', `/api/ordenes/${o.id}`, { token: recA, body: { estado: 'preparando' } });
  assert.equal(salto.body.error, 'KV020');
  // falta de stock y cancelación antes de pagar
  assert.equal((await comprar(carla, { tipo: 'producto', items: [{ catalogo_id: cat.antipulgas, cantidad: 5 }], entrega: 'retiro' })).body.error, 'KV035');
  const r2 = await comprar(carla, { tipo: 'producto', items: [{ catalogo_id: cat.antipulgas }], entrega: 'retiro' });
  assert.equal(await stock(cat.antipulgas), 0);
  assert.equal((await pedir('POST', `/api/app/ordenes/${r2.body.ordenId}/cancelar`, { token: carla })).status, 200);
  assert.equal(await stock(cat.antipulgas), 1, 'el stock reservado vuelve');
  assert.equal((await aviso(r2.body.pagoId, r2.body.total_centavos, 'TRX-9002')).body.error, 'estado_rechazado');
  assert.equal((await comprar(carla, { tipo: 'producto', items: [{ catalogo_id: cat.alimento }], entrega: 'delivery', direccion: '' })).body.error, 'KV037');
});

test('pago en línea que vence: la orden se cancela y el stock vuelve', async () => {
  const r = await comprar(carla, { tipo: 'producto', items: [{ catalogo_id: cat.alimento }], entrega: 'retiro', medio: 'qr' });
  assert.equal(await stock(cat.alimento), 2);
  await admin.query(`UPDATE kv.pagos SET vence_en = now() - interval '1 minute' WHERE id = $1`, [r.body.pagoId]);
  await admin.query('SELECT kv.pagos_vencer()');
  const o = (await admin.query('SELECT estado FROM kv.ordenes WHERE id = $1', [r.body.ordenId])).rows[0];
  assert.equal(o.estado, 'cancelada');
  assert.equal(await stock(cat.alimento), 3);
});

test('laboratorio: resultados sólo del veterinario, el propietario los ve cuando están validados', async () => {
  const r = await comprar(carla, { tipo: 'analisis', mascota_id: toby, items: [{ catalogo_id: cat.hemograma }] });
  await aviso(r.body.pagoId, r.body.total_centavos, 'TRX-LAB-1');
  const id = r.body.ordenId;
  const res = [{ parametro: 'Eritrocitos', valor: '6.8', unidad: 'x10⁶/µL', ref_min: 5.5, ref_max: 8.5 }, { parametro: 'Leucocitos', valor: '18.2', unidad: 'x10³/µL', ref_min: 6, ref_max: 17 }];
  assert.equal((await pedir('PATCH', `/api/ordenes/${id}`, { token: recA, body: { estado: 'muestra_tomada' } })).status, 200);
  const rec = await pedir('PATCH', `/api/ordenes/${id}`, { token: recA, body: { resultados: res } });
  assert.equal(rec.body.error, 'KV023');
  assert.equal((await pedir('PATCH', `/api/ordenes/${id}`, { token: vetA, body: { estado: 'en_proceso' } })).status, 200);
  assert.equal((await pedir('PATCH', `/api/ordenes/${id}`, { token: vetA, body: { estado: 'resultado_listo' } })).body.error, 'KV025');
  assert.equal((await pedir('GET', '/api/app/ordenes?tipo=analisis', { token: carla })).body.ordenes[0].resultados, null);
  assert.equal((await pedir('PATCH', `/api/ordenes/${id}`, { token: vetA, body: { resultados: res, estado: 'resultado_listo' } })).status, 200);
  const mia = (await pedir('GET', '/api/app/ordenes?tipo=analisis', { token: carla })).body.ordenes[0];
  assert.equal(mia.resultados.length, 2); assert.ok(mia.validado_en);
  assert.equal((await pedir('GET', '/api/ordenes?tipo=analisis', { token: recA })).body.ordenes[0].resultados, 'reservado');
  assert.equal((await pedir('PATCH', `/api/ordenes/${id}`, { token: vetA, body: { resultados: [res[0]] } })).body.error, 'KV024');
  const ficha = await pedir('GET', `/api/pacientes/${toby}`, { token: vetA });
  assert.equal(ficha.body.servicios.find((s) => s.tipo === 'analisis').resultados.length, 2);
});

test('teleconsulta, plan y hospedaje: fechas, precio por noche, sala de video y aislamiento', async () => {
  assert.equal((await comprar(carla, { tipo: 'teleconsulta', mascota_id: toby, items: [{ catalogo_id: cat.tele }], inicio: enHoras(-1) })).body.error, 'KV036');
  const t = await comprar(carla, { tipo: 'teleconsulta', mascota_id: toby, items: [{ catalogo_id: cat.tele }], inicio: enHoras(3), medio: 'billetera' });
  let mia = (await pedir('GET', '/api/app/ordenes?tipo=teleconsulta', { token: carla })).body.ordenes[0];
  assert.equal(mia.datos.sala, undefined, 'sin sala antes de pagar');
  await aviso(t.body.pagoId, t.body.total_centavos, 'TRX-TELE-1');
  mia = (await pedir('GET', '/api/app/ordenes?tipo=teleconsulta', { token: carla })).body.ordenes[0];
  assert.equal(mia.estado, 'confirmada'); assert.match(mia.datos.sala, /^https:\/\/meet\.jit\.si\/PetVida-[0-9a-f]{24}$/);
  for (const e of ['en_curso', 'finalizada']) assert.equal((await pedir('PATCH', `/api/ordenes/${t.body.ordenId}`, { token: vetA, body: { estado: e } })).status, 200);

  const p = await comprar(carla, { tipo: 'plan', mascota_id: toby, items: [{ catalogo_id: cat.plan }] });
  await aviso(p.body.pagoId, 9900, 'TRX-PLAN-1');
  const plan = (await admin.query('SELECT estado, fin - inicio AS dur FROM kv.ordenes WHERE id = $1', [p.body.ordenId])).rows[0];
  assert.equal(plan.estado, 'activa'); assert.equal(plan.dur.months ?? plan.dur.days >= 28, plan.dur.months ? 1 : true);

  const h = await comprar(carla, { tipo: 'hospedaje', mascota_id: toby, items: [{ catalogo_id: cat.hotel }], inicio: enHoras(24), fin: enHoras(24 + 72) });
  assert.equal(h.body.total_centavos, 3 * 12000, '3 noches');
  await aviso(h.body.pagoId, h.body.total_centavos, 'TRX-HOT-1');
  assert.equal((await pedir('PATCH', `/api/ordenes/${h.body.ordenId}`, { token: recA, body: { estado: 'confirmada', personal: 'Luis (cuidador)' } })).status, 200);

  // otro propietario no puede contratar para Toby ni ver sus órdenes; otra clínica no las ve ni las cambia
  assert.equal((await pedir('POST', '/api/app/ordenes', { token: diego, body: { clinica_id: A, tipo: 'analisis', mascota_id: toby, items: [{ catalogo_id: cat.hemograma }], medio: 'qr' } })).body.error, 'KV010');
  assert.equal((await pedir('POST', '/api/app/ordenes', { token: diego, body: { clinica_id: A, tipo: 'analisis', mascota_id: mishi, items: [{ catalogo_id: cat.hemograma }], medio: 'qr' } })).body.error, 'KV032');
  assert.equal((await pedir('GET', '/api/app/ordenes', { token: diego })).body.ordenes.length, 0);
  assert.equal((await pedir('GET', '/api/ordenes', { token: adminB })).body.ordenes.length, 0);
  assert.equal((await pedir('PATCH', `/api/ordenes/${h.body.ordenId}`, { token: adminB, body: { estado: 'en_curso' } })).status, 404);
});

test('panel: indicadores de la clínica; los ingresos no se muestran al veterinario', async () => {
  const a = (await pedir('GET', '/api/panel', { token: adminA })).body;
  assert.equal(a.pacientes, 1); assert.equal(a.planes_activos, 1);
  assert.ok(a.ingresos_mes >= 57000);
  assert.equal(a.mas_vendidos[0].nombre, 'Alimento Premium 15 kg');
  assert.equal(a.atendidos_por_mes.length, 8);
  assert.equal(a.servicios_90d.Laboratorio, 1);
  const v = (await pedir('GET', '/api/panel', { token: vetA })).body;
  assert.equal(v.ingresos_mes, null);
  assert.equal((await pedir('GET', '/api/panel', { token: carla })).status, 403);
});
