// Cuidado integral de PetVida (migración 004): urgencias (emergencia y ambulancia), tratamiento ambulatorio,
// traspaso de pacientes entre clínicas, seguros externos con cobertura por departamento y consejos para las familias.
// Las reglas viven en la base (funciones kv.* y políticas RLS); aquí se validan formatos, se exponen y se avisa.
import { conContexto } from '../db.js';
import { falla } from '../app.js';
import { notificar } from '../servicios.js';

const STAFF = ['admin_clinica', 'veterinario', 'recepcion', 'finanzas'];
const DEPARTAMENTOS = ['La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosí', 'Chuquisaca', 'Tarija', 'Beni', 'Pando'];
const uuid = { type: 'string', format: 'uuid' };
const uuidParam = (n) => ({ type: 'object', required: [n], properties: { [n]: uuid } });
const sinDemo = (t) => String(t ?? '').replace(' (demostración)', '');
const avisar = (req, telefono, tipo, mensaje) => notificar({ telefono, tipo, mensaje }).catch((e) => req.log.error(e));

const SQL_TRAT = `
  SELECT t.id, t.clinica_id, t.mascota_id, t.diagnostico, t.indicaciones, t.estado, t.inicio, t.fin, t.creado_en, t.cerrado_en,
         m.nombre AS mascota, m.especie, cl.nombre AS clinica, u.nombre AS veterinario, t.clinica_id = kv.ctx_clinica() AS propio,
         (SELECT coalesce(json_agg(json_build_object('id', d.id, 'medicamento', d.medicamento, 'dosis', d.dosis, 'via', d.via, 'lugar', d.lugar,
                   'programada_para', d.programada_para, 'estado', d.estado, 'registrado_en', d.registrado_en, 'registrado_por', d.registrado_por,
                   'nota', d.nota) ORDER BY d.programada_para), '[]') FROM kv.tratamiento_dosis d WHERE d.tratamiento_id = t.id) AS dosis
  FROM kv.tratamientos t JOIN kv.mascotas m ON m.id = t.mascota_id LEFT JOIN kv.clinicas cl ON cl.id = t.clinica_id
  LEFT JOIN kv.usuarios u ON u.id = t.veterinario_id`;

