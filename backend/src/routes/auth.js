import { sinContexto, conContexto } from '../db.js';
import { config } from '../config.js';
import { falla } from '../app.js';
import {
  verificarClave, verificarFicticio, hashClave, claveValida, nuevoToken, hashToken,
  hashConPimienta, codigoNumerico
} from '../seguridad.js';
import { dentroDeLimite, notificar } from '../servicios.js';

const TEL = /^\+[0-9]{8,15}$/;

export default async function rutasAuth(app) {
  // ---------------------------------------------------------------- personal (clínicas y OCORO)
  app.post('/api/auth/ingresar', {
    schema: { body: { type: 'object', required: ['email', 'clave'], properties: {
      email: { type: 'string', maxLength: 200 }, clave: { type: 'string', maxLength: 200 } } } }
  }, async (req) => {
    const email = req.body.email.trim().toLowerCase();
    if (!(await dentroDeLimite(`ingreso:ip:${req.ip}`, config.limiteIngresoIp, 600))) falla(429, 'demasiados_intentos', 'Demasiados intentos; espere unos minutos');

    const { rows } = await sinContexto('SELECT * FROM kv.auth_usuario_por_email($1)', [email]);
    const u = rows[0];
    if (!u) { await verificarFicticio(req.body.clave); falla(401, 'credenciales', 'Correo o contraseña incorrectos'); }
    if (u.bloqueado_hasta && new Date(u.bloqueado_hasta) > new Date()) falla(423, 'bloqueado', 'Cuenta bloqueada temporalmente por intentos fallidos');
    const ok = await verificarClave(req.body.clave, u.clave_hash);
    await sinContexto('SELECT kv.auth_registrar_intento($1, $2)', [u.id, ok]);
    if (!ok || !u.activo) falla(401, 'credenciales', 'Correo o contraseña incorrectos');
    if (u.clinica_estado === 'baja') falla(403, 'clinica_baja', 'La clínica ya no tiene servicio');

    const token = nuevoToken();
    await sinContexto('SELECT kv.auth_crear_sesion($1, $2, NULL, $3, $4)', [hashToken(token), u.id, config.sesionHoras, req.ip]);
    return { token, usuario: { id: u.id, nombre: u.nombre, rol: u.rol, clinicaId: u.clinica_id, debeCambiarClave: u.debe_cambiar_clave } };
  });

  app.post('/api/auth/salir', { preHandler: app.requiere() }, async (req) => {
    await sinContexto('SELECT kv.auth_revocar_sesion($1)', [req.tokenHash]);
    return { ok: true };
  });

  app.get('/api/auth/yo', { preHandler: app.requiere() }, async (req) => {
    const { usuarioId, propietarioId, rol, clinicaId, nombre, debeCambiarClave, modo } = req.ctx;
    const clinica = clinicaId ? await conContexto(req.ctx, async (c) =>
      (await c.query('SELECT nombre, estado, plan, permanencia_hasta, departamento, ciudad, emergencias_24h FROM kv.clinicas WHERE id = $1', [clinicaId])).rows[0] ?? null) : null;
    return { usuarioId, propietarioId, rol, clinicaId, nombre, debeCambiarClave, modo, clinica };
  });

  app.post('/api/auth/clave', {
    preHandler: app.requiere(),
    schema: { body: { type: 'object', required: ['actual', 'nueva'], properties: {
      actual: { type: 'string', maxLength: 200 }, nueva: { type: 'string', maxLength: 200 } } } }
  }, async (req) => {
    if (!req.ctx.usuarioId) falla(400, 'no_aplica', 'Los propietarios ingresan con código');
    const { rows: yo } = await sinContexto('SELECT kv.auth_hash_de($1) AS h', [req.ctx.usuarioId]);
    if (!(await verificarClave(req.body.actual, yo[0].h))) falla(401, 'credenciales', 'La contraseña actual no es correcta');
    if (!claveValida(req.body.nueva)) falla(400, 'clave_debil', 'Use al menos 12 caracteres con letras y números');
    if (req.body.nueva === req.body.actual) falla(400, 'clave_repetida', 'La nueva contraseña debe ser distinta');
    await sinContexto('SELECT kv.auth_cambiar_clave($1, $2)', [req.ctx.usuarioId, await hashClave(req.body.nueva)]);
    return { ok: true, mensaje: 'Contraseña cambiada; vuelva a ingresar' };
  });

  // ---------------------------------------------------------------- propietarios (app móvil)
  app.post('/api/app/codigo', {
    schema: { body: { type: 'object', required: ['telefono'], properties: { telefono: { type: 'string', maxLength: 20 } } } }
  }, async (req) => {
    const tel = req.body.telefono.replace(/\s/g, '');
    if (!TEL.test(tel)) falla(400, 'telefono_invalido', 'Use el formato internacional, p. ej. +59170000000');
    if (!(await dentroDeLimite(`otp:tel:${tel}`, 3, 600)) || !(await dentroDeLimite(`otp:ip:${req.ip}`, 10, 600)))
      falla(429, 'demasiados_intentos', 'Demasiadas solicitudes; espere unos minutos');
    const existe = (await sinContexto('SELECT kv.propietario_existe($1) AS e', [tel])).rows[0].e;
    // Misma respuesta exista o no el número, para no revelar quién es cliente.
    if (existe) {
      const codigo = codigoNumerico(6);
      await sinContexto('SELECT kv.otp_guardar($1, $2, $3)', [tel, hashConPimienta(`${tel}:${codigo}`), config.otpMinutos]);
      await notificar({ telefono: tel, tipo: 'otp', mensaje: `Kuravet: su código es ${codigo}. Vence en ${config.otpMinutos} minutos.` });
    }
    return { ok: true, mensaje: 'Si el número está registrado por su clínica, recibirá un código' };
  });

  app.post('/api/app/ingresar', {
    schema: { body: { type: 'object', required: ['telefono', 'codigo'], properties: {
      telefono: { type: 'string', maxLength: 20 }, codigo: { type: 'string', pattern: '^[0-9]{6}$' } } } }
  }, async (req) => {
    const tel = req.body.telefono.replace(/\s/g, '');
    const { rows } = await sinContexto('SELECT kv.otp_verificar($1, $2) AS id', [tel, hashConPimienta(`${tel}:${req.body.codigo}`)]);
    if (!rows[0].id) falla(401, 'codigo_invalido', 'Código incorrecto o vencido');
    const token = nuevoToken();
    await sinContexto('SELECT kv.auth_crear_sesion($1, NULL, $2, $3, $4)', [hashToken(token), rows[0].id, config.sesionAppHoras, req.ip]);
    return { token, propietarioId: rows[0].id };
  });
}
