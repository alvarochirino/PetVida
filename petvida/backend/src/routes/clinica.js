import crypto from 'node:crypto';
import { conContexto, auditar, esUuid } from '../db.js';
import { falla } from '../app.js';
import { hashClave, hashConPimienta } from '../seguridad.js';
import { guardarArchivo, leerArchivo, claveObjeto } from '../servicios.js';

const STAFF = ['admin_clinica', 'veterinario', 'recepcion', 'finanzas'];
const CLINICO = ['admin_clinica', 'veterinario'];
const CAJA = ['admin_clinica', 'recepcion', 'finanzas'];
const AGENDA = ['admin_clinica', 'veterinario', 'recepcion'];

const uuidParam = (nombre) => ({ type: 'object', required: [nombre], properties: { [nombre]: { type: 'string', format: 'uuid' } } });
const FECHA = { type: 'string', format: 'date' };

export default async function rutasClinica(app) {
  const soloLectura = (...roles) => app.requiere(...roles, ...(roles.length ? ['ocoro_soporte'] : []));

  // ---------------------------------------------------------------- pacientes
  app.get('/api/pacientes', { preHandler: soloLectura(...STAFF) }, async (req) => {
    const buscar = String(req.query.buscar ?? '').trim().slice(0, 60);
    return conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `SELECT m.id, m.nombre, m.especie, m.raza, m.microchip, pc.historia_numero, pc.estado, pc.trasladado_en,
                p.nombre AS propietario, p.telefono
         FROM kv.pacientes_clinica pc
         JOIN kv.mascotas m ON m.id = pc.mascota_id
         JOIN kv.propietarios p ON p.id = m.propietario_id
         WHERE pc.clinica_id = kv.ctx_clinica()
           AND ($1 = '' OR m.nombre ILIKE '%' || $1 || '%' OR p.nombre ILIKE '%' || $1 || '%' OR m.microchip = $1 OR p.telefono LIKE '%' || $1)
         ORDER BY m.nombre LIMIT 100`, [buscar]);
      return { pacientes: rows };
    });
  });

  app.post('/api/pacientes', {
    preHandler: app.requiere(...STAFF),
    schema: { body: { type: 'object', required: ['propietario', 'mascota'], properties: {
      propietario: { type: 'object', required: ['nombre', 'telefono'], properties: {
        nombre: { type: 'string', minLength: 2, maxLength: 120 }, telefono: { type: 'string', pattern: '^\\+[0-9]{8,15}$' },
        email: { type: 'string', maxLength: 200 } } },
      mascota: { type: 'object', required: ['nombre', 'especie'], properties: {
        nombre: { type: 'string', minLength: 1, maxLength: 80 }, especie: { enum: ['canino', 'felino', 'ave', 'conejo', 'otro'] },
        raza: { type: 'string', maxLength: 80 }, sexo: { enum: ['macho', 'hembra'] }, esterilizado: { type: 'boolean' },
        nacimiento_estimado: FECHA, microchip: { type: 'string', pattern: '^[0-9]{15}$' }, alergias: { type: 'string', maxLength: 500 } } }
    } } }
  }, async (req, reply) => {
    const { propietario: p, mascota: m } = req.body;
    const r = await conContexto(req.ctx, async (c) => {
      let propId = (await c.query('SELECT kv.propietario_id_por_telefono($1) AS id', [p.telefono])).rows[0].id;
      if (!propId) {
        propId = crypto.randomUUID();
        await c.query('INSERT INTO kv.propietarios (id, nombre, telefono, email) VALUES ($1, $2, $3, $4)', [propId, p.nombre, p.telefono, p.email ?? null]);
      }
      const mascotaId = crypto.randomUUID();
      await c.query(
        `INSERT INTO kv.mascotas (id, propietario_id, nombre, especie, raza, sexo, esterilizado, nacimiento_estimado, microchip, alergias)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [mascotaId, propId, m.nombre, m.especie, m.raza ?? null, m.sexo ?? null, m.esterilizado ?? null, m.nacimiento_estimado ?? null, m.microchip ?? null, m.alergias ?? null]);
      const num = (await c.query(
        `SELECT 'H-' || lpad((count(*) + 1)::text, 5, '0') AS n FROM kv.pacientes_clinica WHERE clinica_id = kv.ctx_clinica()`)).rows[0].n;
      await c.query('INSERT INTO kv.pacientes_clinica (clinica_id, mascota_id, historia_numero) VALUES (kv.ctx_clinica(), $1, $2)', [mascotaId, num]);
      await c.query(`INSERT INTO kv.consentimientos (mascota_id, clinica_id, alcance) VALUES ($1, kv.ctx_clinica(), 'atencion')`, [mascotaId]);
      await auditar(c, req, 'crear', 'paciente', mascotaId, { historia: num });
      return { mascotaId, propietarioId: propId, historia: num };
    });
    return reply.code(201).send(r);
  });

  // La clínica canjea el código que el propietario muestra en su app (mascota atendida antes en otra clínica).
  app.post('/api/pacientes/vincular', {
    preHandler: app.requiere(...STAFF),
    schema: { body: { type: 'object', required: ['codigo'], properties: { codigo: { type: 'string', pattern: '^[A-Z0-9]{8}$' } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const { rows } = await c.query('SELECT kv.compartir_canjear($1, 24) AS id', [hashConPimienta(`compartir:${req.body.codigo}`)]);
    await auditar(c, req, 'vincular', 'paciente', rows[0].id, { via: 'codigo_propietario' });
    return { mascotaId: rows[0].id, historialVisibleHoras: 24 };
  }));

  app.get('/api/pacientes/:mascotaId', { preHandler: soloLectura(...STAFF), schema: { params: uuidParam('mascotaId') } }, async (req) =>
    conContexto(req.ctx, async (c) => {
      const id = req.params.mascotaId;
      const m = (await c.query(
        `SELECT m.*, pc.historia_numero, pc.estado AS estado_paciente, pc.trasladado_en, p.nombre AS propietario_nombre, p.telefono AS propietario_telefono, p.email AS propietario_email
         FROM kv.mascotas m JOIN kv.propietarios p ON p.id = m.propietario_id
         LEFT JOIN kv.pacientes_clinica pc ON pc.mascota_id = m.id AND pc.clinica_id = kv.ctx_clinica()
         WHERE m.id = $1`, [id])).rows[0];
      if (!m) falla(404, 'no_encontrado', 'Paciente no encontrado en su clínica');
      const actos = kvVeClinico(req.ctx) ? (await c.query(
        `SELECT a.id, a.tipo, a.motivo, a.contenido, a.indicaciones_propietario, a.firmado_en, a.creado_en,
                a.clinica_id = kv.ctx_clinica() AS propio,
                coalesce(cl.nombre, 'Otra clínica (compartido por el propietario)') AS clinica, u.nombre AS autor,
                (SELECT coalesce(json_agg(json_build_object('texto', d.texto, 'en', d.creado_en) ORDER BY d.creado_en), '[]')
                   FROM kv.adendas d WHERE d.acto_id = a.id) AS adendas
         FROM kv.actos_clinicos a
         LEFT JOIN kv.clinicas cl ON cl.id = a.clinica_id
         LEFT JOIN kv.usuarios u ON u.id = a.autor_id
         WHERE a.mascota_id = $1 ORDER BY a.creado_en DESC LIMIT 200`, [id])).rows : [];
      const vacunas = (await c.query(
        `SELECT id, vacuna, lote, aplicada_en, proxima_en, clinica_id = kv.ctx_clinica() AS propia
         FROM kv.vacunaciones WHERE mascota_id = $1 ORDER BY aplicada_en DESC`, [id])).rows;
      const citas = (await c.query(
        `SELECT id, inicio, motivo, estado, origen FROM kv.citas
         WHERE mascota_id = $1 AND clinica_id = kv.ctx_clinica() AND inicio >= now() - interval '1 day' ORDER BY inicio`, [id])).rows;
      const servicios = (await c.query(
        `SELECT o.id, o.tipo, o.estado, o.inicio, o.fin, o.creado_en, o.total_centavos, o.validado_en,
                CASE WHEN $2 THEN o.resultados END AS resultados,
                (SELECT string_agg(i.nombre, ', ') FROM kv.orden_items i WHERE i.orden_id = o.id) AS detalle
         FROM kv.ordenes o WHERE o.mascota_id = $1 AND o.clinica_id = kv.ctx_clinica() AND o.estado NOT IN ('pendiente_pago', 'cancelada')
         ORDER BY o.creado_en DESC LIMIT 50`, [id, kvVeClinico(req.ctx)])).rows;
      await auditar(c, req, 'leer', 'historia', id);
      return { mascota: m, actos, vacunas, citas, servicios };
    }));

  // ---------------------------------------------------------------- actos clínicos
  app.post('/api/pacientes/:mascotaId/actos', {
    preHandler: app.requiere(...CLINICO),
    schema: { params: uuidParam('mascotaId'), body: { type: 'object', required: ['tipo', 'motivo'], properties: {
      tipo: { enum: ['consulta', 'vacunacion', 'cirugia', 'laboratorio', 'control', 'hospitalizacion'] },
      motivo: { type: 'string', minLength: 2, maxLength: 300 }, contenido: { type: 'object' },
      indicaciones_propietario: { type: 'string', maxLength: 2000 }, visible_propietario: { type: 'boolean' } } } }
  }, async (req, reply) => {
    const r = await conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `INSERT INTO kv.actos_clinicos (mascota_id, tipo, motivo, contenido, indicaciones_propietario, visible_propietario)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, creado_en`,
        [req.params.mascotaId, req.body.tipo, req.body.motivo, req.body.contenido ?? {}, req.body.indicaciones_propietario ?? null, req.body.visible_propietario ?? true]);
      await auditar(c, req, 'crear', 'acto', rows[0].id, { tipo: req.body.tipo });
      return rows[0];
    });
    return reply.code(201).send(r);
  });

  app.patch('/api/actos/:actoId', {
    preHandler: app.requiere(...CLINICO),
    schema: { params: uuidParam('actoId'), body: { type: 'object', properties: {
      motivo: { type: 'string', minLength: 2, maxLength: 300 }, contenido: { type: 'object' },
      indicaciones_propietario: { type: 'string', maxLength: 2000 } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const { rowCount } = await c.query(
      `UPDATE kv.actos_clinicos SET motivo = coalesce($2, motivo), contenido = coalesce($3, contenido),
              indicaciones_propietario = coalesce($4, indicaciones_propietario) WHERE id = $1`,
      [req.params.actoId, req.body.motivo ?? null, req.body.contenido ?? null, req.body.indicaciones_propietario ?? null]);
    if (!rowCount) falla(404, 'no_encontrado', 'Acto no encontrado');
    await auditar(c, req, 'editar_borrador', 'acto', req.params.actoId);
    return { ok: true };
  }));

  app.post('/api/actos/:actoId/firmar', { preHandler: app.requiere('veterinario'), schema: { params: uuidParam('actoId') } }, async (req) =>
    conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `UPDATE kv.actos_clinicos SET firmado_en = now(), firmado_por = kv.ctx_usuario()
         WHERE id = $1 RETURNING firmado_en`, [req.params.actoId]);
      if (!rows.length) falla(404, 'no_encontrado', 'Acto no encontrado');
      await auditar(c, req, 'firmar', 'acto', req.params.actoId);
      return rows[0];
    }));

  app.post('/api/actos/:actoId/adendas', {
    preHandler: app.requiere(...CLINICO),
    schema: { params: uuidParam('actoId'), body: { type: 'object', required: ['texto'], properties: { texto: { type: 'string', minLength: 3, maxLength: 2000 } } } }
  }, async (req, reply) => {
    const r = await conContexto(req.ctx, async (c) => {
      const acto = (await c.query('SELECT firmado_en FROM kv.actos_clinicos WHERE id = $1 AND clinica_id = kv.ctx_clinica()', [req.params.actoId])).rows[0];
      if (!acto) falla(404, 'no_encontrado', 'Acto no encontrado');
      if (!acto.firmado_en) falla(409, 'no_firmado', 'Un borrador se corrige directamente; las adendas son para actos firmados');
      const { rows } = await c.query('INSERT INTO kv.adendas (acto_id, texto) VALUES ($1, $2) RETURNING id, creado_en', [req.params.actoId, req.body.texto]);
      await auditar(c, req, 'adenda', 'acto', req.params.actoId);
      return rows[0];
    });
    return reply.code(201).send(r);
  });

  // ---------------------------------------------------------------- vacunas y recordatorios
  app.post('/api/pacientes/:mascotaId/vacunaciones', {
    preHandler: app.requiere(...CLINICO),
    schema: { params: uuidParam('mascotaId'), body: { type: 'object', required: ['vacuna', 'lote', 'aplicada_en'], properties: {
      vacuna: { type: 'string', minLength: 2, maxLength: 120 }, lote: { type: 'string', minLength: 1, maxLength: 60 },
      aplicada_en: FECHA, proxima_en: FECHA, acto_id: { type: 'string', format: 'uuid' },
      recordar_dias_antes: { type: 'integer', minimum: 0, maximum: 60 } } } }
  }, async (req, reply) => {
    const b = req.body;
    const r = await conContexto(req.ctx, async (c) => {
      const v = (await c.query(
        `INSERT INTO kv.vacunaciones (mascota_id, acto_id, vacuna, lote, aplicada_en, proxima_en)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [req.params.mascotaId, b.acto_id ?? null, b.vacuna, b.lote, b.aplicada_en, b.proxima_en ?? null])).rows[0];
      let recordatorio = null;
      if (b.proxima_en && b.recordar_dias_antes !== undefined) {
        const m = (await c.query('SELECT nombre FROM kv.mascotas WHERE id = $1', [req.params.mascotaId])).rows[0];
        const cl = (await c.query('SELECT nombre FROM kv.clinicas WHERE id = kv.ctx_clinica()')).rows[0];
        recordatorio = (await c.query(
          `INSERT INTO kv.recordatorios (mascota_id, vacunacion_id, tipo, mensaje, programado_para)
           VALUES ($1, $2, 'vacuna', $3, ((($4::date - make_interval(days => $5)) + time '09:00') AT TIME ZONE 'America/La_Paz'))
           RETURNING id, programado_para`,
          [req.params.mascotaId, v.id, `${cl.nombre}: a ${m.nombre} le toca ${b.vacuna} el ${fechaCorta(b.proxima_en)}. Pida su cita desde la app.`,
           b.proxima_en, b.recordar_dias_antes])).rows[0];
      }
      await auditar(c, req, 'crear', 'vacunacion', v.id, { vacuna: b.vacuna, recordatorio: !!recordatorio });
      return { id: v.id, recordatorio };
    });
    return reply.code(201).send(r);
  });

  app.get('/api/recordatorios', { preHandler: app.requiere(...STAFF) }, async (req) => conContexto(req.ctx, async (c) => ({
    recordatorios: (await c.query(
      `SELECT r.id, r.tipo, r.estado, r.programado_para, r.enviado_en, m.nombre AS mascota
       FROM kv.recordatorios r JOIN kv.mascotas m ON m.id = r.mascota_id
       WHERE r.clinica_id = kv.ctx_clinica() ORDER BY r.programado_para DESC LIMIT 200`)).rows
  })));

  // ---------------------------------------------------------------- agenda
  app.get('/api/citas', { preHandler: soloLectura(...AGENDA) }, async (req) => {
    const desde = String(req.query.desde ?? new Date().toISOString().slice(0, 10));
    const hasta = String(req.query.hasta ?? desde);
    return conContexto(req.ctx, async (c) => ({
      citas: (await c.query(
        `SELECT ci.id, ci.inicio, ci.duracion_min, ci.motivo, ci.estado, ci.origen, ci.nota_propietario, ci.profesional_id,
                m.nombre AS mascota, m.id AS mascota_id, m.especie, p.nombre AS propietario
         FROM kv.citas ci JOIN kv.mascotas m ON m.id = ci.mascota_id JOIN kv.propietarios p ON p.id = m.propietario_id
         WHERE ci.clinica_id = kv.ctx_clinica()
           AND ci.inicio >= ($1::date AT TIME ZONE 'America/La_Paz') AND ci.inicio < (($2::date + 1) AT TIME ZONE 'America/La_Paz')
         ORDER BY ci.inicio`, [desde, hasta])).rows
    }));
  });

  app.post('/api/citas', {
    preHandler: app.requiere(...AGENDA),
    schema: { body: { type: 'object', required: ['mascota_id', 'inicio', 'motivo'], properties: {
      mascota_id: { type: 'string', format: 'uuid' }, profesional_id: { type: 'string', format: 'uuid' },
      inicio: { type: 'string', format: 'date-time' }, duracion_min: { type: 'integer', minimum: 5, maximum: 480 },
      motivo: { type: 'string', minLength: 2, maxLength: 200 } } } }
  }, async (req, reply) => {
    const b = req.body;
    const r = await conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `INSERT INTO kv.citas (clinica_id, mascota_id, profesional_id, inicio, duracion_min, motivo, origen, estado)
         VALUES (kv.ctx_clinica(), $1, $2, $3, $4, $5, 'clinica', 'confirmada') RETURNING id`,
        [b.mascota_id, b.profesional_id ?? null, b.inicio, b.duracion_min ?? 30, b.motivo]);
      await auditar(c, req, 'crear', 'cita', rows[0].id);
      return rows[0];
    });
    return reply.code(201).send(r);
  });

  app.patch('/api/citas/:citaId', {
    preHandler: app.requiere(...AGENDA),
    schema: { params: uuidParam('citaId'), body: { type: 'object', required: ['estado'], properties: {
      estado: { enum: ['confirmada', 'en_sala', 'atendida', 'cancelada', 'no_asistio'] }, inicio: { type: 'string', format: 'date-time' } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const { rowCount } = await c.query('UPDATE kv.citas SET estado = $2, inicio = coalesce($3, inicio) WHERE id = $1 AND clinica_id = kv.ctx_clinica()',
      [req.params.citaId, req.body.estado, req.body.inicio ?? null]);
    if (!rowCount) falla(404, 'no_encontrado', 'Cita no encontrada');
    await auditar(c, req, 'estado_' + req.body.estado, 'cita', req.params.citaId);
    return { ok: true };
  }));

  // ---------------------------------------------------------------- cobros
  app.post('/api/pagos', {
    preHandler: app.requiere(...CAJA),
    schema: { body: { type: 'object', required: ['concepto', 'monto_centavos', 'medio'], properties: {
      concepto: { type: 'string', minLength: 2, maxLength: 200 }, monto_centavos: { type: 'integer', minimum: 1, maximum: 100000000 },
      medio: { enum: ['qr', 'efectivo', 'tarjeta'] }, mascota_id: { type: 'string', format: 'uuid' } } } }
  }, async (req, reply) => {
    const b = req.body;
    const r = await conContexto(req.ctx, async (c) => {
      const estado = b.medio === 'qr' ? 'pendiente' : 'confirmado';
      const { rows } = await c.query(
        `INSERT INTO kv.pagos (mascota_id, concepto, monto_centavos, medio, estado, confirmado_en)
         VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 = 'confirmado' THEN now() END) RETURNING id, estado, vence_en`,
        [b.mascota_id ?? null, b.concepto, b.monto_centavos, b.medio, estado]);
      await auditar(c, req, 'crear', 'pago', rows[0].id, { medio: b.medio, monto_centavos: b.monto_centavos });
      return rows[0];
    });
    // Para QR, la API del banco o agregador genera la imagen con este id como referencia de cobro.
    return reply.code(201).send({ ...r, referenciaCobro: r.estado === 'pendiente' ? r.id : undefined });
  });

  app.get('/api/pagos', { preHandler: app.requiere(...CAJA) }, async (req) => {
    const fecha = String(req.query.fecha ?? new Date().toISOString().slice(0, 10));
    return conContexto(req.ctx, async (c) => {
      const pagos = (await c.query(
        `SELECT id, concepto, monto_centavos, medio, origen, orden_id, estado, beneficiario, referencia_proveedor, confirmado_en, factura_numero, creado_en
         FROM kv.pagos WHERE clinica_id = kv.ctx_clinica()
           AND creado_en >= ($1::date AT TIME ZONE 'America/La_Paz') AND creado_en < (($1::date + 1) AT TIME ZONE 'America/La_Paz')
         ORDER BY creado_en DESC`, [fecha])).rows;
      const total = (est) => pagos.filter((p) => est.includes(p.estado)).reduce((s, p) => s + p.monto_centavos, 0);
      return { pagos, totales: { cobrado_centavos: total(['confirmado', 'conciliado']), pendiente_centavos: total(['pendiente']) } };
    });
  });

  app.post('/api/pagos/:pagoId/conciliar', { preHandler: app.requiere('admin_clinica', 'finanzas'), schema: { params: uuidParam('pagoId') } }, async (req) =>
    conContexto(req.ctx, async (c) => {
      const { rowCount } = await c.query(`UPDATE kv.pagos SET estado = 'conciliado' WHERE id = $1 AND clinica_id = kv.ctx_clinica()`, [req.params.pagoId]);
      if (!rowCount) falla(404, 'no_encontrado', 'Pago no encontrado');
      await auditar(c, req, 'conciliar', 'pago', req.params.pagoId);
      return { ok: true };
    }));

  // ---------------------------------------------------------------- archivos clínicos
  app.post('/api/pacientes/:mascotaId/archivos', { preHandler: app.requiere(...CLINICO), schema: { params: uuidParam('mascotaId') } }, async (req, reply) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) falla(415, 'tipo_no_permitido', 'Envíe una imagen JPEG/PNG/WebP o un PDF');
    const nombre = String(req.headers['x-nombre-archivo'] ?? 'archivo').replace(/[^\w.\- ]/g, '').slice(0, 120) || 'archivo';
    const actoId = req.headers['x-acto-id'];
    if (actoId && !esUuid(actoId)) falla(400, 'datos_invalidos', 'x-acto-id inválido');
    const tipo = req.headers['content-type'].split(';')[0];
    const r = await conContexto(req.ctx, async (c) => {
      const clave = claveObjeto(req.ctx.clinicaId, req.params.mascotaId, nombre);
      const { rows } = await c.query(
        `INSERT INTO kv.archivos (mascota_id, acto_id, nombre, tipo_mime, clave_objeto) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [req.params.mascotaId, actoId ?? null, nombre, tipo, clave]);
      // se guarda dentro de la transacción: si el almacenamiento falla, no queda un registro huérfano
      await guardarArchivo(clave, req.body, tipo);
      await c.query('UPDATE kv.archivos SET subido_en = now() WHERE id = $1', [rows[0].id]);
      await auditar(c, req, 'subir', 'archivo', rows[0].id, { bytes: req.body.length, tipo });
      return { id: rows[0].id };
    });
    return reply.code(201).send(r);
  });

  app.get('/api/archivos/:archivoId', { preHandler: app.requiere(...CLINICO, 'propietario', 'ocoro_soporte'), schema: { params: uuidParam('archivoId') } }, async (req, reply) => {
    const a = await conContexto(req.ctx, async (c) => {
      const f = (await c.query('SELECT nombre, tipo_mime, clave_objeto FROM kv.archivos WHERE id = $1 AND subido_en IS NOT NULL', [req.params.archivoId])).rows[0];
      if (!f) falla(404, 'no_encontrado', 'Archivo no encontrado');
      await auditar(c, req, 'descargar', 'archivo', req.params.archivoId);
      return f;
    });
    const contenido = await leerArchivo(a.clave_objeto);
    return reply.header('content-type', a.tipo_mime)
      .header('content-disposition', `inline; filename="${a.nombre.replace(/"/g, '')}"`).send(contenido);
  });

  // ---------------------------------------------------------------- administración de la clínica
  app.post('/api/usuarios', {
    preHandler: app.requiere('admin_clinica'),
    schema: { body: { type: 'object', required: ['email', 'nombre', 'rol'], properties: {
      email: { type: 'string', format: 'email', maxLength: 200 }, nombre: { type: 'string', minLength: 2, maxLength: 120 },
      rol: { enum: ['admin_clinica', 'veterinario', 'recepcion', 'finanzas'] }, matricula: { type: 'string', maxLength: 40 } } } }
  }, async (req, reply) => {
    const temporal = crypto.randomBytes(9).toString('base64url') + '7a';
    const r = await conContexto(req.ctx, async (c) => {
      const { rows } = await c.query(
        `INSERT INTO kv.usuarios (clinica_id, email, nombre, rol, matricula, clave_hash) VALUES (kv.ctx_clinica(), $1, $2, $3, $4, $5) RETURNING id`,
        [req.body.email.toLowerCase(), req.body.nombre, req.body.rol, req.body.matricula ?? null, await hashClave(temporal)]);
      await auditar(c, req, 'crear', 'usuario', rows[0].id, { rol: req.body.rol });
      return rows[0];
    });
    // La contraseña temporal se muestra una sola vez; el usuario debe cambiarla al ingresar.
    return reply.code(201).send({ ...r, claveTemporal: temporal });
  });

  app.get('/api/usuarios', { preHandler: app.requiere('admin_clinica') }, async (req) => conContexto(req.ctx, async (c) => ({
    usuarios: (await c.query(
      `SELECT id, email, nombre, rol, matricula, activo, debe_cambiar_clave, creado_en FROM kv.usuarios
       WHERE clinica_id = kv.ctx_clinica() ORDER BY nombre`)).rows
  })));

  app.get('/api/auditoria', { preHandler: app.requiere('admin_clinica') }, async (req) => conContexto(req.ctx, async (c) => ({
    eventos: (await c.query(
      `SELECT en, usuario_id, rol, modo, accion, entidad, entidad_id, detalle FROM kv.auditoria
       WHERE clinica_id = kv.ctx_clinica() ORDER BY id DESC LIMIT 500`)).rows
  })));

  app.get('/api/accesos-soporte', { preHandler: app.requiere('admin_clinica') }, async (req) => conContexto(req.ctx, async (c) => ({
    accesos: (await c.query(
      `SELECT id, ticket, motivo, aprobado_en, expira_en, creado_en FROM kv.accesos_soporte
       WHERE clinica_id = kv.ctx_clinica() ORDER BY creado_en DESC LIMIT 50`)).rows
  })));

  app.post('/api/accesos-soporte/:accesoId/aprobar', {
    preHandler: app.requiere('admin_clinica'),
    schema: { params: uuidParam('accesoId'), body: { type: 'object', properties: { horas: { type: 'integer', minimum: 1, maximum: 8 } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const { rows } = await c.query(
      `UPDATE kv.accesos_soporte SET aprobado_por = kv.ctx_usuario(), aprobado_en = now(), expira_en = now() + make_interval(hours => $2)
       WHERE id = $1 AND clinica_id = kv.ctx_clinica() AND aprobado_por IS NULL RETURNING expira_en`, [req.params.accesoId, req.body?.horas ?? 2]);
    if (!rows.length) falla(404, 'no_encontrado', 'Solicitud no encontrada o ya resuelta');
    await auditar(c, req, 'aprobar', 'acceso_soporte', req.params.accesoId);
    return rows[0];
  }));

  // Exportación completa de los datos de la clínica (derecho contractual; nunca se bloquea por mora).
  app.get('/api/clinica/exportar', { preHandler: app.requiere('admin_clinica') }, async (req, reply) => {
    const datos = await conContexto(req.ctx, async (c) => {
      const q = async (sql) => (await c.query(sql)).rows;
      const r = {
        exportado_en: new Date().toISOString(),
        clinica: (await q('SELECT * FROM kv.clinicas WHERE id = kv.ctx_clinica()'))[0],
        pacientes: await q(`SELECT pc.historia_numero, m.*, row_to_json(p) AS propietario FROM kv.pacientes_clinica pc
                            JOIN kv.mascotas m ON m.id = pc.mascota_id JOIN kv.propietarios p ON p.id = m.propietario_id
                            WHERE pc.clinica_id = kv.ctx_clinica()`),
        actos: await q('SELECT * FROM kv.actos_clinicos WHERE clinica_id = kv.ctx_clinica()'),
        adendas: await q('SELECT * FROM kv.adendas WHERE clinica_id = kv.ctx_clinica()'),
        vacunaciones: await q('SELECT * FROM kv.vacunaciones WHERE clinica_id = kv.ctx_clinica()'),
        citas: await q('SELECT * FROM kv.citas WHERE clinica_id = kv.ctx_clinica()'),
        pagos: await q('SELECT * FROM kv.pagos WHERE clinica_id = kv.ctx_clinica()'),
        archivos: await q('SELECT id, mascota_id, acto_id, nombre, tipo_mime, creado_en FROM kv.archivos WHERE clinica_id = kv.ctx_clinica()')
      };
      await auditar(c, req, 'exportar', 'clinica', req.ctx.clinicaId, { pacientes: r.pacientes.length });
      return r;
    });
    return reply.header('content-disposition', `attachment; filename="kuravet-exportacion-${datos.exportado_en.slice(0, 10)}.json"`).send(datos);
  });
}

function kvVeClinico(ctx) {
  return ['admin_clinica', 'veterinario'].includes(ctx.rol) || (ctx.rol === 'ocoro_soporte' && ctx.modo === 'soporte');
}

function fechaCorta(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}
