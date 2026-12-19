// Servicios de PetVida: catálogo de la clínica, órdenes del propietario (teleconsulta, planes, laboratorio,
// tienda, hospedaje/paseos/transporte) y panel de indicadores. Las reglas de precio, stock y estados
// las aplica la base (kv.app_crear_orden y el disparador de órdenes); aquí se exponen y se auditan.
import { conContexto, auditar } from '../db.js';
import { falla } from '../app.js';
import { notificar } from '../servicios.js';

const STAFF = ['admin_clinica', 'veterinario', 'recepcion', 'finanzas'];
const CLINICO = ['admin_clinica', 'veterinario'];
const TIPOS = ['teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte', 'domicilio', 'ambulancia', 'emergencia'];
const TIPOS_APP = TIPOS.filter((t) => !['ambulancia', 'emergencia'].includes(t));   // las urgencias van por /api/app/urgencias
// Aviso a la familia cuando la clínica avanza una urgencia o una visita a domicilio.
const AVISOS = {
  emergencia: { recibida: (o) => `La clínica ${o.clinica} recibió la alerta de ${o.mascota} y les espera${o.eta ? ` (llegada estimada en ${o.eta} min)` : ''}.`,
    en_atencion: (o) => `${o.mascota} ya está siendo atendido en ${o.clinica}.`, derivada: (o) => `${o.clinica} derivó a ${o.mascota} a otro centro. Le llamarán con los detalles.` },
  ambulancia: { asignada: (o) => `Ambulancia asignada para ${o.mascota}${o.unidad ? `: ${o.unidad}` : ''}.`, en_camino: (o) => `La ambulancia va en camino a recoger a ${o.mascota}${o.eta ? ` (unos ${o.eta} min)` : ''}.`,
    en_sitio: (o) => `La ambulancia llegó a su dirección.`, trasladando: (o) => `${o.mascota} va camino a ${o.clinica}.` },
  domicilio: { confirmada: (o) => `Visita a domicilio para ${o.mascota} confirmada.`, en_camino: (o) => `El equipo de ${o.clinica} va camino a su domicilio.` }
};
const uuidParam = (n) => ({ type: 'object', required: [n], properties: { [n]: { type: 'string', format: 'uuid' } } });
const veClinico = (ctx) => CLINICO.includes(ctx.rol) || (ctx.rol === 'ocoro_soporte' && ctx.modo === 'soporte');

const SQL_ORDEN = `
  SELECT o.id, o.tipo, o.estado, o.inicio, o.fin, o.entrega, o.direccion, o.nota, o.total_centavos, o.datos, o.resultados,
         o.validado_en, o.creado_en, o.actualizado_en, o.clinica_id, o.mascota_id,
         m.nombre AS mascota, m.especie, p.nombre AS propietario, p.telefono, cl.nombre AS clinica, u.nombre AS validado_por,
         (SELECT coalesce(json_agg(json_build_object('nombre', i.nombre, 'cantidad', i.cantidad, 'precio_centavos', i.precio_centavos, 'catalogo_id', i.catalogo_id)), '[]')
            FROM kv.orden_items i WHERE i.orden_id = o.id) AS items,
         (SELECT json_build_object('id', g.id, 'estado', g.estado, 'medio', g.medio, 'vence_en', g.vence_en, 'referencia', g.referencia_proveedor)
            FROM kv.pagos g WHERE g.orden_id = o.id ORDER BY g.creado_en DESC LIMIT 1) AS pago
  FROM kv.ordenes o
  LEFT JOIN kv.mascotas m ON m.id = o.mascota_id
  JOIN kv.propietarios p ON p.id = o.propietario_id
  JOIN kv.clinicas cl ON cl.id = o.clinica_id
  LEFT JOIN kv.usuarios u ON u.id = o.validado_por`;

