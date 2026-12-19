// Flujos de negocio de punta a punta.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, terminar, pedir, usuario, clinica, sqlComo, admin, enviados, firmar, CLAVE } from './ayuda.js';
import { procesarRecordatorios } from '../src/recordatorios.js';

let A, B, vetA, vetB, recA, finA, adminA, toby, tokenCarla;
const hoy = new Date().toISOString().slice(0, 10);
const enDias = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

before(async () => {
  await iniciar();
  A = await clinica('Clínica Los Pinos', 'lospinos');
  B = await clinica('Vet Sur', 'vetsur');
  vetA = await usuario('vet@lospinos.bo', 'veterinario', A);
  vetB = await usuario('vet@vetsur.bo', 'veterinario', B);
  recA = await usuario('recepcion@lospinos.bo', 'recepcion', A);
  finA = await usuario('caja@lospinos.bo', 'finanzas', A);
  adminA = await usuario('admin@lospinos.bo', 'admin_clinica', A);
  toby = (await pedir('POST', '/api/pacientes', { token: recA, body: {
    propietario: { nombre: 'Carla Méndez', telefono: '+59170000021' }, mascota: { nombre: 'Toby', especie: 'canino', alergias: 'penicilina' } } })).body.mascotaId;
});
after(terminar);

test('ingreso: bloqueo tras 5 intentos fallidos y mensaje igual para correo inexistente', async () => {
  await usuario('bloqueo@lospinos.bo', 'recepcion', A);
  for (let i = 0; i < 5; i++) assert.equal((await pedir('POST', '/api/auth/ingresar', { body: { email: 'bloqueo@lospinos.bo', clave: 'incorrecta1234' } })).status, 401);
  const r = await pedir('POST', '/api/auth/ingresar', { body: { email: 'bloqueo@lospinos.bo', clave: CLAVE } });
  assert.equal(r.status, 423);
  const x = await pedir('POST', '/api/auth/ingresar', { body: { email: 'nadie@lospinos.bo', clave: 'cualquiera123' } });
  assert.equal(x.status, 401);
  assert.equal(x.body.mensaje, 'Correo o contraseña incorrectos');
});

test('alta de clínica por OCORO: contraseña temporal obligatoria de cambiar y sesiones revocables', async () => {
  const ocoro = await usuario('admin@ocoro.bo', 'ocoro_admin', null);
  const alta = await pedir('POST', '/api/ocoro/clinicas', { token: ocoro, body: {
    nombre: 'Huellitas', subdominio: 'huellitas', plan: 'esencial', fundadora: true, admin: { email: 'dueno@huellitas.bo', nombre: 'Lucía Vaca' } } });
  assert.equal(alta.status, 201);
  const ing = await pedir('POST', '/api/auth/ingresar', { body: { email: 'dueno@huellitas.bo', clave: alta.body.claveTemporalAdmin } });
  assert.equal(ing.status, 200);
  assert.equal(ing.body.usuario.debeCambiarClave, true);
  assert.equal((await pedir('GET', '/api/pacientes', { token: ing.body.token })).body.error, 'cambiar_clave');
  assert.equal((await pedir('POST', '/api/auth/clave', { token: ing.body.token, body: { actual: alta.body.claveTemporalAdmin, nueva: 'corta' } })).status, 400);
  assert.equal((await pedir('POST', '/api/auth/clave', { token: ing.body.token, body: { actual: alta.body.claveTemporalAdmin, nueva: 'HuellitasSegura2026' } })).status, 200);
  assert.equal((await pedir('GET', '/api/auth/yo', { token: ing.body.token })).status, 401, 'la sesión anterior debe quedar revocada');
  const nuevo = await pedir('POST', '/api/auth/ingresar', { body: { email: 'dueno@huellitas.bo', clave: 'HuellitasSegura2026' } });
  assert.equal((await pedir('GET', '/api/pacientes', { token: nuevo.body.token })).status, 200);
  assert.equal((await pedir('POST', '/api/auth/salir', { token: nuevo.body.token })).status, 200);
  assert.equal((await pedir('GET', '/api/pacientes', { token: nuevo.body.token })).status, 401);
});

