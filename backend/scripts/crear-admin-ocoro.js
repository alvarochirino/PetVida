// Crea (o reinicia la clave de) un administrador global de OCORO. Uso:
//   DATABASE_URL_ADMIN=... node scripts/crear-admin-ocoro.js correo@ocoro.bo "Nombre Apellido"
// Imprime una contraseña temporal una sola vez; el sistema exige cambiarla en el primer ingreso.
import crypto from 'node:crypto';
import pg from 'pg';
import { hashClave } from '../src/seguridad.js';

const [email, nombre = 'Administrador OCORO'] = process.argv.slice(2);
if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) { console.error('Uso: crear-admin-ocoro.js <correo> [nombre]'); process.exit(2); }
const temporal = crypto.randomBytes(12).toString('base64url') + '9k';
const client = new pg.Client({ connectionString: process.env.DATABASE_URL_ADMIN });
await client.connect();
await client.query(
  `INSERT INTO kv.usuarios (email, nombre, rol, clave_hash, debe_cambiar_clave)
   VALUES (lower($1), $2, 'ocoro_admin', $3, true)
   ON CONFLICT (email) DO UPDATE SET clave_hash = EXCLUDED.clave_hash, debe_cambiar_clave = true, intentos_fallidos = 0, bloqueado_hasta = NULL`,
  [email, nombre, await hashClave(temporal)]);
await client.end();
console.log(`Usuario: ${email.toLowerCase()}\nContraseña temporal: ${temporal}`);
