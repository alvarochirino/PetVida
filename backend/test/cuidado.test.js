// Cuidado integral (004): urgencias sin pago previo, emergencia en viaje, visita a domicilio, tratamiento
// ambulatorio, traspaso de pacientes con historial, seguros externos por departamento y consejos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, terminar, pedir, usuario, clinica, admin, enviados, firmar } from './ayuda.js';

let A, B, adminA, vetA, recA, cajaA, adminB, vetB, carla, diego, toby, mishi;
const cat = {};
const aviso = (pagoId, monto, ref) => { const s = JSON.stringify({ pago_id: pagoId, referencia: ref, monto_centavos: monto }); return pedir('POST', '/api/pagos/aviso', { crudo: s, headers: { 'content-type': 'application/json', 'x-firma': firmar(s) } }); };
const enHoras = (h) => new Date(Date.now() + h * 3600e3).toISOString();
async function entrarApp(tel) {
  await pedir('POST', '/api/app/codigo', { body: { telefono: tel } });
  const codigo = /código es (\d{6})/.exec(enviados.at(-1).mensaje)[1];
  return (await pedir('POST', '/api/app/ingresar', { body: { telefono: tel, codigo } })).body.token;
}
const urgencia = (token, body) => pedir('POST', '/api/app/urgencias', { token, body });
const ultimoA = (tel) => enviados.filter((m) => m.telefono === tel).at(-1)?.mensaje ?? '';

before(async () => {
  await iniciar();
  A = await clinica('Clínica Los Pinos', 'lospinos'); B = await clinica('Vet Cochabamba', 'vetcocha');
  adminA = await usuario('admin@lospinos.bo', 'admin_clinica', A); vetA = await usuario('vet@lospinos.bo', 'veterinario', A);
  recA = await usuario('rec@lospinos.bo', 'recepcion', A); cajaA = await usuario('caja@lospinos.bo', 'finanzas', A);
  adminB = await usuario('admin@vetcocha.bo', 'admin_clinica', B); vetB = await usuario('vet@vetcocha.bo', 'veterinario', B);
  const reg = async (tok, nombre, tel, mascota, especie) => (await pedir('POST', '/api/pacientes', { token: tok, body: { propietario: { nombre, telefono: tel }, mascota: { nombre: mascota, especie } } })).body.mascotaId;
  toby = await reg(recA, 'Carla Méndez', '+59170000021', 'Toby', 'canino');
  mishi = await reg(adminB, 'Diego Rojas', '+59170000055', 'Mishi', 'felino');
  carla = await entrarApp('+59170000021'); diego = await entrarApp('+59170000055');
  assert.equal((await pedir('PATCH', '/api/clinica/perfil', { token: adminA, body: { departamento: 'Santa Cruz', ciudad: 'Santa Cruz de la Sierra', emergencias_24h: true } })).status, 200);
  assert.equal((await pedir('PATCH', '/api/clinica/perfil', { token: vetA, body: { departamento: 'Santa Cruz' } })).status, 403);
  const alta = (tok, body) => pedir('POST', '/api/catalogo', { token: tok, body });
  cat.emerA = (await alta(adminA, { tipo: 'emergencia', nombre: 'Emergencia 24 h', precio_centavos: 30000 })).body.id;
  cat.ambA = (await alta(adminA, { tipo: 'ambulancia', nombre: 'Ambulancia urbana', precio_centavos: 20000 })).body.id;
  cat.dom = (await alta(adminA, { tipo: 'domicilio', nombre: 'Consulta a domicilio', precio_centavos: 25000 })).body.id;
  cat.emerB = (await alta(adminB, { tipo: 'emergencia', nombre: 'Emergencias', precio_centavos: 28000 })).body.id;
  // historia firmada de Toby en Los Pinos
  const acto = (await pedir('POST', `/api/pacientes/${toby}/actos`, { token: vetA, body: { tipo: 'consulta', motivo: 'Otitis externa', contenido: { diagnostico: 'Otitis bacteriana' } } })).body.id;
  await pedir('POST', `/api/actos/${acto}/firmar`, { token: vetA });
  const actoB = (await pedir('POST', `/api/pacientes/${mishi}/actos`, { token: vetB, body: { tipo: 'consulta', motivo: 'Control anual' } })).body.id;
  await pedir('POST', `/api/actos/${actoB}/firmar`, { token: vetB });
});
after(terminar);

