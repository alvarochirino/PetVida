// Controlador de archivos S3 (MinIO en producción) contra un servidor S3 local de pruebas (s3rver).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import S3rver from 's3rver';

let servidor;
before(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-s3-'));
  servidor = new S3rver({ port: 4569, address: '127.0.0.1', silent: true, directory: dir });
  await servidor.run();
  Object.assign(process.env, {
    DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://kuravet_app:app@127.0.0.1:5433/kuravet_test',
    ALMACENAMIENTO: 's3', S3_ENDPOINT: '127.0.0.1', S3_PUERTO: '4569', S3_SSL: 'false',
    S3_ACCESS_KEY: 'S3RVER', S3_SECRET_KEY: 'S3RVER', S3_BUCKET: 'kuravet-prueba'
  });
});
after(async () => { await servidor.close(); });

test('crea el bucket, guarda y lee un archivo por clave', async () => {
  const s = await import('../src/servicios.js?s3');
  await s.prepararAlmacenamiento();
  assert.equal(await s.almacenamientoOk(), true);
  const clave = s.claveObjeto('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Radiografía Tórax.JPG');
  assert.match(clave, /^1{8}-.+\/2{8}-.+\/[0-9a-f-]{36}\.jpg$/);
  const contenido = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  await s.guardarArchivo(clave, contenido, 'image/jpeg');
  assert.deepEqual(await s.leerArchivo(clave), contenido);
});