test('un acto firmado no se modifica: se corrige con adenda', async () => {
  const acto = (await pedir('POST', `/api/pacientes/${toby}/actos`, { token: vetA, body: { tipo: 'consulta', motivo: 'Control', indicaciones_propietario: 'Reducir ración 10 %' } })).body.id;
  assert.equal((await pedir('PATCH', `/api/actos/${acto}`, { token: vetA, body: { motivo: 'Control anual' } })).status, 200);
  assert.equal((await pedir('POST', `/api/actos/${acto}/adendas`, { token: vetA, body: { texto: 'Antes de firmar' } })).status, 409);
  assert.equal((await pedir('POST', `/api/actos/${acto}/firmar`, { token: vetA })).status, 200);
  const edit = await pedir('PATCH', `/api/actos/${acto}`, { token: vetA, body: { motivo: 'Cambio posterior' } });
  assert.equal(edit.status, 409);
  assert.equal(edit.body.error, 'KV002');
  assert.equal((await pedir('POST', `/api/actos/${acto}/adendas`, { token: vetA, body: { texto: 'Peso corregido: 31,4 kg' } })).status, 201);
  await assert.rejects(admin.query('DELETE FROM kv.actos_clinicos WHERE id = $1', [acto]), /KV001/);
  const ficha = await pedir('GET', `/api/pacientes/${toby}`, { token: vetA });
  const a = ficha.body.actos.find((x) => x.id === acto);
  assert.equal(a.motivo, 'Control anual');
  assert.equal(a.adendas.length, 1);
});

test('vacuna con recordatorio: se programa y el proceso de tareas lo envía al propietario', async () => {
  const v = await pedir('POST', `/api/pacientes/${toby}/vacunaciones`, { token: vetA, body: {
    vacuna: 'Antirrábica', lote: 'RB-6012', aplicada_en: hoy, proxima_en: enDias(365), recordar_dias_antes: 7 } });
  assert.equal(v.status, 201);
  assert.ok(v.body.recordatorio);
  assert.equal((await procesarRecordatorios()).tomados, 0, 'todavía no corresponde enviarlo');
  await admin.query(`UPDATE kv.recordatorios SET programado_para = now() - interval '1 minute' WHERE id = $1`, [v.body.recordatorio.id]);
  const antes = enviados.length;
  const r = await procesarRecordatorios();
  assert.equal(r.enviados, 1);
  assert.match(enviados.at(-1).mensaje, /Toby.*Antirrábica/);
  assert.equal(enviados.length, antes + 1);
  const lista = await pedir('GET', '/api/recordatorios', { token: recA });
  assert.equal(lista.body.recordatorios[0].estado, 'enviado');
});

