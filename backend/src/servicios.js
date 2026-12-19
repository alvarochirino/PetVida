// Servicios de infraestructura: límites de frecuencia (Redis), notificaciones y archivos (S3/MinIO o disco).
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Redis } from 'ioredis';
import * as Minio from 'minio';
import { config } from './config.js';

// ---------------------------------------------------------------- Redis
let redis = null;
export function obtenerRedis() {
  if (!config.redisUrl) return null;
  redis ??= new Redis(config.redisUrl, { maxRetriesPerRequest: 2, lazyConnect: false });
  return redis;
}

// Límite de frecuencia por clave en una ventana. Sin Redis (desarrollo) usa memoria del proceso.
const memoria = new Map();
export async function dentroDeLimite(clave, maximo, ventanaSeg) {
  const r = obtenerRedis();
  if (r) {
    const k = `kv:lim:${clave}`;
    const n = await r.incr(k);
    if (n === 1) await r.expire(k, ventanaSeg);
    return n <= maximo;
  }
  const ahora = Date.now();
  const e = memoria.get(clave);
  if (!e || e.hasta < ahora) { memoria.set(clave, { n: 1, hasta: ahora + ventanaSeg * 1000 }); return true; }
  e.n += 1;
  return e.n <= maximo;
}

// ---------------------------------------------------------------- notificaciones
// 'log': escribe en el registro (piloto sin proveedor). 'webhook': POST a la pasarela SMS/WhatsApp/push contratada.
export const enviados = [];  // sólo para pruebas en modo log
export async function notificar({ telefono, mensaje, tipo }) {
  if (config.notificador === 'webhook') {
    const res = await fetch(config.notificadorUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.notificadorToken}` },
      body: JSON.stringify({ telefono, mensaje, tipo }),
      signal: AbortSignal.timeout(10_000)
    });
    if (!res.ok) throw new Error(`Notificador respondió ${res.status}`);
    return;
  }
  const oculto = telefono.slice(0, 4) + '****' + telefono.slice(-2);
  if (config.produccion && tipo === 'otp') {
    // En producción con notificador 'log' el código no se escribe completo.
    console.log(JSON.stringify({ evento: 'notificacion', tipo, telefono: oculto, aviso: 'configure NOTIFICADOR=webhook' }));
  } else {
    console.log(JSON.stringify({ evento: 'notificacion', tipo, telefono: oculto, mensaje }));
  }
  enviados.push({ telefono, mensaje, tipo, en: new Date().toISOString() });
  if (enviados.length > 100) enviados.shift();
}

// ---------------------------------------------------------------- archivos
let minio = null;
function cliente() {
  minio ??= new Minio.Client({
    endPoint: config.s3.endPoint, port: config.s3.port, useSSL: config.s3.useSSL,
    accessKey: config.s3.accessKey, secretKey: config.s3.secretKey, region: config.s3.region
  });
  return minio;
}

export async function prepararAlmacenamiento() {
  if (config.almacenamiento === 's3') {
    const c = cliente();
    if (!(await c.bucketExists(config.s3.bucket))) await c.makeBucket(config.s3.bucket, config.s3.region);
  } else {
    await fs.mkdir(path.resolve(config.almacenamientoDir), { recursive: true });
  }
}

export async function guardarArchivo(clave, buffer, tipoMime) {
  if (config.almacenamiento === 's3') {
    await cliente().putObject(config.s3.bucket, clave, buffer, buffer.length, { 'Content-Type': tipoMime });
    return;
  }
  const destino = rutaLocal(clave);
  await fs.mkdir(path.dirname(destino), { recursive: true });
  await fs.writeFile(destino, buffer, { mode: 0o640 });
}

export async function leerArchivo(clave) {
  if (config.almacenamiento === 's3') {
    const stream = await cliente().getObject(config.s3.bucket, clave);
    const partes = [];
    for await (const p of stream) partes.push(p);
    return Buffer.concat(partes);
  }
  return fs.readFile(rutaLocal(clave));
}

export async function almacenamientoOk() {
  if (config.almacenamiento === 's3') return cliente().bucketExists(config.s3.bucket);
  await fs.access(path.resolve(config.almacenamientoDir));
  return true;
}

function rutaLocal(clave) {
  const base = path.resolve(config.almacenamientoDir);
  const destino = path.resolve(base, clave);
  if (!destino.startsWith(base + path.sep)) throw new Error('Clave de archivo inválida');
  return destino;
}

export const claveObjeto = (clinicaId, mascotaId, nombre) =>
  `${clinicaId}/${mascotaId}/${crypto.randomUUID()}${path.extname(nombre).toLowerCase().replace(/[^.a-z0-9]/g, '')}`;
