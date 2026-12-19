import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { config } from './config.js';

const scrypt = promisify(crypto.scrypt);
const N = 2 ** 15, r = 8, p = 1, LARGO = 64;

/** Hash de contraseña con scrypt (formato: scrypt$N$r$p$sal$hash). */
export async function hashClave(clave) {
  const sal = crypto.randomBytes(16);
  const h = await scrypt(clave.normalize('NFKC'), sal, LARGO, { N, r, p, maxmem: 128 * N * r * 2 });
  return `scrypt$${N}$${r}$${p}$${sal.toString('base64')}$${h.toString('base64')}`;
}

export async function verificarClave(clave, guardado) {
  const partes = String(guardado ?? '').split('$');
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false;
  const [, n, rr, pp, salB64, hB64] = partes;
  const esperado = Buffer.from(hB64, 'base64');
  const h = await scrypt(clave.normalize('NFKC'), Buffer.from(salB64, 'base64'), esperado.length,
    { N: Number(n), r: Number(rr), p: Number(pp), maxmem: 128 * Number(n) * Number(rr) * 2 });
  return crypto.timingSafeEqual(h, esperado);
}

// Hash ficticio para igualar el tiempo de respuesta cuando el correo no existe.
let hashFicticio;
export async function verificarFicticio(clave) {
  hashFicticio ??= await hashClave('no-existe-' + crypto.randomUUID());
  await verificarClave(clave, hashFicticio);
  return false;
}

/** Política mínima de contraseñas: 12+ caracteres, letras y números. */
export function claveValida(clave) {
  return typeof clave === 'string' && clave.length >= 12 && clave.length <= 200 && /[A-Za-z]/.test(clave) && /\d/.test(clave);
}

export const nuevoToken = () => crypto.randomBytes(32).toString('base64url');
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');
export const hashConPimienta = (t) => crypto.createHmac('sha256', config.pimienta).update(t).digest('hex');
export const codigoNumerico = (digitos = 6) => String(crypto.randomInt(0, 10 ** digitos)).padStart(digitos, '0');

export function firmaValida(cuerpoCrudo, firmaHex, secreto = config.pagosWebhookSecreto) {
  if (typeof firmaHex !== 'string' || !/^[0-9a-f]{64}$/i.test(firmaHex)) return false;
  const esperada = crypto.createHmac('sha256', secreto).update(cuerpoCrudo).digest();
  return crypto.timingSafeEqual(esperada, Buffer.from(firmaHex, 'hex'));
}

export function firmar(cuerpo, secreto = config.pagosWebhookSecreto) {
  return crypto.createHmac('sha256', secreto).update(cuerpo).digest('hex');
}
