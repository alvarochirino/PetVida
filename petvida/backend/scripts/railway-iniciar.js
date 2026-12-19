// Arranque en Railway (o cualquier PaaS con un PostgreSQL de superusuario y sin Nginx).
//
//   node scripts/railway-iniciar.js         API: prepara la base, migra y sirve API + interfaz
//   node scripts/railway-iniciar.js worker  proceso de tareas (recordatorios, vencimiento de cobros QR)
//
// Railway entrega un único usuario «postgres» (superusuario). La API NO debe usarlo: un superusuario se salta
// las políticas RLS y el aislamiento entre clínicas. Por eso, al arrancar, este script crea (o actualiza)
// los mismos roles que el instalador nativo y deploy/docker/initdb:
//   kuravet_owner  dueño del esquema: migraciones, datos de demostración, administrador inicial
//   kuravet_app    rol de la API, sin BYPASSRLS
// y fija DATABASE_URL / DATABASE_URL_ADMIN con esos roles antes de cargar la API.
//
// Variables:
//   PG_SUPER_URL         URL del superusuario (en Railway: ${{Postgres.DATABASE_URL}})          obligatoria
//   KV_DB_DUENO_CLAVE    contraseña de kuravet_owner (openssl rand -hex 24)                     obligatoria
//   KV_DB_APP_CLAVE      contraseña de kuravet_app                                              obligatoria
//   KV_DB_NOMBRE         base de Kuravet (kuravet)
//   KV_ADMIN_OCORO       correo del primer administrador de OCORO; se crea una sola vez y su
//                        contraseña temporal sale en el registro del despliegue
//   KV_DEMO_CARGAR=1     carga los datos ficticios si aún no existen (sólo servidores de demostración)
//   KV_WORKER_INTEGRADO=1  ejecuta el proceso de tareas junto a la API, sin un segundo servicio
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const API = path.join(AQUI, '..');
const modo = process.argv[2] ?? 'api';
const env = process.env;
const log = (evento, extra = {}) => console.log(JSON.stringify({ evento, ...extra }));
const morir = (m) => { console.error(`railway-iniciar: ${m}`); process.exit(2); };

function falta(n) { if (!env[n]) morir(`falta la variable ${n}`); return env[n]; }

const superUrl = new URL(falta('PG_SUPER_URL'));
const claveDueno = falta('KV_DB_DUENO_CLAVE');
const claveApp = falta('KV_DB_APP_CLAVE');
for (const [n, v] of [['KV_DB_DUENO_CLAVE', claveDueno], ['KV_DB_APP_CLAVE', claveApp]])
  if (v.length < 16) morir(`${n} debe tener al menos 16 caracteres (use: openssl rand -hex 24)`);
const base = env.KV_DB_NOMBRE || 'kuravet';
if (!/^[a-z_][a-z0-9_]*$/.test(base)) morir('KV_DB_NOMBRE sólo admite minúsculas, números y _');

const urlCon = (usuario, clave, bd) => {
  const u = new URL(superUrl);
  u.username = usuario; u.password = clave; u.pathname = '/' + bd;
  return u.toString();
};
env.DATABASE_URL = urlCon('kuravet_app', claveApp, base);
env.DATABASE_URL_ADMIN = urlCon('kuravet_owner', claveDueno, base);

// Red privada de Railway (*.railway.internal): ioredis necesita family=0 para resolver IPv6.
if (env.REDIS_URL && !/[?&]family=/.test(env.REDIS_URL)) {
  try {
    if (new URL(env.REDIS_URL).hostname.endsWith('.railway.internal'))
      env.REDIS_URL += (env.REDIS_URL.includes('?') ? '&' : '?') + 'family=0';
  } catch { morir('REDIS_URL no es una URL válida'); }
}

