// Configuración desde variables de entorno. Falla al arrancar si falta algo obligatorio en producción.
import { readFileSync } from 'node:fs';
const env = process.env;
const versionPaquete = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

function requerido(nombre, defecto) {
  const v = env[nombre] ?? defecto;
  if (v === undefined || v === '') throw new Error(`Falta la variable de entorno ${nombre}`);
  return v;
}

const produccion = env.NODE_ENV === 'production';

export const config = {
  produccion,
  puerto: Number(env.PORT ?? 3000),
  host: env.HOST ?? '127.0.0.1',
  // Rol sin privilegios de dueño: las políticas RLS se aplican a todas sus consultas.
  databaseUrl: env.DATABASE_URL ?? '',  // obligatorio para la API y el worker (lo verifica db.js)
  redisUrl: env.REDIS_URL ?? '',
  sesionHoras: Number(env.SESION_HORAS ?? 12),
  sesionAppHoras: Number(env.SESION_APP_HORAS ?? 24 * 30),
  otpMinutos: 10,
  // Ingresos por IP cada 10 minutos (Nginx aplica además su propio límite).
  limiteIngresoIp: Number(env.LIMITE_INGRESO_IP ?? 20),
  // Secreto compartido con el proveedor de pagos para verificar avisos (HMAC-SHA256).
  pagosWebhookSecreto: produccion ? requerido('PAGOS_WEBHOOK_SECRETO') : (env.PAGOS_WEBHOOK_SECRETO ?? 'secreto-de-desarrollo'),
  // Pimienta del hash de OTP y códigos de compartir (no se guarda en la base).
  pimienta: produccion ? requerido('KV_PIMIENTA') : (env.KV_PIMIENTA ?? 'pimienta-de-desarrollo'),
  // Envío de OTP y recordatorios: 'log' (desarrollo/piloto) o 'webhook' (pasarela SMS/WhatsApp/push propia).
  notificador: env.NOTIFICADOR ?? 'log',
  notificadorUrl: env.NOTIFICADOR_URL ?? '',
  notificadorToken: env.NOTIFICADOR_TOKEN ?? '',
  // Almacenamiento de archivos: 's3' (MinIO u otro compatible) o 'local' (disco del servidor).
  almacenamiento: env.ALMACENAMIENTO ?? 'local',
  almacenamientoDir: env.ALMACENAMIENTO_DIR ?? './storage',
  s3: {
    endPoint: env.S3_ENDPOINT ?? 'minio',
    port: Number(env.S3_PUERTO ?? 9000),
    useSSL: env.S3_SSL === 'true',
    accessKey: env.S3_ACCESS_KEY ?? '',
    secretKey: env.S3_SECRET_KEY ?? '',
    bucket: env.S3_BUCKET ?? 'kuravet',
    region: env.S3_REGION ?? 'us-east-1',
    // Host con el que el navegador alcanza los archivos (Nginx publica /archivos/ hacia MinIO).
    urlPublica: env.S3_URL_PUBLICA ?? ''
  },
  // Modo demostración: bandeja de mensajes y simulador del aviso del banco. Nunca en producción real.
  demo: env.KV_DEMO === '1',
  // Proxies de confianza para X-Forwarded-For. Por defecto, redes privadas (Nginx local o Docker).
  // Detrás del borde de Railway u otro balanceador: un número de saltos (p. ej. 1).
  trustProxy: /^\d+$/.test(env.TRUST_PROXY ?? '') ? Number(env.TRUST_PROXY)
    : (env.TRUST_PROXY || '127.0.0.1,::1,172.16.0.0/12,10.0.0.0/8,192.168.0.0/16'),
  // Carpeta de la interfaz armada (index.html). Si se define, la API sirve también la página
  // (despliegues sin Nginx, como Railway). Vacío: la sirve Nginx.
  sitioDir: env.KV_SITIO_DIR ?? '',
  version: versionPaquete
};