test('app del propietario: ingreso con código, carnet y solicitud de cita', async () => {
  assert.equal((await pedir('POST', '/api/app/codigo', { body: { telefono: '+59179999999' } })).status, 200, 'misma respuesta si no existe');
  const n = enviados.length;
  assert.equal((await pedir('POST', '/api/app/codigo', { body: { telefono: '+59170000021' } })).status, 200);
  const codigo = /código es (\d{6})/.exec(enviados.at(-1).mensaje)[1];
  assert.equal(enviados.length, n + 1);
  assert.equal((await pedir('POST', '/api/app/ingresar', { body: { telefono: '+59170000021', codigo: codigo === '000000' ? '111111' : '000000' } })).status, 401);
  const ing = await pedir('POST', '/api/app/ingresar', { body: { telefono: '+59170000021', codigo } });
  assert.equal(ing.status, 200);
  tokenCarla = ing.body.token;
  assert.equal((await pedir('POST', '/api/app/ingresar', { body: { telefono: '+59170000021', codigo } })).status, 401, 'código de un solo uso');

  const mascotas = await pedir('GET', '/api/app/mascotas', { token: tokenCarla });
  assert.equal(mascotas.body.mascotas.length, 1);
  assert.equal(mascotas.body.mascotas[0].clinicas[0].nombre, 'Clínica Los Pinos');
  const carnet = await pedir('GET', `/api/app/mascotas/${toby}/carnet`, { token: tokenCarla });
  assert.equal(carnet.body.vacunas[0].vacuna, 'Antirrábica');
  assert.equal(carnet.body.indicaciones[0].indicaciones_propietario, 'Reducir ración 10 %');
  // un borrador sin firmar no llega al propietario
  await pedir('POST', `/api/pacientes/${toby}/actos`, { token: vetA, body: { tipo: 'consulta', motivo: 'Borrador', indicaciones_propietario: 'No visible aún' } });
  const c2 = await pedir('GET', `/api/app/mascotas/${toby}/carnet`, { token: tokenCarla });
  assert.equal(c2.body.indicaciones.length, 1);

  const inicio = new Date(Date.now() + 2 * 864e5).toISOString();
  const cita = await pedir('POST', '/api/app/citas', { token: tokenCarla, body: { mascota_id: toby, clinica_id: A, inicio, motivo: 'Control' } });
  assert.equal(cita.status, 201);
  assert.equal(cita.body.estado, 'solicitada');
  const agenda = await pedir('GET', `/api/citas?desde=${enDias(1)}&hasta=${enDias(3)}`, { token: recA });
  assert.ok(agenda.body.citas.some((c) => c.id === cita.body.id && c.origen === 'app'));
  // no puede pedir cita en una clínica que no atiende a su mascota
  assert.equal((await pedir('POST', '/api/app/citas', { token: tokenCarla, body: { mascota_id: toby, clinica_id: B, inicio, motivo: 'Control' } })).status, 403);
  // ni ver la caja ni rutas de clínica
  assert.equal((await pedir('GET', '/api/pacientes', { token: tokenCarla })).status, 403);
});

test('otro propietario no ve la mascota de Carla', async () => {
  await pedir('POST', '/api/pacientes', { token: recA, body: { propietario: { nombre: 'Diego Rojas', telefono: '+59170000055' }, mascota: { nombre: 'Mishi', especie: 'felino' } } });
  await pedir('POST', '/api/app/codigo', { body: { telefono: '+59170000055' } });
  const codigo = /código es (\d{6})/.exec(enviados.at(-1).mensaje)[1];
  const t = (await pedir('POST', '/api/app/ingresar', { body: { telefono: '+59170000055', codigo } })).body.token;
  assert.equal((await pedir('GET', `/api/app/mascotas/${toby}/carnet`, { token: t })).status, 404);
  assert.equal((await pedir('GET', '/api/app/mascotas', { token: t })).body.mascotas.length, 1);
});

test('compartir historial: código del propietario, acceso de la otra clínica y revocación', async () => {
  const comp = await pedir('POST', `/api/app/mascotas/${toby}/compartir`, { token: tokenCarla });
  assert.equal(comp.status, 200);
  assert.match(comp.body.codigo, /^[A-Z0-9]{8}$/);
  assert.equal((await pedir('POST', '/api/pacientes/vincular', { token: vetB, body: { codigo: 'ZZZZZZZZ' } })).status, 409);
  const v = await pedir('POST', '/api/pacientes/vincular', { token: vetB, body: { codigo: comp.body.codigo } });
  assert.equal(v.status, 200);
  assert.equal((await pedir('POST', '/api/pacientes/vincular', { token: vetB, body: { codigo: comp.body.codigo } })).status, 409, 'código de un solo uso');
  const fichaB = await pedir('GET', `/api/pacientes/${toby}`, { token: vetB });
  assert.equal(fichaB.status, 200);
  assert.ok(fichaB.body.actos.some((a) => !a.propio), 'B ve los actos de A con autorización');
  assert.equal((await pedir('GET', '/api/pagos', { token: vetB })).status, 403);

  const cons = await pedir('GET', '/api/app/consentimientos', { token: tokenCarla });
  const hist = cons.body.consentimientos.find((c) => c.alcance === 'historial' && c.clinica === 'Vet Sur');
  assert.ok(hist);
  assert.equal((await pedir('POST', `/api/app/consentimientos/${hist.id}/revocar`, { token: tokenCarla })).status, 200);
  const despues = await pedir('GET', `/api/pacientes/${toby}`, { token: vetB });
  assert.equal(despues.status, 200, 'B sigue atendiendo a Toby');
  assert.ok(despues.body.actos.every((a) => a.propio), 'pero ya no ve los actos de A');
});

