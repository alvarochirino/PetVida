// Entorno de pruebas: API en memoria (inject) contra PostgreSQL y Redis reales.
// Variables: DATABASE_URL (rol kuravet_app), DATABASE_URL_ADMIN (dueño), REDIS_URL.
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import pg from 'pg';

process.env.DATABASE_URL ??= 'postgres://kuravet_app:app@127.0.0.1:5433/kuravet_test';
process.env.DATABASE_URL_ADMIN ??= 'postgres://kuravet_owner:dueno@127.0.0.1:5433/kuravet_test';
process.env.REDIS_URL ??= 'redis://127.0.0.1:6380';
process.env.LIMITE_INGRESO_IP ??= '1000';
process.env.ALMACENAMIENTO = 'local';
process.env.ALMACENAMIENTO_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-archivos-'));

const { construirApp } = await import('../src/app.js');
const { prepararAlmacenamiento, enviados, obtenerRedis } = await import('../src/servicios.js');
const { pool } = await import('../src/db.js');
const { hashClave } = await import('../src/seguridad.js');
const { firmar } = await import('../src/seguridad.js');

export { enviados, firmar, pool };
export const admin = new pg.Pool({ connectionString: process.env.DATABASE_URL_ADMIN, max: 2 });
export const CLAVE = 'ClaveSegura2026x';

let app;
export async function iniciar() {
  await prepararAlmacenamiento();
  app = await construirApp({ logger: false, silencioso: true });
  await obtenerRedis().flushdb();
  await admin.query(`TRUNCATE kv.auditoria, kv.adendas, kv.archivos, kv.pagos, kv.recordatorios, kv.citas, kv.vacunaciones,
    kv.actos_clinicos, kv.codigos_compartir, kv.consentimientos, kv.pacientes_clinica, kv.otp, kv.sesiones,
    kv.accesos_soporte, kv.mascotas, kv.propietarios, kv.usuarios, kv.clinicas CASCADE`);
  return app;
}

export async function terminar() {
  await app?.close();
  await pool.end();
  await admin.end();
  await obtenerRedis()?.quit();
}

export async function pedir(metodo, url, { token, body, headers = {}, crudo } = {}) {
  const h = { ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  let payload;
  if (crudo !== undefined) payload = crudo;
  else if (body !== undefined) { payload = JSON.stringify(body); h['content-type'] ??= 'application/json'; }
  const r = await app.inject({ method: metodo, url, headers: h, payload });
  let json = null;
  try { json = r.json(); } catch { /* binario */ }
  return { status: r.statusCode, body: json, raw: r.rawPayload, headers: r.headers };
}

/** Crea un usuario directamente (como dueño) con contraseña definitiva y devuelve su token. */
export async function usuario(email, rol, clinicaId, extra = {}) {
  await admin.query(
    `INSERT INTO kv.usuarios (clinica_id, email, nombre, rol, matricula, clave_hash, debe_cambiar_clave)
     VALUES ($1, $2, $3, $4, $5, $6, false)`,
    [clinicaId, email, extra.nombre ?? email, rol, rol === 'veterinario' ? 'MV-' + email.length : null, await hashClave(CLAVE)]);
  const r = await pedir('POST', '/api/auth/ingresar', { body: { email, clave: CLAVE } });
  if (r.status !== 200) throw new Error(`No se pudo ingresar como ${email}: ${JSON.stringify(r.body)}`);
  return r.body.token;
}

export async function clinica(nombre, subdominio, estado = 'activa') {
  const { rows } = await admin.query(
    `INSERT INTO kv.clinicas (nombre, subdominio, plan, estado) VALUES ($1, $2, 'profesional', $3) RETURNING id`, [nombre, subdominio, estado]);
  return rows[0].id;
}

/** Ejecuta SQL con el rol de la API y un contexto dado, sin pasar por la API (prueba de la base). */
export async function sqlComo(ctx, sql, params = []) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(`SELECT set_config('kv.clinica_id', $1, true), set_config('kv.usuario_id', $2, true),
      set_config('kv.propietario_id', $3, true), set_config('kv.rol', $4, true), set_config('kv.modo', $5, true)`,
      [ctx.clinicaId ?? '', ctx.usuarioId ?? '', ctx.propietarioId ?? '', ctx.rol ?? '', ctx.modo ?? 'normal']);
    const r = await c.query(sql, params);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
