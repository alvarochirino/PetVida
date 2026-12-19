// Aislamiento entre clínicas y por rol: la propiedad más crítica de la plataforma.
// Se prueba por la API y directamente en la base con el rol de la API (como si el código tuviera un error).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar, terminar, pedir, usuario, clinica, sqlComo, admin } from './ayuda.js';

let A, B, vetA, vetB, recA, finA, adminA, vetAId, toby, actoA, pagoA, citaA;

before(async () => {
  await iniciar();
  A = await clinica('Clínica Los Pinos', 'lospinos');
  B = await clinica('Vet Sur', 'vetsur');
  vetA = await usuario('vet@lospinos.bo', 'veterinario', A);
  vetB = await usuario('vet@vetsur.bo', 'veterinario', B);
  recA = await usuario('recepcion@lospinos.bo', 'recepcion', A);
  finA = await usuario('caja@lospinos.bo', 'finanzas', A);
  adminA = await usuario('admin@lospinos.bo', 'admin_clinica', A);
  vetAId = (await admin.query(`SELECT id FROM kv.usuarios WHERE email = 'vet@lospinos.bo'`)).rows[0].id;

  const r = await pedir('POST', '/api/pacientes', { token: recA, body: {
    propietario: { nombre: 'Carla Méndez', telefono: '+59170000021' },
    mascota: { nombre: 'Toby', especie: 'canino', raza: 'Golden retriever', sexo: 'macho', microchip: '985141000572318' } } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  toby = r.body.mascotaId;
  actoA = (await pedir('POST', `/api/pacientes/${toby}/actos`, { token: vetA, body: { tipo: 'consulta', motivo: 'Otitis externa', contenido: { diagnostico: 'otitis' } } })).body.id;
  pagoA = (await pedir('POST', '/api/pagos', { token: recA, body: { concepto: 'Consulta', monto_centavos: 12000, medio: 'qr', mascota_id: toby } })).body.id;
  citaA = (await pedir('POST', '/api/citas', { token: recA, body: { mascota_id: toby, inicio: '2026-11-03T14:00:00Z', motivo: 'Control' } })).body.id;
});
after(terminar);

test('la clínica B no ve al paciente de A por ninguna ruta', async () => {
  assert.equal((await pedir('GET', `/api/pacientes/${toby}`, { token: vetB })).status, 404);
  const lista = await pedir('GET', '/api/pacientes?buscar=Toby', { token: vetB });
  assert.equal(lista.status, 200);
  assert.equal(lista.body.pacientes.length, 0);
  const citas = await pedir('GET', '/api/citas?desde=2026-11-01&hasta=2026-11-30', { token: vetB });
  assert.equal(citas.body.citas.length, 0);
});

test('la clínica B no puede escribir sobre el paciente de A', async () => {
  const acto = await pedir('POST', `/api/pacientes/${toby}/actos`, { token: vetB, body: { tipo: 'consulta', motivo: 'Intento ajeno' } });
  assert.equal(acto.status, 403);
  const vac = await pedir('POST', `/api/pacientes/${toby}/vacunaciones`, { token: vetB, body: { vacuna: 'Rabia', lote: 'X', aplicada_en: '2026-11-02' } });
  assert.equal(vac.status, 403);
  const firma = await pedir('POST', `/api/actos/${actoA}/firmar`, { token: vetB });
  assert.equal(firma.status, 404);
  const cita = await pedir('PATCH', `/api/citas/${citaA}`, { token: vetB, body: { estado: 'cancelada' } });
  assert.equal(cita.status, 404);
});

test('en la base: con contexto de B no se lee ni una fila de A, aunque la consulta no filtre', async () => {
  const ctxB = { clinicaId: B, rol: 'veterinario' };
  for (const t of ['actos_clinicos', 'pacientes_clinica', 'citas', 'pagos', 'vacunaciones', 'mascotas', 'propietarios']) {
    const { rows } = await sqlComo(ctxB, `SELECT count(*)::int AS n FROM kv.${t}`);
    assert.equal(rows[0].n, 0, `B ve filas de kv.${t}`);
  }
  const conA = await sqlComo({ clinicaId: A, rol: 'veterinario' }, 'SELECT count(*)::int AS n FROM kv.actos_clinicos');
  assert.equal(conA.rows[0].n, 1);
});

test('en la base: sin contexto (p. ej., un error que olvide fijarlo) no se ve nada', async () => {
  for (const t of ['clinicas', 'usuarios', 'actos_clinicos', 'mascotas', 'propietarios', 'pagos', 'citas', 'auditoria']) {
    const { rows } = await sqlComo({}, `SELECT count(*)::int AS n FROM kv.${t}`);
    assert.equal(rows[0].n, 0, `sin contexto se ven filas de kv.${t}`);
  }
});

test('en la base: B no puede insertar datos a nombre de A', async () => {
  await assert.rejects(
    sqlComo({ clinicaId: B, usuarioId: vetAId, rol: 'veterinario' },
      `INSERT INTO kv.actos_clinicos (clinica_id, mascota_id, autor_id, tipo, motivo) VALUES ($1, $2, $3, 'consulta', 'x')`, [A, toby, vetAId]),
    /row-level security/);
  await assert.rejects(
    sqlComo({ clinicaId: B, rol: 'recepcion' }, `INSERT INTO kv.pagos (clinica_id, concepto, monto_centavos, medio) VALUES ($1, 'x', 100, 'qr')`, [A]),
    /row-level security/);
});

test('la API no puede leer hashes de contraseñas ni sesiones', async () => {
  await assert.rejects(sqlComo({ clinicaId: A, rol: 'admin_clinica' }, 'SELECT clave_hash FROM kv.usuarios'), /permission denied/);
  await assert.rejects(sqlComo({ clinicaId: A, rol: 'admin_clinica' }, 'SELECT * FROM kv.sesiones'), /permission denied/);
});

test('recepción y finanzas no ven contenido clínico', async () => {
  const fichaRec = await pedir('GET', `/api/pacientes/${toby}`, { token: recA });
  assert.equal(fichaRec.status, 200);
  assert.deepEqual(fichaRec.body.actos, []);
  const sqlRec = await sqlComo({ clinicaId: A, rol: 'recepcion' }, 'SELECT count(*)::int AS n FROM kv.actos_clinicos');
  assert.equal(sqlRec.rows[0].n, 0);
  assert.equal((await pedir('POST', `/api/pacientes/${toby}/actos`, { token: finA, body: { tipo: 'consulta', motivo: 'No debería' } })).status, 403);
  assert.equal((await pedir('POST', `/api/actos/${actoA}/firmar`, { token: recA })).status, 403);
  const fichaVet = await pedir('GET', `/api/pacientes/${toby}`, { token: vetA });
  assert.equal(fichaVet.body.actos.length, 1);
});

test('el veterinario no ve la caja; finanzas sí', async () => {
  assert.equal((await pedir('GET', '/api/pagos', { token: vetA })).status, 403);
  const sqlVet = await sqlComo({ clinicaId: A, rol: 'veterinario' }, 'SELECT count(*)::int AS n FROM kv.pagos');
  assert.equal(sqlVet.rows[0].n, 0);
  const caja = await pedir('GET', `/api/pagos?fecha=${new Date().toISOString().slice(0, 10)}`, { token: finA });
  assert.equal(caja.status, 200);
  assert.ok(caja.body.pagos.some((p) => p.id === pagoA));
});

test('un administrador de OCORO no ve historias clínicas ni caja', async () => {
  const ocoro = await usuario('admin@ocoro.bo', 'ocoro_admin', null);
  assert.equal((await pedir('GET', '/api/pacientes', { token: ocoro })).status, 403);
  assert.equal((await pedir('GET', `/api/pacientes/${toby}`, { token: ocoro })).status, 403);
  const sqlO = await sqlComo({ rol: 'ocoro_admin' }, 'SELECT (SELECT count(*) FROM kv.actos_clinicos)::int AS a, (SELECT count(*) FROM kv.pagos)::int AS p, (SELECT count(*) FROM kv.mascotas)::int AS m');
  assert.deepEqual(sqlO.rows[0], { a: 0, p: 0, m: 0 });
  const cl = await pedir('GET', '/api/ocoro/clinicas', { token: ocoro });
  assert.equal(cl.status, 200);
  const pinos = cl.body.clinicas.find((c) => c.id === A);
  assert.equal(Number(pinos.pacientes), 1);  // sólo conteos agregados
});

test('soporte de OCORO: sin aprobación no ve nada; aprobado ve en sólo lectura y nunca la caja', async () => {
  const sop = await usuario('soporte@ocoro.bo', 'ocoro_soporte', null);
  const h = { 'x-soporte-clinica': A };
  assert.equal((await pedir('GET', `/api/pacientes/${toby}`, { token: sop, headers: h })).status, 404);

  const sol = await pedir('POST', '/api/ocoro/accesos-soporte', { token: sop, body: { clinica_id: A, ticket: 'T-1042', motivo: 'Revisar error al firmar una consulta' } });
  assert.equal(sol.status, 201);
  assert.equal((await pedir('POST', `/api/accesos-soporte/${sol.body.id}/aprobar`, { token: vetA, body: { horas: 1 } })).status, 403);
  assert.equal((await pedir('POST', `/api/accesos-soporte/${sol.body.id}/aprobar`, { token: adminA, body: { horas: 1 } })).status, 200);

  const ficha = await pedir('GET', `/api/pacientes/${toby}`, { token: sop, headers: h });
  assert.equal(ficha.status, 200);
  assert.equal(ficha.body.actos.length, 1);
  assert.equal((await pedir('POST', `/api/pacientes/${toby}/actos`, { token: sop, headers: h, body: { tipo: 'consulta', motivo: 'Intento de escritura' } })).status, 403);
  assert.equal((await pedir('GET', '/api/pagos', { token: sop, headers: h })).status, 403);
  // su lectura queda auditada en la clínica
  const aud = await pedir('GET', '/api/auditoria', { token: adminA });
  assert.ok(aud.body.eventos.some((e) => e.modo === 'soporte' && e.entidad === 'historia'));
});

test('la auditoría no se puede modificar ni borrar, ni siquiera como dueño', async () => {
  await assert.rejects(sqlComo({ clinicaId: A, rol: 'admin_clinica' }, 'UPDATE kv.auditoria SET accion = $1', ['x']), /permission denied/);
  await assert.rejects(admin.query('DELETE FROM kv.auditoria'), /KV004/);
});