test('pagos QR: sólo el aviso firmado del banco confirma; monto y transición verificados', async () => {
  const p = await pedir('POST', '/api/pagos', { token: recA, body: { concepto: 'Consulta + vacuna', monto_centavos: 24000, medio: 'qr', mascota_id: toby } });
  assert.equal(p.status, 201);
  assert.equal(p.body.estado, 'pendiente');
  // nadie de la clínica puede marcarlo confirmado a mano (p. ej., por una captura de pantalla)
  await assert.rejects(sqlComo({ clinicaId: A, rol: 'finanzas' }, `UPDATE kv.pagos SET estado = 'confirmado' WHERE id = $1`, [p.body.id]), /KV007/);
  assert.equal((await pedir('POST', `/api/pagos/${p.body.id}/conciliar`, { token: finA })).body.error, 'KV006');

  const aviso = (o) => { const s = JSON.stringify(o); return { crudo: s, headers: { 'content-type': 'application/json', 'x-firma': firmar(s) } }; };
  const malo = JSON.stringify({ pago_id: p.body.id, referencia: 'OP-1', monto_centavos: 24000 });
  assert.equal((await pedir('POST', '/api/pagos/aviso', { crudo: malo, headers: { 'content-type': 'application/json', 'x-firma': '0'.repeat(64) } })).status, 401);
  assert.equal((await pedir('POST', '/api/pagos/aviso', aviso({ pago_id: p.body.id, referencia: 'OP-1', monto_centavos: 1000 }))).body.error, 'monto_distinto');
  const ok = await pedir('POST', '/api/pagos/aviso', aviso({ pago_id: p.body.id, referencia: 'OP-88213', monto_centavos: 24000 }));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.resultado, 'confirmado');
  assert.equal((await pedir('POST', '/api/pagos/aviso', aviso({ pago_id: p.body.id, referencia: 'OP-88213', monto_centavos: 24000 }))).body.resultado, 'repetido');
  assert.equal((await pedir('POST', `/api/pagos/${p.body.id}/conciliar`, { token: recA })).status, 403, 'recepción no concilia');
  assert.equal((await pedir('POST', `/api/pagos/${p.body.id}/conciliar`, { token: finA })).status, 200);
  const caja = await pedir('GET', `/api/pagos?fecha=${hoy}`, { token: finA });
  assert.equal(caja.body.pagos.find((x) => x.id === p.body.id).estado, 'conciliado');
  assert.equal(caja.body.totales.cobrado_centavos, 24000);
  await assert.rejects(admin.query('DELETE FROM kv.pagos'), /KV004/);
});

test('cobro QR sin aviso vence a los 15 minutos', async () => {
  const p = await pedir('POST', '/api/pagos', { token: recA, body: { concepto: 'Baño', monto_centavos: 15000, medio: 'qr' } });
  await admin.query(`UPDATE kv.pagos SET vence_en = now() - interval '1 second' WHERE id = $1`, [p.body.id]);
  const n = (await admin.query('SELECT kv.pagos_vencer() AS n')).rows[0].n;
  assert.equal(n, 1);
  const s = JSON.stringify({ pago_id: p.body.id, referencia: 'OP-TARDE', monto_centavos: 15000 });
  const r = await pedir('POST', '/api/pagos/aviso', { crudo: s, headers: { 'content-type': 'application/json', 'x-firma': firmar(s) } });
  assert.equal(r.body.error, 'estado_vencido');
});

