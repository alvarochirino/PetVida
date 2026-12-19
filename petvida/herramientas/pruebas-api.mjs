#!/usr/bin/env node
// Ejecuta las pruebas automáticas de la API contra PostgreSQL y Redis reales (base kuravet_test).
// Primero aplica las migraciones pendientes a esa base; luego corre backend/test/*.test.js.
// Por defecto usa docker-compose.dev.yml (PostgreSQL en 5433 y Redis en 6380); puede cambiarlo con
// TEST_DATABASE_URL, TEST_DATABASE_URL_ADMIN y TEST_REDIS_URL.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'backend');
const env = {
  ...process.env,
  DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://kuravet_app:app@127.0.0.1:5433/kuravet_test',
  DATABASE_URL_ADMIN: process.env.TEST_DATABASE_URL_ADMIN ?? 'postgres://kuravet_owner:dueno@127.0.0.1:5433/kuravet_test',
  REDIS_URL: process.env.TEST_REDIS_URL ?? 'redis://127.0.0.1:6380',
  KV_DEMO: '', NODE_ENV: 'test'
};
const correr = (args) => spawnSync(process.execPath, args, { cwd: BACKEND, env, stdio: 'inherit' }).status;
if (correr(['scripts/migrar.js']) !== 0) process.exit(1);
process.exit(correr(['--test', '--test-concurrency=1', ...process.argv.slice(2), 'test/**/*.test.js']) ?? 1);
