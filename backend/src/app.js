import { readFileSync } from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import { config } from './config.js';
import { sinContexto, esUuid } from './db.js';
import { hashToken } from './seguridad.js';
import rutasSalud from './routes/salud.js';
import rutasAuth from './routes/auth.js';
import rutasClinica from './routes/clinica.js';
import rutasApp from './routes/app-propietario.js';
import rutasOcoro from './routes/ocoro.js';
import rutasPagos from './routes/pagos.js';
import rutasDemo from './routes/demo.js';
import rutasServicios from './routes/servicios.js';
import rutasCuidado from './routes/cuidado.js';

export class ErrorHttp extends Error {
  constructor(status, codigo, mensaje) { super(mensaje); this.status = status; this.codigo = codigo; }
}
export const falla = (status, codigo, mensaje) => { throw new ErrorHttp(status, codigo, mensaje); };

const MIMES_ARCHIVO = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export async function construirApp(opciones = {}) {
  const sitio = config.sitioDir ? readFileSync(path.join(config.sitioDir, 'index.html')) : null;
  const app = Fastify({
    logger: opciones.logger ?? (config.produccion ? { level: 'info', redact: ['req.headers.authorization', 'req.headers.cookie'] } : false),
    trustProxy: config.trustProxy,
    bodyLimit: 1024 * 1024
  });

  // Archivos clínicos: cuerpo binario de hasta 10 MB, sólo tipos permitidos.
  app.addContentTypeParser(MIMES_ARCHIVO, { parseAs: 'buffer', bodyLimit: 10 * 1024 * 1024 }, (req, body, done) => done(null, body));
  // El aviso del proveedor de pagos se verifica sobre el cuerpo exacto recibido.
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    req.cuerpoCrudo = body;
    if (body === '') return done(null, {});
    try { done(null, JSON.parse(body)); } catch { done(new ErrorHttp(400, 'json_invalido', 'El cuerpo no es JSON válido')); }
  });

  app.addHook('onSend', async (req, reply, payload) => {
    reply.header('cache-control', 'no-store');
    reply.header('x-content-type-options', 'nosniff');
    if (sitio) {
      // Sin Nginx delante: las mismas cabeceras que pone deploy/comun/nginx-comun.conf.
      reply.header('strict-transport-security', 'max-age=31536000');
      reply.header('x-frame-options', 'DENY');
      reply.header('referrer-policy', 'strict-origin-when-cross-origin');
      reply.header('permissions-policy', 'camera=(self), geolocation=(self), microphone=()');
    }
    return payload;
  });

  // Autenticación: Authorization: Bearer <token>. El token sólo existe en la base como hash.
  app.decorateRequest('ctx', null);
  app.addHook('onRequest', async (req) => {
    const h = req.headers.authorization;
    if (!h || !h.startsWith('Bearer ')) return;
    const token = h.slice(7).trim();
    if (token.length < 20 || token.length > 100) return;
    const { rows } = await sinContexto('SELECT * FROM kv.auth_validar_sesion($1)', [hashToken(token)]);
    if (!rows.length) return;
    const s = rows[0];
    req.tokenHash = hashToken(token);
    req.ctx = {
      usuarioId: s.usuario_id, propietarioId: s.propietario_id, rol: s.rol, clinicaId: s.clinica_id,
      nombre: s.nombre, debeCambiarClave: s.debe_cambiar_clave, clinicaEstado: s.clinica_estado, modo: 'normal'
    };
    // Soporte de OCORO entrando a una clínica con acceso aprobado y vigente: sólo lectura.
    const soporte = req.headers['x-soporte-clinica'];
    if (soporte && s.rol === 'ocoro_soporte' && esUuid(soporte)) {
      const v = await sinContexto('SELECT kv.acceso_soporte_vigente($1, $2) AS ok', [s.usuario_id, soporte]);
      if (v.rows[0].ok) Object.assign(req.ctx, { clinicaId: soporte, modo: 'soporte' });
    }
  });

  app.decorate('requiere', (...roles) => async (req) => {
    if (!req.ctx) falla(401, 'no_autenticado', 'Inicie sesión');
    if (req.ctx.debeCambiarClave && !req.routeOptions.url.startsWith('/api/auth/')) falla(403, 'cambiar_clave', 'Debe cambiar su contraseña antes de continuar');
    if (roles.length && !roles.includes(req.ctx.rol)) falla(403, 'sin_permiso', 'Su rol no permite esta operación');
    if (req.ctx.clinicaEstado === 'suspendida' && req.method !== 'GET' && !req.routeOptions.url.includes('/exportar'))
      falla(403, 'clinica_suspendida', 'Cuenta suspendida: sólo lectura y exportación');
    if (req.ctx.clinicaEstado === 'solo_lectura' && req.method !== 'GET') falla(403, 'clinica_solo_lectura', 'Cuenta en sólo lectura');
    if (req.ctx.modo === 'soporte' && req.method !== 'GET') falla(403, 'soporte_solo_lectura', 'El acceso de soporte es de sólo lectura');
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ErrorHttp) return reply.code(err.status).send({ error: err.codigo, mensaje: err.message });
    if (err.validation) return reply.code(400).send({ error: 'datos_invalidos', mensaje: err.message });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: err.code ?? 'solicitud_invalida', mensaje: err.message });
    // Errores de PostgreSQL
    switch (err.code) {
      case '42501': return reply.code(403).send({ error: 'sin_permiso', mensaje: 'Operación no permitida para su clínica o rol' });
      case '23505': return reply.code(409).send({ error: 'duplicado', mensaje: 'Ya existe un registro con esos datos' });
      case '23503': return reply.code(422).send({ error: 'referencia_invalida', mensaje: 'Un dato relacionado no existe o no es visible' });
      case '23514': case '22P02': case '22007': case '22008': return reply.code(400).send({ error: 'datos_invalidos', mensaje: 'Datos con formato o valor no válido' });
      case 'P0001': {
        const m = /^(KV\d{3}): (.*)$/.exec(err.message);
        if (m) return reply.code(409).send({ error: m[1], mensaje: m[2] });
      }
    }
    req.log?.error?.(err);
    if (!config.produccion && (!opciones.silencioso || process.env.KV_DEBUG)) console.error(err);
    return reply.code(500).send({ error: 'error_interno', mensaje: 'Error interno' });
  });

  // Interfaz (portal web y app móvil en una sola página), cuando no hay Nginx delante.
  const enviarPagina = (reply) => reply.code(200).type('text/html; charset=utf-8').send(sitio);
  if (sitio) {
    app.get('/', (req, reply) => enviarPagina(reply));
    app.get('/index.html', (req, reply) => enviarPagina(reply));
  }

  app.setNotFoundHandler((req, reply) => {
    // Igual que «try_files … /index.html» de Nginx: rutas que no son de la API devuelven la página.
    if (sitio && (req.method === 'GET' || req.method === 'HEAD') && !req.url.startsWith('/api/')) return enviarPagina(reply);
    return reply.code(404).send({ error: 'no_encontrado', mensaje: 'Ruta no encontrada' });
  });

  await app.register(rutasSalud);
  await app.register(rutasAuth);
  await app.register(rutasClinica);
  await app.register(rutasApp);
  await app.register(rutasOcoro);
  await app.register(rutasPagos);
  await app.register(rutasServicios);
  await app.register(rutasCuidado);
  if (config.demo) await app.register(rutasDemo);
  return app;
}