test('archivos clínicos: sube el veterinario, descarga el propietario, otra clínica no', async () => {
  const pdf = Buffer.from('%PDF-1.4\n% informe de laboratorio de prueba\n%%EOF');
  const up = await pedir('POST', `/api/pacientes/${toby}/archivos`, { token: vetA, crudo: pdf, headers: { 'content-type': 'application/pdf', 'x-nombre-archivo': 'hemograma.pdf' } });
  assert.equal(up.status, 201);
  assert.equal((await pedir('POST', `/api/pacientes/${toby}/archivos`, { token: vetA, crudo: 'texto', headers: { 'content-type': 'text/plain' } })).status, 415);
  const desc = await pedir('GET', `/api/archivos/${up.body.id}`, { token: tokenCarla });
  assert.equal(desc.status, 200);
  assert.deepEqual(Buffer.from(desc.raw), pdf);
  const mishiOwner = await pedir('GET', `/api/archivos/${up.body.id}`, { token: vetB });
  assert.equal(mishiOwner.status, 404);
});

test('clínica suspendida por falta de pago: sólo lectura, pero la exportación de datos nunca se bloquea', async () => {
  await admin.query(`UPDATE kv.clinicas SET estado = 'suspendida' WHERE id = $1`, [A]);
  assert.equal((await pedir('POST', `/api/pacientes/${toby}/actos`, { token: vetA, body: { tipo: 'consulta', motivo: 'Con mora' } })).body.error, 'clinica_suspendida');
  assert.equal((await pedir('GET', `/api/pacientes/${toby}`, { token: vetA })).status, 200);
  const exp = await pedir('GET', '/api/clinica/exportar', { token: adminA });
  assert.equal(exp.status, 200);
  assert.ok(exp.body.pacientes.length >= 2, 'pacientes ' + exp.body.pacientes.length);
  assert.ok(exp.body.actos.length >= 2, 'actos ' + exp.body.actos.length);
  assert.match(exp.headers['content-disposition'], /attachment/);
  await admin.query(`UPDATE kv.clinicas SET estado = 'activa' WHERE id = $1`, [A]);
});

test('salud del sistema', async () => {
  const s = await pedir('GET', '/api/salud');
  assert.equal(s.status, 200);
  assert.equal(s.body.componentes.base_datos.migracion, '004_cuidado_integral.sql');
  assert.equal(s.body.componentes.redis.ok, true);
});

test('interfaz web: lista de usuarios por clínica, datos de la clínica en la sesión y herramientas de demo apagadas', async () => {
  const lista = await pedir('GET', '/api/usuarios', { token: adminA });
  assert.equal(lista.status, 200);
  assert.ok(lista.body.usuarios.length >= 4);
  assert.ok(lista.body.usuarios.every((u) => u.email.endsWith('@lospinos.bo')), 'sólo usuarios de su clínica');
  assert.ok(lista.body.usuarios.every((u) => !('clave_hash' in u)));
  assert.equal((await pedir('GET', '/api/usuarios', { token: vetA })).status, 403);
  const yo = await pedir('GET', '/api/auth/yo', { token: recA });
  assert.equal(yo.body.clinica.nombre, 'Clínica Los Pinos');
  // sin KV_DEMO=1 las rutas de demostración no existen
  assert.equal((await pedir('GET', '/api/demo/mensajes')).status, 404);
  assert.equal((await pedir('POST', '/api/demo/aviso-banco', { token: finA, body: { pago_id: '00000000-0000-4000-8000-000000000000' } })).status, 404);
  const citas = await pedir('GET', `/api/citas?desde=${hoy}&hasta=${enDias(30)}`, { token: recA });
  assert.ok(citas.body.citas.every((c) => c.mascota_id), 'la agenda trae el id de la mascota para abrir la ficha');
});