export default async function rutasServicios(app) {
  const staff = app.requiere(...STAFF, 'ocoro_soporte');

  // ---------------------------------------------------------------- panel
  app.get('/api/panel', { preHandler: staff }, async (req) => conContexto(req.ctx, async (c) => {
    const panel = (await c.query('SELECT kv.panel_clinica() AS p')).rows[0].p;
    const recordatorios = (await c.query(
      `SELECT r.programado_para, r.tipo, m.nombre AS mascota FROM kv.recordatorios r JOIN kv.mascotas m ON m.id = r.mascota_id
       WHERE r.clinica_id = kv.ctx_clinica() AND r.estado = 'programado' ORDER BY r.programado_para LIMIT 5`)).rows;
    const renovaciones = (await c.query(
      `SELECT o.fin, m.nombre AS mascota FROM kv.ordenes o JOIN kv.mascotas m ON m.id = o.mascota_id
       WHERE o.clinica_id = kv.ctx_clinica() AND o.tipo = 'plan' AND o.estado = 'activa' AND o.fin BETWEEN now() AND now() + interval '10 days'
       ORDER BY o.fin LIMIT 5`)).rows;
    return { ...panel, recordatorios, renovaciones };
  }));

  // ---------------------------------------------------------------- catálogo (clínica)
  app.get('/api/catalogo', { preHandler: staff }, async (req) => {
    const tipo = TIPOS.includes(req.query.tipo) ? req.query.tipo : null;
    return conContexto(req.ctx, async (c) => ({
      catalogo: (await c.query(
        `SELECT id, tipo, nombre, descripcion, categoria, precio_centavos, periodo, stock, detalle, activo FROM kv.catalogo
         WHERE clinica_id = kv.ctx_clinica() AND ($1::text IS NULL OR tipo = $1) ORDER BY tipo, nombre`, [tipo])).rows
    }));
  });

  const camposCatalogo = {
    nombre: { type: 'string', minLength: 2, maxLength: 120 }, descripcion: { type: 'string', maxLength: 500 },
    categoria: { type: 'string', maxLength: 60 }, precio_centavos: { type: 'integer', minimum: 1, maximum: 100000000 },
    stock: { type: 'integer', minimum: 0, maximum: 100000 }, detalle: { type: 'object' }, activo: { type: 'boolean' }
  };
  app.post('/api/catalogo', {
    preHandler: app.requiere('admin_clinica'),
    schema: { body: { type: 'object', required: ['tipo', 'nombre', 'precio_centavos'], properties: {
      tipo: { enum: TIPOS }, periodo: { enum: ['unico', 'mensual', 'noche'] }, ...camposCatalogo } } }
  }, async (req, reply) => {
    const b = req.body;
    if ((b.tipo === 'producto') !== (b.stock !== undefined)) falla(400, 'datos_invalidos', 'Sólo los productos llevan stock, y lo requieren');
    const periodo = b.periodo ?? (b.tipo === 'plan' ? 'mensual' : b.tipo === 'hospedaje' ? 'noche' : 'unico');
    const r = await conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `INSERT INTO kv.catalogo (tipo, nombre, descripcion, categoria, precio_centavos, periodo, stock, detalle)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [b.tipo, b.nombre, b.descripcion ?? null, b.categoria ?? null, b.precio_centavos, periodo, b.stock ?? null, b.detalle ?? {}]);
      await auditar(c, req, 'crear', 'catalogo', rows[0].id, { tipo: b.tipo, precio_centavos: b.precio_centavos });
      return rows[0];
    });
    return reply.code(201).send(r);
  });

  app.patch('/api/catalogo/:catalogoId', {
    preHandler: app.requiere('admin_clinica'),
    schema: { params: uuidParam('catalogoId'), body: { type: 'object', properties: camposCatalogo } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const b = req.body;
    const { rowCount } = await c.query(
      `UPDATE kv.catalogo SET nombre = coalesce($2, nombre), descripcion = coalesce($3, descripcion), categoria = coalesce($4, categoria),
              precio_centavos = coalesce($5, precio_centavos), stock = CASE WHEN tipo = 'producto' THEN coalesce($6, stock) ELSE stock END,
              detalle = coalesce($7, detalle), activo = coalesce($8, activo)
       WHERE id = $1`,
      [req.params.catalogoId, b.nombre ?? null, b.descripcion ?? null, b.categoria ?? null, b.precio_centavos ?? null, b.stock ?? null, b.detalle ?? null, b.activo ?? null]);
    if (!rowCount) falla(404, 'no_encontrado', 'Elemento del catálogo no encontrado');
    await auditar(c, req, 'actualizar', 'catalogo', req.params.catalogoId, b);
    return { ok: true };
  }));

  // ---------------------------------------------------------------- órdenes (clínica)
  app.get('/api/ordenes', { preHandler: staff }, async (req) => {
    const tipos = String(req.query.tipo ?? '').split(',').filter((t) => TIPOS.includes(t));
    const mascota = /^[0-9a-f-]{36}$/.test(req.query.mascota_id ?? '') ? req.query.mascota_id : null;
    return conContexto(req.ctx, async (c) => {
      const rows = (await c.query(`${SQL_ORDEN}
        WHERE o.clinica_id = kv.ctx_clinica() AND (cardinality($1::text[]) = 0 OR o.tipo = ANY($1)) AND ($2::uuid IS NULL OR o.mascota_id = $2)
        ORDER BY coalesce(o.inicio, o.creado_en) DESC LIMIT 300`, [tipos, mascota])).rows;
      // recepción y finanzas no ven resultados clínicos
      if (!veClinico(req.ctx)) rows.forEach((o) => { o.resultados = o.resultados ? 'reservado' : null; });
      return { ordenes: rows };
    });
  });

  app.patch('/api/ordenes/:ordenId', {
    preHandler: app.requiere(...STAFF),
    schema: { params: uuidParam('ordenId'), body: { type: 'object', properties: {
      estado: { type: 'string', maxLength: 30 },
      personal: { type: 'string', maxLength: 120 }, reporte: { type: 'string', maxLength: 2000 },
      triage: { enum: ['rojo', 'naranja', 'amarillo', 'verde'] }, unidad: { type: 'string', maxLength: 120 }, eta_min: { type: 'integer', minimum: 1, maximum: 240 },
      resultados: { type: 'array', maxItems: 60, items: { type: 'object', required: ['parametro', 'valor'], properties: {
        parametro: { type: 'string', maxLength: 80 }, valor: { type: 'string', maxLength: 40 }, unidad: { type: 'string', maxLength: 30 },
        ref_min: { type: 'number' }, ref_max: { type: 'number' } } } } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const b = req.body;
    const extra = {};
    if (b.personal !== undefined) extra.personal = b.personal;
    if (b.reporte !== undefined) extra.reporte = b.reporte;
    if (b.triage !== undefined) { if (!CLINICO.includes(req.ctx.rol)) falla(403, 'sin_permiso', 'El triaje lo define el equipo clínico'); extra.triage = b.triage; }
    if (b.unidad !== undefined) extra.unidad = b.unidad;
    if (b.eta_min !== undefined) extra.eta_min = b.eta_min;
    const { rows } = await c.query(
      `UPDATE kv.ordenes SET estado = coalesce($2, estado), datos = datos || $3::jsonb,
              resultados = CASE WHEN $4::jsonb IS NULL THEN resultados ELSE $4::jsonb END
       WHERE id = $1 RETURNING estado, mascota_id, tipo, propietario_id, datos`,
      [req.params.ordenId, b.estado ?? null, JSON.stringify(extra), b.resultados ? JSON.stringify(b.resultados) : null]);
    if (!rows.length) falla(404, 'no_encontrado', 'Orden no encontrada');
    await auditar(c, req, b.estado ? 'estado_' + b.estado : 'actualizar', 'orden', req.params.ordenId, { resultados: !!b.resultados, ...extra });
    const o = rows[0], plantilla = b.estado && AVISOS[o.tipo]?.[b.estado];
    if (plantilla) {
      const x = (await c.query(
        `SELECT p.telefono, m.nombre AS mascota, cl.nombre AS clinica FROM kv.propietarios p, kv.mascotas m, kv.clinicas cl
         WHERE p.id = $1 AND m.id = $2 AND cl.id = kv.ctx_clinica()`, [o.propietario_id, o.mascota_id])).rows[0];
      if (x) await notificar({ telefono: x.telefono, tipo: 'urgencia', mensaje: 'PetVida: ' + plantilla({ ...x, clinica: x.clinica.replace(' (demostración)', ''), eta: o.datos?.eta_min, unidad: o.datos?.unidad }) })
        .catch((e) => req.log.error(e));
    }
    return { ok: true, estado: o.estado };
  }));

  // ---------------------------------------------------------------- app del propietario
  const propietario = app.requiere('propietario');

  app.get('/api/app/catalogo', { preHandler: propietario }, async (req) => {
    const tipo = TIPOS.includes(req.query.tipo) ? req.query.tipo : null;
    return conContexto(req.ctx, async (c) => ({
      catalogo: (await c.query(
        `SELECT k.id, k.clinica_id, cl.nombre AS clinica, k.tipo, k.nombre, k.descripcion, k.categoria, k.precio_centavos, k.periodo,
                CASE WHEN k.tipo = 'producto' THEN k.stock > 0 END AS disponible, k.detalle
         FROM kv.catalogo k JOIN kv.clinicas cl ON cl.id = k.clinica_id
         WHERE k.activo AND cl.estado IN ('piloto', 'activa') AND ($1::text IS NULL OR k.tipo = $1) ORDER BY k.tipo, k.precio_centavos`, [tipo])).rows
    }));
  });

  app.post('/api/app/ordenes', {
    preHandler: propietario,
    schema: { body: { type: 'object', required: ['clinica_id', 'tipo', 'items', 'medio'], properties: {
      clinica_id: { type: 'string', format: 'uuid' }, tipo: { enum: TIPOS_APP }, mascota_id: { type: 'string', format: 'uuid' },
      items: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', required: ['catalogo_id'], properties: {
        catalogo_id: { type: 'string', format: 'uuid' }, cantidad: { type: 'integer', minimum: 1, maximum: 20 } } } },
      inicio: { type: 'string', format: 'date-time' }, fin: { type: 'string', format: 'date-time' },
      entrega: { enum: ['delivery', 'retiro'] }, direccion: { type: 'string', maxLength: 300 }, nota: { type: 'string', maxLength: 500 },
      medio: { enum: ['qr', 'tarjeta', 'billetera', 'transferencia'] } } } }
  }, async (req, reply) => {
    const b = req.body;
    const r = await conContexto(req.ctx, async (c) => (await c.query(
      'SELECT * FROM kv.app_crear_orden($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
      [b.clinica_id, b.tipo, b.mascota_id ?? null, JSON.stringify(b.items), b.inicio ?? null, b.fin ?? null, b.entrega ?? null, b.direccion ?? null, b.nota ?? null, b.medio])).rows[0]);
    // En producción, la pasarela (banco, tarjeta o billetera) recibe pagoId y monto, y avisa a /api/pagos/aviso.
    return reply.code(201).send({ ordenId: r.orden_id, pagoId: r.pago_id, total_centavos: Number(r.total), vence_en: r.vence_en });
  });

  app.get('/api/app/ordenes', { preHandler: propietario }, async (req) => {
    const tipos = String(req.query.tipo ?? '').split(',').filter((t) => TIPOS.includes(t));
    return conContexto(req.ctx, async (c) => {
      const rows = (await c.query(`${SQL_ORDEN}
        WHERE o.propietario_id = kv.ctx_propietario() AND (cardinality($1::text[]) = 0 OR o.tipo = ANY($1))
        ORDER BY o.creado_en DESC LIMIT 100`, [tipos])).rows;
      for (const o of rows) {
        if (o.estado !== 'resultado_listo') o.resultados = null;          // sólo resultados validados
        if (!['confirmada', 'en_curso'].includes(o.estado)) delete o.datos.sala;
        delete o.telefono;
      }
      return { ordenes: rows };
    });
  });

  app.post('/api/app/ordenes/:ordenId/cancelar', { preHandler: propietario, schema: { params: uuidParam('ordenId') } }, async (req) =>
    conContexto(req.ctx, async (c) => {
      await c.query('SELECT kv.app_cancelar_orden($1)', [req.params.ordenId]);
      return { ok: true };
    }));
}
