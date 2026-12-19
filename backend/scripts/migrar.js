// Aplica las migraciones pendientes con el rol dueño del esquema (DATABASE_URL_ADMIN).
// Cada archivo se aplica una sola vez, en orden, dentro de una transacción; se registra su SHA-256
// y se rechaza el arranque si un archivo ya aplicado fue modificado.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

// Las migraciones viven en base-de-datos/migraciones (código fuente). En el paquete de instalación
// empaquetar.sh las copia a api/db/migraciones, que es la ruta que usan los servidores ya instalados.
// KV_MIGRACIONES permite indicar otra carpeta.
const aqui = path.dirname(fileURLToPath(import.meta.url));
const dir = process.env.KV_MIGRACIONES
  ?? [path.join(aqui, '..', 'db', 'migraciones'), path.join(aqui, '..', '..', 'base-de-datos', 'migraciones')].find((d) => existsSync(d));
if (!dir) { console.error('No se encontró la carpeta de migraciones (base-de-datos/migraciones)'); process.exit(2); }
const url = process.env.DATABASE_URL_ADMIN;
if (!url) { console.error('Falta DATABASE_URL_ADMIN'); process.exit(2); }

const client = new pg.Client({ connectionString: url, application_name: 'kuravet-migrar' });
await client.connect();
try {
  await client.query(`CREATE TABLE IF NOT EXISTS public.kuravet_migraciones (
    nombre text PRIMARY KEY, sha256 text NOT NULL, aplicada_en timestamptz NOT NULL DEFAULT now())`);
  await client.query('SELECT pg_advisory_lock(80421)');
  const aplicadas = new Map((await client.query('SELECT nombre, sha256 FROM public.kuravet_migraciones')).rows.map((r) => [r.nombre, r.sha256]));
  const archivos = (await fs.readdir(dir)).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  let nuevas = 0;
  for (const f of archivos) {
    const sql = await fs.readFile(path.join(dir, f), 'utf8');
    const sha = crypto.createHash('sha256').update(sql).digest('hex');
    if (aplicadas.has(f)) {
      if (aplicadas.get(f) !== sha) throw new Error(`La migración ${f} cambió después de aplicarse; cree una migración nueva`);
      continue;
    }
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO public.kuravet_migraciones (nombre, sha256) VALUES ($1, $2)', [f, sha]);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw new Error(`Falló ${f}: ${e.message}`);
    }
    console.log(`aplicada ${f}`);
    nuevas++;
  }
  await client.query('GRANT SELECT ON public.kuravet_migraciones TO kuravet_app');
  console.log(nuevas ? `${nuevas} migración(es) aplicada(s)` : 'Base al día');
} finally {
  await client.query('SELECT pg_advisory_unlock(80421)').catch(() => {});
  await client.end();
}
