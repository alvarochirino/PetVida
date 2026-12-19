// API de la app del propietario. El contexto lleva sólo propietario_id: las políticas RLS
// limitan cada consulta a sus mascotas y a lo que las clínicas marcaron como visible.
import crypto from 'node:crypto';
import { conContexto, auditar } from '../db.js';
import { falla } from '../app.js';
import { hashConPimienta } from '../seguridad.js';

const uuidParam = (n) => ({ type: 'object', required: [n], properties: { [n]: { type: 'string', format: 'uuid' } } });
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export default async function rutasApp(app) {
  const propietario = app.requiere('propietario');

  app.get('/api/app/mascotas', { preHandler: propietario }, async (req) => conContexto(req.ctx, async (c) => ({
    mascotas: (await c.query(
      `SELECT m.id, m.nombre, m.especie, m.raza, m.sexo, m.nacimiento_estimado, m.microchip, m.alergias,
              (SELECT coalesce(json_agg(json_build_object('id', cl.id, 'nombre', cl.nombre)), '[]')
                 FROM kv.consentimientos co JOIN kv.clinicas cl ON cl.id = co.clinica_id
                 WHERE co.mascota_id = m.id AND co.alcance = 'atencion' AND co.revocado_en IS NULL) AS clinicas
       FROM kv.mascotas m WHERE m.propietario_id = kv.ctx_propietario() ORDER BY m.nombre`)).rows
  })));

  app.get('/api/app/mascotas/:mascotaId/carnet', { preHandler: propietario, schema: { params: uuidParam('mascotaId') } }, async (req) =>
    conContexto(req.ctx, async (c) => {
      const id = req.params.mascotaId;
      const mascota = (await c.query('SELECT id, nombre, especie, raza, sexo, nacimiento_estimado, microchip, alergias FROM kv.mascotas WHERE id = $1', [id])).rows[0];
      if (!mascota) falla(404, 'no_encontrado', 'Mascota no encontrada');
      const vacunas = (await c.query(
        `SELECT vacuna, aplicada_en, proxima_en,
                CASE WHEN proxima_en IS NULL THEN 'sin_refuerzo' WHEN proxima_en < current_date THEN 'vencida'
                     WHEN proxima_en <= current_date + 7 THEN 'por_vencer' ELSE 'al_dia' END AS estado
         FROM kv.vacunaciones WHERE mascota_id = $1 ORDER BY aplicada_en DESC`, [id])).rows;
      const indicaciones = (await c.query(
        `SELECT a.creado_en, a.motivo, a.indicaciones_propietario, cl.nombre AS clinica
         FROM kv.actos_clinicos a LEFT JOIN kv.clinicas cl ON cl.id = a.clinica_id
         WHERE a.mascota_id = $1 AND a.indicaciones_propietario IS NOT NULL ORDER BY a.creado_en DESC LIMIT 20`, [id])).rows;
      const citas = (await c.query(
        `SELECT ci.id, ci.inicio, ci.motivo, ci.estado, cl.nombre AS clinica FROM kv.citas ci LEFT JOIN kv.clinicas cl ON cl.id = ci.clinica_id
         WHERE ci.mascota_id = $1 AND ci.inicio >= now() - interval '1 day' ORDER BY ci.inicio`, [id])).rows;
      return { mascota, vacunas, indicaciones, citas };
    }));

  app.post('/api/app/citas', {
    preHandler: propietario,
    schema: { body: { type: 'object', required: ['mascota_id', 'clinica_id', 'inicio', 'motivo'], properties: {
      mascota_id: { type: 'string', format: 'uuid' }, clinica_id: { type: 'string', format: 'uuid' },
      inicio: { type: 'string', format: 'date-time' }, motivo: { type: 'string', minLength: 2, maxLength: 120 },
      nota: { type: 'string', maxLength: 500 } } } }
  }, async (req, reply) => {
    const b = req.body;
    if (new Date(b.inicio) <= new Date()) falla(400, 'fecha_pasada', 'Elija una fecha futura');
    const r = await conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `INSERT INTO kv.citas (clinica_id, mascota_id, inicio, motivo, nota_propietario, origen, estado)
         VALUES ($1, $2, $3, $4, $5, 'app', 'solicitada') RETURNING id, estado`,
        [b.clinica_id, b.mascota_id, b.inicio, b.motivo, b.nota ?? null]);
      return rows[0];
    });
    return reply.code(201).send({ ...r, mensaje: 'La clínica confirmará su solicitud' });
  });

  app.post('/api/app/citas/:citaId/cancelar', { preHandler: propietario, schema: { params: uuidParam('citaId') } }, async (req) =>
    conContexto(req.ctx, async (c) => {
      const { rowCount } = await c.query(`UPDATE kv.citas SET estado = 'cancelada' WHERE id = $1 AND estado IN ('solicitada', 'confirmada')`, [req.params.citaId]);
      if (!rowCount) falla(404, 'no_encontrado', 'Cita no encontrada o ya no se puede cancelar');
      return { ok: true };
    }));

  // Código temporal para que otra clínica vea el historial (se muestra como QR en la app).
  app.post('/api/app/mascotas/:mascotaId/compartir', { preHandler: propietario, schema: { params: uuidParam('mascotaId') } }, async (req) => {
    const codigo = Array.from(crypto.randomBytes(8), (b) => ALFABETO[b % ALFABETO.length]).join('');
    const expira = await conContexto(req.ctx, async (c) => {
      const { rows } = await c.query('SELECT kv.compartir_crear($1, $2) AS expira', [req.params.mascotaId, hashConPimienta(`compartir:${codigo}`)]);
      await auditar(c, req, 'compartir', 'mascota', req.params.mascotaId);
      return rows[0].expira;
    });
    return { codigo, expira };
  });

  app.get('/api/app/consentimientos', { preHandler: propietario }, async (req) => conContexto(req.ctx, async (c) => ({
    consentimientos: (await c.query(
      `SELECT co.id, co.alcance, co.vigente_hasta, co.otorgado_en, m.nombre AS mascota, cl.nombre AS clinica
       FROM kv.consentimientos co JOIN kv.mascotas m ON m.id = co.mascota_id LEFT JOIN kv.clinicas cl ON cl.id = co.clinica_id
       WHERE co.revocado_en IS NULL AND (co.vigente_hasta IS NULL OR co.vigente_hasta > now()) ORDER BY co.otorgado_en DESC`)).rows
  })));

  app.post('/api/app/consentimientos/:consentimientoId/revocar', { preHandler: propietario, schema: { params: uuidParam('consentimientoId') } }, async (req) =>
    conContexto(req.ctx, async (c) => {
      const { rowCount } = await c.query('UPDATE kv.consentimientos SET revocado_en = now() WHERE id = $1 AND revocado_en IS NULL', [req.params.consentimientoId]);
      if (!rowCount) falla(404, 'no_encontrado', 'Autorización no encontrada');
      await auditar(c, req, 'revocar', 'consentimiento', req.params.consentimientoId);
      return { ok: true };
    }));

  app.patch('/api/app/preferencias', {
    preHandler: propietario,
    schema: { body: { type: 'object', required: ['acepta_promociones'], properties: { acepta_promociones: { type: 'boolean' } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    await c.query('UPDATE kv.propietarios SET acepta_promociones = $1 WHERE id = kv.ctx_propietario()', [req.body.acepta_promociones]);
    await auditar(c, req, 'preferencias', 'propietario', req.ctx.propietarioId, { acepta_promociones: req.body.acepta_promociones });
    return { ok: true };
  }));
}