const ejecutar = (script, args = [], { salida = 'inherit' } = {}) => new Promise((ok, mal) => {
  const p = spawn(process.execPath, [path.join(API, script), ...args], { cwd: API, env, stdio: ['ignore', salida, 'inherit'] });
  let texto = '';
  p.stdout?.on('data', (d) => { texto += d; });
  p.on('exit', (c) => (c === 0 ? ok(texto) : mal(new Error(`${script} terminó con código ${c}`))));
});

async function conectar(url, intentos = 30) {
  for (let i = 1; ; i++) {
    const c = new pg.Client({ connectionString: url, application_name: 'kuravet-railway' });
    try { await c.connect(); return c; }
    catch (e) {
      if (i >= intentos) throw e;
      log('esperando_base', { intento: i, error: e.message.slice(0, 120) });
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function prepararBase() {
  const s = await conectar(superUrl.toString());
  try {
    for (const [rol, clave, extra] of [['kuravet_owner', claveDueno, 'CREATEDB'], ['kuravet_app', claveApp, '']]) {
      const existe = (await s.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [rol])).rowCount;
      // ALTER mantiene la contraseña en línea con la variable (permite rotarla) y garantiza LOGIN.
      await s.query(`${existe ? 'ALTER' : 'CREATE'} ROLE ${rol} LOGIN NOSUPERUSER NOBYPASSRLS ${extra} PASSWORD ${s.escapeLiteral(clave)}`);
    }
    if (!(await s.query('SELECT 1 FROM pg_database WHERE datname = $1', [base])).rowCount) {
      await s.query(`CREATE DATABASE ${base} OWNER kuravet_owner`);
      log('base_creada', { base });
    }
  } finally { await s.end(); }

  const b = await conectar(urlCon(superUrl.username, decodeURIComponent(superUrl.password), base));
  try {
    await b.query('REVOKE ALL ON SCHEMA public FROM PUBLIC');
    await b.query('GRANT ALL ON SCHEMA public TO kuravet_owner');
    await b.query('GRANT USAGE ON SCHEMA public TO kuravet_app');
  } finally { await b.end(); }
  log('roles_listos', { base });
}

async function datosIniciales() {
  const c = await conectar(env.DATABASE_URL_ADMIN);
  let hayAdmin = true, hayDemo = true;
  try {
    if (env.KV_ADMIN_OCORO)
      hayAdmin = (await c.query('SELECT 1 FROM kv.usuarios WHERE email = lower($1)', [env.KV_ADMIN_OCORO])).rowCount > 0;
    if (env.KV_DEMO_CARGAR === '1')
      hayDemo = (await c.query(`SELECT 1 FROM kv.clinicas WHERE subdominio = 'demo'`)).rowCount > 0;
  } finally { await c.end(); }
  if (!hayAdmin) {
    await ejecutar('scripts/crear-admin-ocoro.js', [env.KV_ADMIN_OCORO, env.KV_ADMIN_OCORO_NOMBRE || 'Administrador OCORO']);
    log('admin_ocoro_creado', { aviso: 'la contraseña temporal está en la línea anterior; cámbiela al ingresar' });
  }
  if (!hayDemo) { await ejecutar('scripts/demo.js'); log('demo_cargada'); }
}

if (modo === 'worker') {
  await import('../src/worker.js');
} else if (modo === 'api') {
  env.HOST ||= '::';                                       // IPv4 e IPv6 (red privada de Railway)
  env.KV_SITIO_DIR ??= path.join(API, 'sitio');
  await prepararBase();
  await ejecutar('scripts/migrar.js');
  await datosIniciales();
  if (env.KV_WORKER_INTEGRADO === '1') {
    const w = spawn(process.execPath, [path.join(AQUI, 'railway-iniciar.js'), 'worker'], { cwd: API, env, stdio: 'inherit' });
    // Si las tareas caen, se detiene todo para que Railway reinicie el servicio completo.
    w.on('exit', (c) => { console.error(`railway-iniciar: el proceso de tareas terminó (${c})`); process.exit(1); });
    process.on('exit', () => w.kill('SIGTERM'));
  }
  await import('../src/server.js');
} else {
  morir(`modo desconocido «${modo}» (use api o worker)`);
}