test('urgencias: se piden sin pagar, la clínica avanza el flujo y la familia recibe avisos', async () => {
  const r = await urgencia(carla, { clinica_id: A, tipo: 'emergencia', mascota_id: toby, sintomas: 'Comió chocolate hace 20 minutos' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.nuevoPaciente, false);
  const o = (await pedir('GET', '/api/ordenes?tipo=emergencia,ambulancia', { token: recA })).body.ordenes[0];
  assert.equal(o.estado, 'alerta'); assert.equal(o.pago, null, 'no se crea ningún cobro previo'); assert.equal(o.datos.pago, 'en_clinica');
  const otra = await urgencia(carla, { clinica_id: A, tipo: 'ambulancia', mascota_id: toby, sintomas: 'Empeoró', direccion: 'Calle 1 #23, Equipetrol' });
  assert.equal(otra.body.error, 'KV041');
  assert.equal((await pedir('PATCH', `/api/ordenes/${o.id}`, { token: recA, body: { triage: 'rojo' } })).status, 403, 'el triaje lo define el equipo clínico');
  assert.equal((await pedir('PATCH', `/api/ordenes/${o.id}`, { token: vetA, body: { triage: 'naranja', estado: 'recibida', eta_min: 10 } })).status, 200);
  assert.match(ultimoA('+59170000021'), /recibió la alerta de Toby.*10 min/);
  assert.equal((await pedir('POST', `/api/app/ordenes/${o.id}/cancelar`, { token: carla })).body.error, 'KV026');
  assert.equal((await pedir('PATCH', `/api/ordenes/${o.id}`, { token: recA, body: { estado: 'finalizada' } })).body.error, 'KV020');
  await pedir('PATCH', `/api/ordenes/${o.id}`, { token: vetA, body: { estado: 'en_atencion' } });
  assert.equal((await pedir('PATCH', `/api/ordenes/${o.id}`, { token: vetA, body: { estado: 'finalizada', reporte: 'Se indujo el vómito; alta con control en 24 h.' } })).status, 200);
  const sinDir = await urgencia(carla, { clinica_id: A, tipo: 'ambulancia', mascota_id: toby, sintomas: 'Convulsiona' });
  assert.equal(sinDir.body.error, 'KV037');
  const amb = await urgencia(carla, { clinica_id: A, tipo: 'ambulancia', mascota_id: toby, sintomas: 'Convulsiona', direccion: 'Calle 1 #23, Equipetrol' });
  assert.equal((await pedir('POST', `/api/app/ordenes/${amb.body.ordenId}/cancelar`, { token: carla })).status, 200, 'antes de que la tomen se puede cancelar');
  assert.equal((await pedir('POST', '/api/app/ordenes', { token: carla, body: { clinica_id: A, tipo: 'emergencia', mascota_id: toby, items: [{ catalogo_id: cat.emerA }], medio: 'tarjeta' } })).status, 400,
    'las urgencias no pasan por la compra en línea');
});

test('emergencia en viaje: sólo clínicas 24 h; la clínica queda vinculada y ve el historial 72 h', async () => {
  const no = await urgencia(carla, { clinica_id: B, tipo: 'emergencia', mascota_id: toby, sintomas: 'Golpe de calor en la carretera' });
  assert.equal(no.body.error, 'KV040');
  await pedir('PATCH', '/api/clinica/perfil', { token: adminB, body: { departamento: 'Cochabamba', emergencias_24h: true } });
  const dir = (await pedir('GET', '/api/app/directorio', { token: carla })).body.clinicas;
  assert.deepEqual(dir.filter((c) => c.emergencias_24h).map((c) => c.departamento).sort(), ['Cochabamba', 'Santa Cruz']);
  const si = await urgencia(carla, { clinica_id: B, tipo: 'emergencia', mascota_id: toby, sintomas: 'Golpe de calor en la carretera' });
  assert.equal(si.status, 201); assert.equal(si.body.nuevoPaciente, true);
  const ficha = (await pedir('GET', `/api/pacientes/${toby}`, { token: vetB })).body;
  assert.ok(ficha.actos.some((a) => a.motivo === 'Otitis externa' && !a.propio), 've el historial de la otra clínica');
  const venc = (await admin.query(`SELECT vigente_hasta FROM kv.consentimientos WHERE mascota_id = $1 AND clinica_id = $2 AND alcance = 'historial'`, [toby, B])).rows[0].vigente_hasta;
  assert.ok(Math.abs(new Date(venc) - Date.now() - 72 * 3600e3) < 60e3);
  const o = (await pedir('GET', '/api/ordenes?tipo=emergencia', { token: vetB })).body.ordenes[0];
  assert.equal(o.datos.en_viaje, true);
  await pedir('PATCH', `/api/ordenes/${o.id}`, { token: vetB, body: { estado: 'recibida' } });
  await pedir('PATCH', `/api/ordenes/${o.id}`, { token: vetB, body: { estado: 'derivada' } });
});

test('visita a domicilio: dirección obligatoria, se paga en línea y la clínica confirma', async () => {
  const sin = await pedir('POST', '/api/app/ordenes', { token: carla, body: { clinica_id: A, tipo: 'domicilio', mascota_id: toby, items: [{ catalogo_id: cat.dom }], medio: 'qr', inicio: enHoras(26) } });
  assert.equal(sin.body.error, 'KV037');
  const r = await pedir('POST', '/api/app/ordenes', { token: carla, body: { clinica_id: A, tipo: 'domicilio', mascota_id: toby, items: [{ catalogo_id: cat.dom }], medio: 'qr', inicio: enHoras(26), direccion: 'Calle Los Tajibos 245' } });
  assert.equal(r.status, 201); assert.equal(r.body.total_centavos, 25000);
  await aviso(r.body.pagoId, 25000, 'TRX-DOM-1');
  const o = (await pedir('GET', '/api/ordenes?tipo=domicilio', { token: recA })).body.ordenes[0];
  assert.equal(o.estado, 'por_confirmar'); assert.equal(o.direccion, 'Calle Los Tajibos 245');
  for (const e of ['confirmada', 'en_camino', 'en_curso', 'finalizada']) assert.equal((await pedir('PATCH', `/api/ordenes/${o.id}`, { token: recA, body: { estado: e } })).status, 200, e);
});

test('tratamiento ambulatorio: lo indica el veterinario, la base arma el calendario y la familia marca las dosis de casa', async () => {
  const desde = new Date(Date.now() - 30 * 6e4).toISOString();
  const cuerpo = { mascota_id: toby, diagnostico: 'Otitis externa', indicaciones: 'Limpieza diaria',
    medicamentos: [{ medicamento: 'Gotas óticas', dosis: '4 gotas', via: 'ótica', cada_horas: 12, dias: 3, lugar: 'casa', desde },
      { medicamento: 'Control y limpieza', dosis: '1 sesión', cada_horas: 72, dias: 6, lugar: 'clinica', desde: enHoras(24) }] };
  assert.equal((await pedir('POST', '/api/tratamientos', { token: recA, body: cuerpo })).status, 403);
  const r = await pedir('POST', '/api/tratamientos', { token: vetA, body: cuerpo });
  assert.equal(r.status, 201, JSON.stringify(r.body)); assert.equal(r.body.dosis, 6 + 2);
  assert.match(ultimoA('+59170000021'), /tratamiento para Toby \(8 dosis\)/);
  const recs = (await admin.query(`SELECT count(*)::int AS n FROM kv.recordatorios WHERE mascota_id = $1 AND tipo = 'medicacion' AND estado = 'programado'`, [toby])).rows[0].n;
  assert.equal(recs, 5, 'recordatorio sólo para las dosis de casa futuras');
  const t = (await pedir('GET', '/api/app/tratamientos', { token: carla })).body.tratamientos[0];
  const [primera, segunda] = t.dosis.filter((d) => d.lugar === 'casa');
  const clin = t.dosis.find((d) => d.lugar === 'clinica');
  assert.equal((await pedir('POST', `/api/app/dosis/${clin.id}`, { token: carla, body: { estado: 'aplicada' } })).body.error, 'KV075');
  assert.equal((await pedir('POST', `/api/app/dosis/${primera.id}`, { token: carla, body: { estado: 'aplicada', nota: 'Sin problemas' } })).status, 200);
  assert.equal((await pedir('POST', `/api/app/dosis/${primera.id}`, { token: carla, body: { estado: 'aplicada' } })).body.error, 'KV073');
  assert.equal((await pedir('POST', `/api/app/dosis/${segunda.id}`, { token: carla, body: { estado: 'aplicada' } })).body.error, 'KV076');
  assert.equal((await pedir('POST', `/api/app/dosis/${primera.id}`, { token: diego, body: { estado: 'aplicada' } })).body.error, 'KV073', 'otro propietario no la ve');
  assert.equal((await pedir('POST', `/api/dosis/${clin.id}`, { token: vetB, body: { estado: 'aplicada' } })).body.error, 'KV073', 'otra clínica no registra');
  assert.equal((await pedir('POST', `/api/dosis/${clin.id}`, { token: vetA, body: { estado: 'aplicada' } })).status, 200);
  await pedir('POST', `/api/tratamientos/${t.id}/cerrar`, { token: vetA, body: { estado: 'suspendido' } });
  const fin = (await pedir('GET', `/api/tratamientos?mascota_id=${toby}`, { token: vetA })).body.tratamientos.find((x) => x.id === t.id);
  assert.equal(fin.estado, 'suspendido');
  assert.equal(fin.dosis.filter((d) => d.estado === 'programada').length, 0);
  assert.equal((await admin.query(`SELECT count(*)::int AS n FROM kv.recordatorios WHERE mascota_id = $1 AND tipo = 'medicacion' AND estado = 'programado'`, [toby])).rows[0].n, 0);
  assert.equal((await pedir('GET', '/api/tratamientos', { token: recA })).body.tratamientos.length, 0, 'recepción no ve tratamientos clínicos');
});

test('traspaso: el propietario lo pide, la clínica destino acepta y recibe el historial; el origen deja de atenderla', async () => {
  await admin.query(`INSERT INTO kv.recordatorios (clinica_id, mascota_id, tipo, mensaje, programado_para) VALUES ($1, $2, 'vacuna', 'Vacuna de Mishi', now() + interval '3 days')`, [B, mishi]);
  const r = await pedir('POST', '/api/app/traspasos', { token: diego, body: { mascota_id: mishi, destino_id: A, origen_id: B, modo: 'trasladar', motivo: 'Me mudé a Santa Cruz' } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal((await pedir('POST', '/api/app/traspasos', { token: diego, body: { mascota_id: mishi, destino_id: A, origen_id: B, modo: 'trasladar' } })).body.error, 'KV051');
  assert.equal((await pedir('POST', '/api/app/traspasos', { token: carla, body: { mascota_id: mishi, destino_id: A, modo: 'agregar' } })).body.error, 'KV010');
  assert.equal((await pedir('GET', '/api/pacientes/' + mishi, { token: vetA })).status, 404, 'antes de aceptar no ve la ficha');
  const bandeja = (await pedir('GET', '/api/traspasos', { token: recA })).body.traspasos;
  assert.equal(bandeja[0].mascota, 'Mishi'); assert.equal(bandeja[0].entrante, true); assert.equal(Number(bandeja[0].actos), 1);
  assert.equal((await pedir('POST', `/api/traspasos/${r.body.id}/resolver`, { token: cajaA, body: { aceptar: true } })).status, 403);
  assert.equal((await pedir('POST', `/api/traspasos/${r.body.id}/resolver`, { token: adminB, body: { aceptar: true } })).body.error, 'KV053', 'sólo la clínica destino resuelve');
  assert.equal((await pedir('POST', `/api/traspasos/${r.body.id}/resolver`, { token: recA, body: { aceptar: true, nota: 'Bienvenido' } })).status, 200);
  assert.match(ultimoA('+59170000055'), /aceptó a Mishi/);
  const ficha = (await pedir('GET', '/api/pacientes/' + mishi, { token: vetA })).body;
  assert.ok(ficha.actos.some((a) => a.motivo === 'Control anual' && !a.propio), 'la historia viaja con la mascota');
  const enB = (await pedir('GET', '/api/pacientes', { token: adminB })).body.pacientes.find((p) => p.id === mishi);
  assert.equal(enB.estado, 'trasladado');
  const nuevo = await pedir('POST', `/api/pacientes/${mishi}/actos`, { token: vetB, body: { tipo: 'consulta', motivo: 'No debería poder' } });
  assert.notEqual(nuevo.status, 201, 'el origen ya no agrega registros');
  assert.ok((await pedir('GET', '/api/pacientes/' + mishi, { token: vetB })).body.actos.some((a) => a.propio), 'el origen conserva lo que registró');
  assert.equal((await admin.query(`SELECT estado FROM kv.recordatorios WHERE mascota_id = $1 AND clinica_id = $2`, [mishi, B])).rows[0].estado, 'cancelado');
  const app = (await pedir('GET', '/api/app/mascotas', { token: diego })).body.mascotas[0];
  assert.deepEqual(app.clinicas.map((c) => c.id), [A]);
  assert.equal((await pedir('GET', '/api/app/traspasos', { token: diego })).body.traspasos[0].estado, 'aceptado');
});

test('seguro externo: la cobertura depende de la vigencia y del departamento de la clínica; reclamos con tope', async () => {
  const hoy = new Date().toISOString().slice(0, 10), en = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
  const r = await pedir('POST', '/api/app/polizas', { token: carla, body: { mascota_id: toby, aseguradora: 'Aseguradora Andina', numero: 'MSV-001', tipo: 'viaje',
    tope_centavos: 100000, deducible_centavos: 5000, vigente_desde: en(-1), vigente_hasta: en(60), departamentos: ['Santa Cruz'], coberturas: ['Emergencias'] } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal((await pedir('POST', '/api/app/polizas', { token: diego, body: { mascota_id: toby, aseguradora: 'X S.A.', numero: 'Z-1', tipo: 'salud', tope_centavos: 1, vigente_desde: hoy, vigente_hasta: hoy } })).status, 403);
  const enA = (await pedir('GET', `/api/polizas?mascota_id=${toby}`, { token: recA })).body.polizas[0];
  assert.equal(enA.cobertura.cubre, true); assert.equal(enA.cobertura.disponible_centavos, 100000);
  const enB = (await pedir('GET', `/api/polizas?mascota_id=${toby}`, { token: adminB })).body.polizas[0];
  assert.equal(enB.cobertura.cubre, false); assert.match(enB.cobertura.motivos[0], /Cochabamba/);
  assert.equal((await pedir('POST', '/api/reclamos', { token: adminB, body: { poliza_id: r.body.id, descripcion: 'Emergencia', monto_centavos: 1000 } })).body.error, 'KV060');
  assert.equal((await pedir('POST', '/api/reclamos', { token: cajaA, body: { poliza_id: r.body.id, descripcion: 'Emergencia', monto_centavos: 100001 } })).body.error, 'KV062');
  const rec = (await pedir('POST', '/api/reclamos', { token: cajaA, body: { poliza_id: r.body.id, descripcion: 'Atención de emergencia', monto_centavos: 60000 } })).body.id;
  assert.equal((await pedir('POST', `/api/reclamos/${rec}/estado`, { token: cajaA, body: { estado: 'autorizado' } })).body.error, 'KV063');
  assert.equal((await pedir('POST', `/api/reclamos/${rec}/estado`, { token: vetA, body: { estado: 'autorizado', autorizacion: 'AUT-1' } })).status, 403);
  assert.equal((await pedir('POST', `/api/reclamos/${rec}/estado`, { token: cajaA, body: { estado: 'autorizado', autorizacion: 'AUT-1' } })).status, 200);
  assert.equal((await pedir('GET', `/api/polizas?mascota_id=${toby}`, { token: recA })).body.polizas[0].cobertura.disponible_centavos, 40000);
  const otro = (await pedir('POST', '/api/reclamos', { token: cajaA, body: { poliza_id: r.body.id, descripcion: 'Control', monto_centavos: 50000 } })).body;
  assert.equal(otro.error, 'KV062');
  const mias = (await pedir('GET', '/api/app/polizas', { token: carla })).body;
  assert.equal(mias.reclamos[0].estado, 'autorizado');
  assert.equal((await pedir('GET', '/api/app/polizas', { token: diego })).body.polizas.length, 0);
  assert.equal((await pedir('POST', `/api/app/polizas/${r.body.id}/baja`, { token: carla })).status, 200);
  assert.equal((await pedir('GET', `/api/polizas?mascota_id=${toby}`, { token: recA })).body.polizas[0].cobertura.cubre, false);
});

test('consejos: la clínica envía a sus pacientes, sin repetir en 30 días; la familia los lee y califica', async () => {
  const g = (await admin.query(`INSERT INTO kv.consejos (clinica_id, categoria, especie, titulo, texto) VALUES (NULL, 'cuidado', 'canino', 'Paseos frescos', 'Pasee temprano cuando hace calor.') RETURNING id`)).rows[0].id;
  const propio = (await pedir('POST', '/api/consejos', { token: vetA, body: { categoria: 'recreacion', titulo: 'Juego de la semana', texto: 'Esconda premios en casa para que los busque.' } })).body.id;
  assert.ok(propio);
  assert.equal((await pedir('POST', '/api/consejos', { token: recA, body: { categoria: 'recreacion', titulo: 'Título válido', texto: 'Texto largo de prueba' } })).status, 403);
  const lib = (await pedir('GET', '/api/consejos', { token: adminB })).body.consejos;
  assert.ok(lib.some((k) => k.id === g) && !lib.some((k) => k.id === propio), 'cada clínica ve la biblioteca y lo suyo');
  const env = await pedir('POST', `/api/consejos/${g}/enviar`, { token: vetA, body: { especie: 'canino', nota: 'Ola de calor' } });
  assert.equal(env.body.enviados, 1); assert.equal(env.body.sms, 0, 'envío masivo: SMS sólo a quien acepta campañas');
  assert.equal((await pedir('POST', `/api/consejos/${g}/enviar`, { token: vetA, body: { mascotas: [toby] } })).body.enviados, 0, 'no repite en 30 días');
  assert.equal((await pedir('POST', `/api/consejos/${propio}/enviar`, { token: recA, body: { mascotas: [toby, mishi] } })).body.enviados, 2, 'Mishi ya es paciente de Los Pinos');
  assert.match(ultimoA('+59170000021'), /Consejo para Toby/);
  const app = (await pedir('GET', '/api/app/consejos', { token: carla })).body;
  assert.equal(app.recibidos.length, 2);
  assert.ok(app.sugeridos.some((s) => s.titulo === 'Paseos frescos'));
  const e = app.recibidos.find((x) => x.titulo === 'Paseos frescos');
  assert.equal((await pedir('POST', `/api/app/consejos/${e.id}/leido`, { token: carla, body: { util: true } })).status, 200);
  assert.equal((await pedir('POST', `/api/app/consejos/${e.id}/leido`, { token: diego, body: { util: true } })).body.error, 'KV080');
  const stats = (await pedir('GET', '/api/consejos', { token: vetA })).body.consejos.find((k) => k.id === g);
  assert.deepEqual([stats.enviados, stats.leidos, stats.utiles], [1, 1, 1]);
});