export default async function rutasCuidado(app) {
  const staff = app.requiere(...STAFF, 'ocoro_soporte');
  const propietario = app.requiere('propietario');

  // ---------------------------------------------------------------- ficha pública de la clínica y directorio
  app.get('/api/clinica/perfil', { preHandler: staff }, async (req) => conContexto(req.ctx, async (c) => ({
    perfil: (await c.query(`SELECT nombre, departamento, ciudad, telefono, emergencias_24h, en_directorio FROM kv.clinicas WHERE id = kv.ctx_clinica()`)).rows[0] ?? null
  })));

  app.patch('/api/clinica/perfil', {
    preHandler: app.requiere('admin_clinica'),
    schema: { body: { type: 'object', required: ['departamento'], properties: {
      departamento: { enum: DEPARTAMENTOS }, ciudad: { type: 'string', maxLength: 80 }, telefono: { type: 'string', maxLength: 30 },
      emergencias_24h: { type: 'boolean' }, en_directorio: { type: 'boolean' } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const b = req.body;
    await c.query('SELECT kv.clinica_actualizar_perfil($1, $2, $3, $4, $5)', [b.departamento, b.ciudad ?? null, b.telefono ?? null, b.emergencias_24h ?? null, b.en_directorio ?? null]);
    return { ok: true };
  }));

  const directorio = async (req) => conContexto(req.ctx, async (c) => ({ clinicas: (await c.query('SELECT * FROM kv.directorio_clinicas()')).rows }));
  app.get('/api/directorio', { preHandler: app.requiere(...STAFF) }, directorio);
  app.get('/api/app/directorio', { preHandler: propietario }, directorio);

  // ---------------------------------------------------------------- urgencias (propietario)
  app.post('/api/app/urgencias', {
    preHandler: propietario,
    schema: { body: { type: 'object', required: ['clinica_id', 'tipo', 'mascota_id', 'sintomas'], properties: {
      clinica_id: uuid, mascota_id: uuid, tipo: { enum: ['emergencia', 'ambulancia'] },
      sintomas: { type: 'string', maxLength: 500 }, direccion: { type: 'string', maxLength: 300 } } } }
  }, async (req, reply) => {
    const b = req.body;
    const r = await conContexto(req.ctx, async (c) => {
      const x = (await c.query('SELECT * FROM kv.app_solicitar_urgencia($1, $2, $3, $4, $5)', [b.clinica_id, b.tipo, b.mascota_id, b.sintomas, b.direccion ?? null])).rows[0];
      const d = (await c.query(`SELECT p.telefono, m.nombre AS mascota, cl.nombre AS clinica, cl.telefono AS tel_clinica
        FROM kv.propietarios p JOIN kv.mascotas m ON m.propietario_id = p.id, kv.clinicas cl WHERE m.id = $1 AND cl.id = $2`, [b.mascota_id, b.clinica_id])).rows[0];
      return { ...x, ...d };
    });
    if (r.telefono) await avisar(req, r.telefono, 'urgencia', `PetVida: avisamos a ${sinDemo(r.clinica)} de la urgencia de ${r.mascota}.${r.tel_clinica ? ` Si empeora, llame al ${r.tel_clinica}.` : ''}`);
    return reply.code(201).send({ ordenId: r.orden_id, nuevoPaciente: r.nuevo_paciente, telefonoClinica: r.tel_clinica ?? null });
  });

  // ---------------------------------------------------------------- tratamiento ambulatorio
  app.get('/api/tratamientos', { preHandler: staff }, async (req) => {
    const mascota = /^[0-9a-f-]{36}$/.test(req.query.mascota_id ?? '') ? req.query.mascota_id : null;
    return conContexto(req.ctx, async (c) => ({
      tratamientos: (await c.query(`${SQL_TRAT}
        WHERE ($1::uuid IS NULL AND t.clinica_id = kv.ctx_clinica()) OR t.mascota_id = $1
        ORDER BY (t.estado = 'activo') DESC, t.creado_en DESC LIMIT 200`, [mascota])).rows
    }));
  });

  const med = { type: 'object', required: ['medicamento', 'dosis', 'cada_horas', 'dias', 'lugar', 'desde'], properties: {
    medicamento: { type: 'string', minLength: 2, maxLength: 120 }, dosis: { type: 'string', minLength: 1, maxLength: 80 }, via: { type: 'string', maxLength: 40 },
    cada_horas: { type: 'integer', minimum: 4, maximum: 168 }, dias: { type: 'integer', minimum: 1, maximum: 90 },
    lugar: { enum: ['clinica', 'domicilio', 'casa'] }, desde: { type: 'string', format: 'date-time' } } };
  app.post('/api/tratamientos', {
    preHandler: app.requiere('veterinario'),
    schema: { body: { type: 'object', required: ['mascota_id', 'diagnostico', 'medicamentos'], properties: {
      mascota_id: uuid, diagnostico: { type: 'string', minLength: 2, maxLength: 300 }, indicaciones: { type: 'string', maxLength: 2000 },
      medicamentos: { type: 'array', minItems: 1, maxItems: 8, items: med } } } }
  }, async (req, reply) => {
    const b = req.body;
    const r = await conContexto(req.ctx, async (c) => {
      const id = (await c.query('SELECT kv.tratamiento_crear($1, $2, $3, $4) AS id', [b.mascota_id, b.diagnostico, b.indicaciones ?? null, JSON.stringify(b.medicamentos)])).rows[0].id;
      const n = (await c.query('SELECT count(*)::int AS n FROM kv.tratamiento_dosis WHERE tratamiento_id = $1', [id])).rows[0].n;
      const d = (await c.query('SELECT p.telefono, m.nombre FROM kv.mascotas m JOIN kv.propietarios p ON p.id = m.propietario_id WHERE m.id = $1', [b.mascota_id])).rows[0];
      return { id, dosis: n, ...d };
    });
    if (r.telefono) await avisar(req, r.telefono, 'servicio', `PetVida: la clínica indicó un tratamiento para ${r.nombre} (${r.dosis} dosis). Véalo en la app; le recordaremos las de casa.`);
    return reply.code(201).send({ id: r.id, dosis: r.dosis });
  });

  app.post('/api/tratamientos/:tratamientoId/cerrar', {
    preHandler: app.requiere('veterinario', 'admin_clinica'),
    schema: { params: uuidParam('tratamientoId'), body: { type: 'object', required: ['estado'], properties: { estado: { enum: ['finalizado', 'suspendido'] } } } }
  }, async (req) => conContexto(req.ctx, async (c) => { await c.query('SELECT kv.tratamiento_cerrar($1, $2)', [req.params.tratamientoId, req.body.estado]); return { ok: true }; }));

  const cuerpoDosis = { type: 'object', required: ['estado'], properties: { estado: { enum: ['aplicada', 'omitida'] }, nota: { type: 'string', maxLength: 300 } } };
  app.post('/api/dosis/:dosisId', { preHandler: app.requiere('veterinario', 'admin_clinica'), schema: { params: uuidParam('dosisId'), body: cuerpoDosis } },
    async (req) => conContexto(req.ctx, async (c) => { await c.query('SELECT kv.dosis_registrar($1, $2, $3)', [req.params.dosisId, req.body.estado, req.body.nota ?? null]); return { ok: true }; }));

  app.get('/api/app/tratamientos', { preHandler: propietario }, async (req) => conContexto(req.ctx, async (c) => ({
    tratamientos: (await c.query(`${SQL_TRAT} WHERE t.mascota_id IN (SELECT kv.ids_mis_mascotas()) ORDER BY (t.estado = 'activo') DESC, t.creado_en DESC LIMIT 50`)).rows
  })));
  app.post('/api/app/dosis/:dosisId', { preHandler: propietario, schema: { params: uuidParam('dosisId'), body: cuerpoDosis } },
    async (req) => conContexto(req.ctx, async (c) => { await c.query('SELECT kv.dosis_registrar($1, $2, $3)', [req.params.dosisId, req.body.estado, req.body.nota ?? null]); return { ok: true }; }));

  // ---------------------------------------------------------------- traspasos
  app.get('/api/traspasos', { preHandler: app.requiere(...STAFF) }, async (req) => conContexto(req.ctx, async (c) => ({
    traspasos: (await c.query('SELECT * FROM kv.traspasos_clinica()')).rows
  })));
  app.post('/api/traspasos/:traspasoId/resolver', {
    preHandler: app.requiere('admin_clinica', 'veterinario', 'recepcion'),
    schema: { params: uuidParam('traspasoId'), body: { type: 'object', required: ['aceptar'], properties: { aceptar: { type: 'boolean' }, nota: { type: 'string', maxLength: 500 } } } }
  }, async (req) => {
    const r = await conContexto(req.ctx, async (c) => (await c.query('SELECT * FROM kv.traspaso_resolver($1, $2, $3)', [req.params.traspasoId, req.body.aceptar, req.body.nota ?? null])).rows[0]);
    if (r?.telefono) await avisar(req, r.telefono, 'traspaso', req.body.aceptar
      ? `PetVida: ${sinDemo(r.clinica)} aceptó a ${r.mascota} como paciente y ya tiene su historial.`
      : `PetVida: ${sinDemo(r.clinica)} no pudo aceptar a ${r.mascota} como paciente.${req.body.nota ? ' ' + req.body.nota : ''}`);
    return { ok: true, mascotaId: r?.mascota_id };
  });

  app.get('/api/app/traspasos', { preHandler: propietario }, async (req) => conContexto(req.ctx, async (c) => ({ traspasos: (await c.query('SELECT * FROM kv.traspasos_mios()')).rows })));
  app.post('/api/app/traspasos', {
    preHandler: propietario,
    schema: { body: { type: 'object', required: ['mascota_id', 'destino_id', 'modo'], properties: {
      mascota_id: uuid, destino_id: uuid, origen_id: uuid, modo: { enum: ['trasladar', 'agregar'] }, motivo: { type: 'string', maxLength: 500 } } } }
  }, async (req, reply) => {
    const b = req.body;
    const id = await conContexto(req.ctx, async (c) => (await c.query('SELECT kv.app_solicitar_traspaso($1, $2, $3, $4, $5) AS id',
      [b.mascota_id, b.destino_id, b.origen_id ?? null, b.modo, b.motivo ?? null])).rows[0].id);
    return reply.code(201).send({ id, mensaje: 'La clínica revisará la solicitud' });
  });
  app.post('/api/app/traspasos/:traspasoId/cancelar', { preHandler: propietario, schema: { params: uuidParam('traspasoId') } },
    async (req) => conContexto(req.ctx, async (c) => { await c.query('SELECT kv.app_cancelar_traspaso($1)', [req.params.traspasoId]); return { ok: true }; }));

  // ---------------------------------------------------------------- seguros externos y reclamos
  const SQL_RECLAMOS = `SELECT r.id, r.poliza_id, r.clinica_id, r.mascota_id, r.descripcion, r.monto_centavos, r.estado, r.autorizacion, r.nota, r.creado_en, r.actualizado_en,
         m.nombre AS mascota, po.aseguradora, po.numero, cl.nombre AS clinica
    FROM kv.reclamos r JOIN kv.polizas po ON po.id = r.poliza_id JOIN kv.mascotas m ON m.id = r.mascota_id LEFT JOIN kv.clinicas cl ON cl.id = r.clinica_id`;
  app.get('/api/polizas', { preHandler: staff }, async (req) => {
    const mascota = /^[0-9a-f-]{36}$/.test(req.query.mascota_id ?? '') ? req.query.mascota_id : null;
    return conContexto(req.ctx, async (c) => {
      const polizas = (await c.query(`SELECT po.*, m.nombre AS mascota, m.especie, p.nombre AS propietario FROM kv.polizas po
        JOIN kv.mascotas m ON m.id = po.mascota_id JOIN kv.propietarios p ON p.id = po.propietario_id
        WHERE ($1::uuid IS NULL OR po.mascota_id = $1) ORDER BY po.activa DESC, po.vigente_hasta DESC LIMIT 200`, [mascota])).rows;
      for (const po of polizas) po.cobertura = (await c.query('SELECT kv.poliza_cobertura($1) AS c', [po.id])).rows[0].c;
      const reclamos = (await c.query(`${SQL_RECLAMOS} WHERE r.clinica_id = kv.ctx_clinica() AND ($1::uuid IS NULL OR r.mascota_id = $1) ORDER BY r.creado_en DESC LIMIT 200`, [mascota])).rows;
      return { polizas, reclamos };
    });
  });
  app.post('/api/reclamos', {
    preHandler: app.requiere(...STAFF),
    schema: { body: { type: 'object', required: ['poliza_id', 'descripcion', 'monto_centavos'], properties: {
      poliza_id: uuid, orden_id: uuid, descripcion: { type: 'string', minLength: 3, maxLength: 500 }, monto_centavos: { type: 'integer', minimum: 1, maximum: 100000000 } } } }
  }, async (req, reply) => {
    const b = req.body;
    const id = await conContexto(req.ctx, async (c) => (await c.query('SELECT kv.reclamo_crear($1, $2, $3, $4) AS id', [b.poliza_id, b.descripcion, b.monto_centavos, b.orden_id ?? null])).rows[0].id);
    return reply.code(201).send({ id });
  });
  app.post('/api/reclamos/:reclamoId/estado', {
    preHandler: app.requiere('admin_clinica', 'recepcion', 'finanzas'),
    schema: { params: uuidParam('reclamoId'), body: { type: 'object', required: ['estado'], properties: {
      estado: { enum: ['autorizado', 'rechazado', 'pagado'] }, autorizacion: { type: 'string', maxLength: 60 }, nota: { type: 'string', maxLength: 300 } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    await c.query('SELECT kv.reclamo_estado($1, $2, $3, $4)', [req.params.reclamoId, req.body.estado, req.body.autorizacion ?? null, req.body.nota ?? null]);
    return { ok: true };
  }));

  app.get('/api/app/polizas', { preHandler: propietario }, async (req) => conContexto(req.ctx, async (c) => ({
    polizas: (await c.query(`SELECT po.*, m.nombre AS mascota FROM kv.polizas po JOIN kv.mascotas m ON m.id = po.mascota_id
      WHERE po.propietario_id = kv.ctx_propietario() ORDER BY po.activa DESC, po.vigente_hasta DESC`)).rows,
    reclamos: (await c.query(`${SQL_RECLAMOS} ORDER BY r.creado_en DESC LIMIT 100`)).rows
  })));
  app.post('/api/app/polizas', {
    preHandler: propietario,
    schema: { body: { type: 'object', required: ['mascota_id', 'aseguradora', 'numero', 'tipo', 'tope_centavos', 'vigente_desde', 'vigente_hasta'], properties: {
      mascota_id: uuid, aseguradora: { type: 'string', minLength: 2, maxLength: 120 }, numero: { type: 'string', minLength: 2, maxLength: 60 },
      tipo: { enum: ['viaje', 'salud', 'accidentes'] }, coberturas: { type: 'array', maxItems: 12, items: { type: 'string', maxLength: 120 } },
      tope_centavos: { type: 'integer', minimum: 1, maximum: 10000000000 }, deducible_centavos: { type: 'integer', minimum: 0, maximum: 10000000000 },
      vigente_desde: { type: 'string', format: 'date' }, vigente_hasta: { type: 'string', format: 'date' },
      departamentos: { type: 'array', maxItems: 9, uniqueItems: true, items: { enum: DEPARTAMENTOS } }, telefono_asistencia: { type: 'string', maxLength: 30 } } } }
  }, async (req, reply) => {
    const b = req.body;
    if (b.vigente_hasta < b.vigente_desde) falla(400, 'datos_invalidos', 'La vigencia termina antes de empezar');
    const id = await conContexto(req.ctx, async (c) => (await c.query(
      `INSERT INTO kv.polizas (mascota_id, aseguradora, numero, tipo, coberturas, tope_centavos, deducible_centavos, vigente_desde, vigente_hasta, departamentos, telefono_asistencia)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [b.mascota_id, b.aseguradora.trim(), b.numero.trim(), b.tipo, b.coberturas ?? [], b.tope_centavos, b.deducible_centavos ?? 0, b.vigente_desde, b.vigente_hasta,
        b.departamentos ?? [], b.telefono_asistencia ?? null])).rows[0].id);
    return reply.code(201).send({ id });
  });
  app.post('/api/app/polizas/:polizaId/baja', { preHandler: propietario, schema: { params: uuidParam('polizaId') } }, async (req) => conContexto(req.ctx, async (c) => {
    const { rowCount } = await c.query('UPDATE kv.polizas SET activa = false WHERE id = $1 AND activa', [req.params.polizaId]);
    if (!rowCount) falla(404, 'no_encontrado', 'Póliza no encontrada');
    return { ok: true };
  }));

  // ---------------------------------------------------------------- consejos
  app.get('/api/consejos', { preHandler: staff }, async (req) => conContexto(req.ctx, async (c) => ({
    consejos: (await c.query(`SELECT k.id, k.clinica_id IS NULL AS petvida, k.categoria, k.especie, k.etapa, k.titulo, k.texto, k.activo,
        (SELECT count(*)::int FROM kv.consejos_enviados e WHERE e.consejo_id = k.id AND e.clinica_id = kv.ctx_clinica()) AS enviados,
        (SELECT count(*)::int FROM kv.consejos_enviados e WHERE e.consejo_id = k.id AND e.clinica_id = kv.ctx_clinica() AND e.leido_en IS NOT NULL) AS leidos,
        (SELECT count(*)::int FROM kv.consejos_enviados e WHERE e.consejo_id = k.id AND e.clinica_id = kv.ctx_clinica() AND e.util) AS utiles
      FROM kv.consejos k WHERE k.clinica_id IS NULL OR k.clinica_id = kv.ctx_clinica() ORDER BY k.categoria, k.titulo`)).rows,
    enviados: (await c.query(`SELECT e.id, e.enviado_en, e.leido_en, e.util, e.nota, k.titulo, k.categoria, m.nombre AS mascota, p.nombre AS propietario
      FROM kv.consejos_enviados e JOIN kv.consejos k ON k.id = e.consejo_id JOIN kv.mascotas m ON m.id = e.mascota_id JOIN kv.propietarios p ON p.id = e.propietario_id
      WHERE e.clinica_id = kv.ctx_clinica() ORDER BY e.enviado_en DESC LIMIT 60`)).rows
  })));
  app.post('/api/consejos', {
    preHandler: app.requiere('admin_clinica', 'veterinario'),
    schema: { body: { type: 'object', required: ['categoria', 'titulo', 'texto'], properties: {
      categoria: { enum: ['alimentacion', 'cuidado', 'recreacion', 'salud'] }, especie: { enum: ['canino', 'felino', 'ave', 'conejo', 'otro'] },
      etapa: { enum: ['cachorro', 'adulto', 'senior'] }, titulo: { type: 'string', minLength: 3, maxLength: 120 }, texto: { type: 'string', minLength: 10, maxLength: 1200 } } } }
  }, async (req, reply) => {
    const b = req.body;
    const id = await conContexto(req.ctx, async (c) => (await c.query(
      'INSERT INTO kv.consejos (categoria, especie, etapa, titulo, texto) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [b.categoria, b.especie ?? null, b.etapa ?? null, b.titulo.trim(), b.texto.trim()])).rows[0].id);
    return reply.code(201).send({ id });
  });
  app.patch('/api/consejos/:consejoId', {
    preHandler: app.requiere('admin_clinica', 'veterinario'),
    schema: { params: uuidParam('consejoId'), body: { type: 'object', required: ['activo'], properties: { activo: { type: 'boolean' } } } }
  }, async (req) => conContexto(req.ctx, async (c) => {
    const { rowCount } = await c.query('UPDATE kv.consejos SET activo = $2 WHERE id = $1', [req.params.consejoId, req.body.activo]);
    if (!rowCount) falla(404, 'no_encontrado', 'Sólo se editan los consejos propios de la clínica');
    return { ok: true };
  }));
  app.post('/api/consejos/:consejoId/enviar', {
    preHandler: app.requiere('admin_clinica', 'veterinario', 'recepcion'),
    schema: { params: uuidParam('consejoId'), body: { type: 'object', properties: {
      mascotas: { type: 'array', minItems: 1, maxItems: 500, items: uuid }, especie: { enum: ['canino', 'felino', 'ave', 'conejo', 'otro'] },
      nota: { type: 'string', maxLength: 300 } } } }
  }, async (req) => {
    const b = req.body;
    const { destinos, titulo } = await conContexto(req.ctx, async (c) => ({
      destinos: (await c.query('SELECT * FROM kv.consejos_enviar($1, $2, $3, $4)', [req.params.consejoId, b.mascotas ?? null, b.especie ?? null, b.nota ?? null])).rows,
      titulo: (await c.query('SELECT titulo FROM kv.consejos WHERE id = $1', [req.params.consejoId])).rows[0]?.titulo
    }));
    for (const d of destinos.filter((x) => x.sms)) await avisar(req, d.telefono, 'consejo', `PetVida · Consejo para ${d.mascota}: «${titulo}». Léalo en la app.`);
    return { enviados: destinos.length, sms: destinos.filter((x) => x.sms).length };
  });

  app.get('/api/app/consejos', { preHandler: propietario }, async (req) => conContexto(req.ctx, async (c) => {
    const recibidos = (await c.query(`SELECT e.id, e.enviado_en, e.leido_en, e.util, e.nota, e.mascota_id, m.nombre AS mascota, cl.nombre AS clinica,
        k.id AS consejo_id, k.categoria, k.titulo, k.texto
      FROM kv.consejos_enviados e JOIN kv.consejos k ON k.id = e.consejo_id JOIN kv.mascotas m ON m.id = e.mascota_id JOIN kv.clinicas cl ON cl.id = e.clinica_id
      WHERE e.propietario_id = kv.ctx_propietario() ORDER BY e.enviado_en DESC LIMIT 60`)).rows;
    // sugeridos de la biblioteca según especie y etapa de vida de cada mascota (cachorro < 1 año; senior desde 7 años en perros, 10 en gatos)
    const sugeridos = (await c.query(`SELECT k.id AS consejo_id, k.categoria, k.titulo, k.texto, m.id AS mascota_id, m.nombre AS mascota
      FROM kv.mascotas m JOIN LATERAL (
        SELECT k.* FROM kv.consejos k WHERE k.activo AND (k.especie IS NULL OR k.especie = m.especie)
          AND (k.etapa IS NULL OR k.etapa = CASE WHEN m.nacimiento_estimado IS NULL THEN 'adulto'
               WHEN m.nacimiento_estimado > current_date - interval '1 year' THEN 'cachorro'
               WHEN m.nacimiento_estimado < current_date - (CASE WHEN m.especie = 'felino' THEN 10 ELSE 7 END) * interval '1 year' THEN 'senior' ELSE 'adulto' END)
        ORDER BY (k.especie IS NOT NULL) DESC, (k.etapa IS NOT NULL) DESC, k.titulo LIMIT 8) k ON true
      WHERE m.propietario_id = kv.ctx_propietario() ORDER BY m.nombre`)).rows;
    return { recibidos, sugeridos };
  }));
  app.post('/api/app/consejos/:envioId/leido', {
    preHandler: propietario, schema: { params: uuidParam('envioId'), body: { type: 'object', properties: { util: { type: 'boolean' } } } }
  }, async (req) => conContexto(req.ctx, async (c) => { await c.query('SELECT kv.app_consejo_leido($1, $2)', [req.params.envioId, req.body?.util ?? null]); return { ok: true }; }));
}
