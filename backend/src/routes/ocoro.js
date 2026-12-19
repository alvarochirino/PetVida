// Portal de OCORO: clínicas, contratos, métricas de uso y solicitudes de acceso de soporte.
// OCORO no ve historias clínicas ni caja: las métricas son conteos agregados.
import crypto from 'node:crypto';
import { conContexto, auditar } from '../db.js';
import { falla } from '../app.js';
import { hashClave } from '../seguridad.js';

const uuidParam = (n) => ({ type: 'object', required: [n], properties: { [n]: { type: 'string', format: 'uuid' } } });

export default async function rutasOcoro(app) {
  app.get('/api/ocoro/clinicas', { preHandler: app.requiere('ocoro_admin', 'ocoro_soporte') }, async (req) => conContexto(req.ctx, async (c) => ({
    clinicas: (await c.query(
      `SELECT cl.*, m.pacientes, m.propietarios_app, m.usuarios, m.actos_30d, m.ultimo_uso
       FROM kv.clinicas cl LEFT JOIN kv.metricas_clinicas() m ON m.clinica_id = cl.id ORDER BY cl.nombre`)).rows
  })));

  app.post('/api/ocoro/clinicas', {
    preHandler: app.requiere('ocoro_admin'),
    schema: { body: { type: 'object', required: ['nombre', 'subdominio', 'plan', 'admin'], properties: {
      nombre: { type: 'string', minLength: 2, maxLength: 120 }, subdominio: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]{1,40}$' },
      plan: { enum: ['esencial', 'profesional', 'integral'] }, fundadora: { type: 'boolean' },
      admin: { type: 'object', required: ['email', 'nombre'], properties: {
        email: { type: 'string', format: 'email', maxLength: 200 }, nombre: { type: 'string', minLength: 2, maxLength: 120 } } } } } }
  }, async (req, reply) => {
    const b = req.body;
    const temporal = crypto.randomBytes(9).toString('base64url') + '7a';
    const r = await conContexto(req.ctx, async (c) => {
      const cl = (await c.query(
        `INSERT INTO kv.clinicas (nombre, subdominio, plan, fundadora) VALUES ($1, $2, $3, $4) RETURNING id`,
        [b.nombre, b.subdominio, b.plan, b.fundadora ?? false])).rows[0];
      const u = (await c.query(
        `INSERT INTO kv.usuarios (clinica_id, email, nombre, rol, clave_hash) VALUES ($1, $2, $3, 'admin_clinica', $4) RETURNING id`,
        [cl.id, b.admin.email.toLowerCase(), b.admin.nombre, await hashClave(temporal)])).rows[0];
      await auditar(c, req, 'crear', 'clinica', cl.id, { subdominio: b.subdominio, plan: b.plan });
      return { clinicaId: cl.id, adminId: u.id };
    });
    return reply.code(201).send({ ...r, claveTemporalAdmin: temporal });
  });

  app.patch('/api/ocoro/clinicas/:clinicaId', {
    preHandler: app.requiere('ocoro_admin'),
    schema: { params: uuidParam('clinicaId'), body: { type: 'object', properties: {
      estado: { enum: ['piloto', 'activa', 'solo_lectura', 'suspendida', 'baja'] }, plan: { enum: ['esencial', 'profesional', 'integral'] },
      inicio_cobro: { type: 'string', format: 'date' }, permanencia_hasta: { type: 'string', format: 'date' } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const b = req.body;
    const { rowCount } = await c.query(
      `UPDATE kv.clinicas SET estado = coalesce($2, estado), plan = coalesce($3, plan),
              inicio_cobro = coalesce($4, inicio_cobro), permanencia_hasta = coalesce($5, permanencia_hasta) WHERE id = $1`,
      [req.params.clinicaId, b.estado ?? null, b.plan ?? null, b.inicio_cobro ?? null, b.permanencia_hasta ?? null]);
    if (!rowCount) falla(404, 'no_encontrado', 'Clínica no encontrada');
    await auditar(c, req, 'actualizar', 'clinica', req.params.clinicaId, b);
    return { ok: true };
  }));

  app.post('/api/ocoro/accesos-soporte', {
    preHandler: app.requiere('ocoro_admin', 'ocoro_soporte'),
    schema: { body: { type: 'object', required: ['clinica_id', 'ticket', 'motivo'], properties: {
      clinica_id: { type: 'string', format: 'uuid' }, ticket: { type: 'string', minLength: 3, maxLength: 40 },
      motivo: { type: 'string', minLength: 10, maxLength: 500 } } } }
  }, async (req, reply) => {
    const r = await conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `INSERT INTO kv.accesos_soporte (clinica_id, ticket, motivo) VALUES ($1, $2, $3) RETURNING id`,
        [req.body.clinica_id, req.body.ticket, req.body.motivo]);
      await auditar(c, req, 'solicitar', 'acceso_soporte', rows[0].id, { clinica_id: req.body.clinica_id, ticket: req.body.ticket });
      return rows[0];
    });
    return reply.code(201).send({ ...r, mensaje: 'El administrador de la clínica debe aprobar la solicitud' });
  });

  app.get('/api/ocoro/auditoria', { preHandler: app.requiere('ocoro_admin') }, async (req) => conContexto(req.ctx, async (c) => ({
    eventos: (await c.query(`SELECT * FROM kv.auditoria ORDER BY id DESC LIMIT 500`)).rows
  })));
}
