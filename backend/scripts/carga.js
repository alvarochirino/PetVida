// Prueba de rendimiento de las políticas RLS con volumen realista. Uso (base de pruebas, NO producción):
//   DATABASE_URL_ADMIN=... DATABASE_URL=... node scripts/carga.js [clinicas] [pacientesPorClinica]
// Crea datos sintéticos con el prefijo de subdominio "carga-" y mide consultas típicas con el rol de la API.
import pg from 'pg';

const nClin = Number(process.argv[2] ?? 50);
const nPac = Number(process.argv[3] ?? 1000);
const admin = new pg.Client({ connectionString: process.env.DATABASE_URL_ADMIN });
const app = new pg.Client({ connectionString: process.env.DATABASE_URL });
await admin.connect(); await app.connect();

console.log(`Generando ${nClin} clínicas × ${nPac} pacientes…`);
const t0 = Date.now();
await admin.query(`
  WITH c AS (
    INSERT INTO kv.clinicas (nombre, subdominio, plan, estado)
    SELECT 'Clínica carga ' || i, 'carga-' || i, 'profesional', 'activa' FROM generate_series(1, $1) i RETURNING id),
  u AS (
    INSERT INTO kv.usuarios (clinica_id, email, nombre, rol, matricula, clave_hash, debe_cambiar_clave)
    SELECT id, 'vet-' || id || '@carga.bo', 'Vet carga', 'veterinario', 'MV-1', 'x', false FROM c RETURNING id, clinica_id)
  SELECT count(*) FROM u`, [nClin]);
await admin.query(`
  CREATE TEMP TABLE gen AS
  SELECT c.id AS clinica_id, u.id AS vet_id, gen_random_uuid() AS prop_id, gen_random_uuid() AS masc_id, g AS n
  FROM kv.clinicas c JOIN kv.usuarios u ON u.clinica_id = c.id, generate_series(1, $1) g
  WHERE c.subdominio LIKE 'carga-%'`, [nPac]);
await admin.query(`INSERT INTO kv.propietarios (id, nombre, telefono) SELECT prop_id, 'Propietario ' || n, '+5917' || lpad((row_number() OVER ())::text, 8, '0') FROM gen`);
await admin.query(`INSERT INTO kv.mascotas (id, propietario_id, nombre, especie) SELECT masc_id, prop_id, 'Mascota ' || n, CASE WHEN n % 3 = 0 THEN 'felino' ELSE 'canino' END FROM gen`);
await admin.query(`INSERT INTO kv.pacientes_clinica (clinica_id, mascota_id, historia_numero) SELECT clinica_id, masc_id, 'H-' || n FROM gen`);
await admin.query(`INSERT INTO kv.consentimientos (mascota_id, clinica_id, alcance) SELECT masc_id, clinica_id, 'atencion' FROM gen`);
await admin.query(`INSERT INTO kv.actos_clinicos (clinica_id, mascota_id, autor_id, tipo, motivo, firmado_en, firmado_por)
  SELECT clinica_id, masc_id, vet_id, 'consulta', 'Consulta ' || k, now(), vet_id FROM gen, generate_series(1, 3) k`);
await admin.query(`INSERT INTO kv.vacunaciones (clinica_id, mascota_id, vacuna, lote, aplicada_en) SELECT clinica_id, masc_id, 'Séxtuple', 'L1', current_date FROM gen`);
await admin.query('ANALYZE');
console.log(`Datos generados en ${((Date.now() - t0) / 1000).toFixed(1)} s`);

const { rows: [m] } = await admin.query(`SELECT g.clinica_id, g.vet_id, g.masc_id FROM gen g WHERE n = $1 LIMIT 1`, [Math.ceil(nPac / 2)]);
async function medir(nombre, sql, params, veces = 20) {
  const tiempos = [];
  for (let i = 0; i < veces; i++) {
    await app.query('BEGIN');
    await app.query(`SELECT set_config('kv.clinica_id', $1, true), set_config('kv.usuario_id', $2, true), set_config('kv.rol', 'veterinario', true)`, [m.clinica_id, m.vet_id]);
    const t = process.hrtime.bigint();
    await app.query(sql, params);
    tiempos.push(Number(process.hrtime.bigint() - t) / 1e6);
    await app.query('COMMIT');
  }
  tiempos.sort((a, b) => a - b);
  console.log(`${nombre.padEnd(46)} p50 ${tiempos[Math.floor(veces / 2)].toFixed(1)} ms · p95 ${tiempos[Math.floor(veces * 0.95)].toFixed(1)} ms`);
}

await medir('Buscar paciente por nombre (lista de 100)', `
  SELECT m.id, m.nombre, p.nombre FROM kv.pacientes_clinica pc JOIN kv.mascotas m ON m.id = pc.mascota_id
  JOIN kv.propietarios p ON p.id = m.propietario_id
  WHERE pc.clinica_id = kv.ctx_clinica() AND m.nombre ILIKE '%' || $1 || '%' ORDER BY m.nombre LIMIT 100`, ['Mascota 5']);
await medir('Ficha: mascota + propietario', `
  SELECT m.*, p.nombre FROM kv.mascotas m JOIN kv.propietarios p ON p.id = m.propietario_id WHERE m.id = $1`, [m.masc_id]);
await medir('Ficha: historia clínica de la mascota', `SELECT * FROM kv.actos_clinicos WHERE mascota_id = $1 ORDER BY creado_en DESC`, [m.masc_id]);
await medir('Ficha: vacunas de la mascota', `SELECT * FROM kv.vacunaciones WHERE mascota_id = $1`, [m.masc_id]);
await medir('Conteo de actos visibles (recorre la clínica)', `SELECT count(*) FROM kv.actos_clinicos`, []);

await admin.query(`DELETE FROM kv.vacunaciones WHERE clinica_id IN (SELECT id FROM kv.clinicas WHERE subdominio LIKE 'carga-%')`);
console.log('Los datos sintéticos quedan en la base de pruebas; vuelva a crearla para limpiarla.');
await admin.end(); await app.end();
