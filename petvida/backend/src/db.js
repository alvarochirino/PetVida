import pg from 'pg';
import { config } from './config.js';

// bigint (montos en centavos, ids de auditoría) como número: los montos no superan 2^53.
pg.types.setTypeParser(20, (v) => Number(v));
// fechas sin hora como texto ISO, sin desplazamiento de zona horaria
pg.types.setTypeParser(1082, (v) => v);

if (!config.databaseUrl) throw new Error('Falta la variable de entorno DATABASE_URL');

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: Number(process.env.DB_POOL ?? 10),
  idleTimeoutMillis: 30_000,
  application_name: 'kuravet-api'
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esUuid = (v) => typeof v === 'string' && UUID.test(v);

/**
 * Ejecuta fn dentro de una transacción con el contexto de seguridad fijado.
 * Las políticas RLS leen estos valores; se descartan al terminar la transacción,
 * de modo que una conexión del pool nunca hereda el contexto de otra petición.
 */
export async function conContexto(ctx, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT set_config('kv.clinica_id', $1, true), set_config('kv.usuario_id', $2, true),
              set_config('kv.propietario_id', $3, true), set_config('kv.rol', $4, true),
              set_config('kv.modo', $5, true)`,
      [ctx?.clinicaId ?? '', ctx?.usuarioId ?? '', ctx?.propietarioId ?? '', ctx?.rol ?? '', ctx?.modo ?? 'normal']
    );
    const r = await fn(client);
    await client.query('COMMIT');
    return r;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Consulta sin contexto: sólo funciones SECURITY DEFINER pensadas para ello. */
export async function sinContexto(sql, params) {
  return pool.query(sql, params);
}

export async function auditar(client, req, accion, entidad, entidadId, detalle = {}) {
  await client.query(
    `INSERT INTO kv.auditoria (clinica_id, accion, entidad, entidad_id, detalle, ip)
     VALUES (kv.ctx_clinica(), $1, $2, $3, $4, $5)`,
    [accion, entidad, entidadId == null ? null : String(entidadId), detalle, req?.ip ?? null]
  );
}
