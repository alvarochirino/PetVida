// Carga datos de DEMOSTRACIÓN (ficticios) para presentar el sistema.
// Uso: DATABASE_URL_ADMIN=... [DEMO_CLAVE=...] node scripts/demo.js
// Crea:
//   · "Clínica Los Pinos (demostración)" (subdominio demo): 4 usuarios, 4 pacientes, agenda de hoy y mañana,
//     cobros del día, una solicitud de cita hecha desde la app y un borrador de consulta sin firmar.
//   · "Veterinaria San Martín (demostración)" (subdominio demo-sanmartin): atendió a Rocky, que Los Pinos
//     todavía no ve; sirve para mostrar el aislamiento y el canje del código que comparte el propietario.
//   · OCORO: ocoro@demo.kuravet.bo (administración) y soporte@demo.kuravet.bo (soporte).
// Todos los usuarios comparten una contraseña (DEMO_CLAVE o una aleatoria). Se imprime una sola vez.
import crypto from 'node:crypto';
import pg from 'pg';
import { hashClave, claveValida } from '../src/seguridad.js';

const c = new pg.Client({ connectionString: process.env.DATABASE_URL_ADMIN });
await c.connect();
const existe = (await c.query(`SELECT id FROM kv.clinicas WHERE subdominio = 'demo'`)).rows[0];
if (existe) { console.error('Ya existe la clínica demo; no se modifica.'); process.exit(1); }

const clave = process.env.DEMO_CLAVE || crypto.randomBytes(9).toString('base64url') + '4d';
if (!claveValida(clave)) { console.error('DEMO_CLAVE debe tener al menos 12 caracteres con letras y números'); process.exit(2); }
const h = await hashClave(clave);
const q = async (sql, p) => (await c.query(sql, p)).rows;
const uno = async (sql, p) => (await q(sql, p))[0];

await c.query('BEGIN');
const cl = (await uno(`INSERT INTO kv.clinicas (nombre, subdominio, plan, estado, fundadora)
  VALUES ('Clínica Los Pinos (demostración)', 'demo', 'profesional', 'piloto', true) RETURNING id`)).id;
const cl2 = (await uno(`INSERT INTO kv.clinicas (nombre, subdominio, plan, estado, fundadora)
  VALUES ('Veterinaria San Martín (demostración)', 'demo-sanmartin', 'esencial', 'activa', false) RETURNING id`)).id;

const usuarios = [
  [cl, 'admin@demo.kuravet.bo', 'Lucía Paz (administración)', 'admin_clinica', null],
  [cl, 'vet@demo.kuravet.bo', 'Dra. Paola Rivero', 'veterinario', 'MV-DEMO-01'],
  [cl, 'recepcion@demo.kuravet.bo', 'Andrés Vaca (recepción)', 'recepcion', null],
  [cl, 'caja@demo.kuravet.bo', 'Rosa Justiniano (finanzas)', 'finanzas', null],
  [cl2, 'vet@sanmartin.demo.kuravet.bo', 'Dr. Jorge Áñez', 'veterinario', 'MV-DEMO-02'],
  [null, 'ocoro@demo.kuravet.bo', 'Administración OCORO', 'ocoro_admin', null],
  [null, 'soporte@demo.kuravet.bo', 'Mesa de soporte OCORO', 'ocoro_soporte', null]
];
const ids = {};
for (const [clin, email, nombre, rol, mat] of usuarios) {
  ids[email] = (await uno(`INSERT INTO kv.usuarios (clinica_id, email, nombre, rol, matricula, clave_hash, debe_cambiar_clave)
    VALUES ($1, $2, $3, $4, $5, $6, false) RETURNING id`, [clin, email, nombre, rol, mat, h])).id;
}
const vet = ids['vet@demo.kuravet.bo'];

const props = {};
const propietario = async (nombre, tel) => (props[tel] ??= (await uno(
  `INSERT INTO kv.propietarios (id, nombre, telefono) VALUES (gen_random_uuid(), $1, $2)
   ON CONFLICT (telefono) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id`, [nombre, tel])).id);
const nums = { [cl]: 1, [cl2]: 1 };
const mascota = async (clin, prop, tel, nombre, especie, raza, sexo, nac, alergias, chip) => {
  const m = (await uno(`INSERT INTO kv.mascotas (id, propietario_id, nombre, especie, raza, sexo, nacimiento_estimado, alergias, microchip)
    VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`, [await propietario(prop, tel), nombre, especie, raza, sexo, nac, alergias, chip])).id;
  await c.query(`INSERT INTO kv.pacientes_clinica (clinica_id, mascota_id, historia_numero) VALUES ($1, $2, $3)`,
    [clin, m, 'H-' + String(nums[clin]++).padStart(5, '0')]);
  await c.query(`INSERT INTO kv.consentimientos (mascota_id, clinica_id, alcance) VALUES ($1, $2, 'atencion')`, [m, clin]);
  return m;
};
const acto = async (clin, m, autor, tipo, motivo, contenido, indic, diasAtras, firmado = true) => (await uno(
  `INSERT INTO kv.actos_clinicos (clinica_id, mascota_id, autor_id, tipo, motivo, contenido, indicaciones_propietario, creado_en, firmado_en, firmado_por)
   VALUES ($1, $2, $3, $4, $5, $6, $7, now() - make_interval(days => $8), CASE WHEN $9 THEN now() - make_interval(days => $8) END, CASE WHEN $9 THEN $3::uuid END)
   RETURNING id`, [clin, m, autor, tipo, motivo, contenido, indic, diasAtras, firmado])).id;
const vacuna = async (clin, m, a, nombre, lote, diasAtras, proximaEnDias) => c.query(
  `INSERT INTO kv.vacunaciones (clinica_id, mascota_id, acto_id, vacuna, lote, aplicada_en, proxima_en)
   VALUES ($1, $2, $3, $4, $5, current_date - $6::int, current_date + $7::int)`, [clin, m, a, nombre, lote, diasAtras, proximaEnDias]);
// hora local de La Paz (UTC-4) de hoy + días
const hora = (dias, hh, mm = 0) => `(date_trunc('day', now() AT TIME ZONE 'America/La_Paz') + interval '${dias} day' + interval '${hh} hour' + interval '${mm} minute') AT TIME ZONE 'America/La_Paz'`;
const cita = async (clin, m, prof, dias, hh, mm, motivo, estado, origen = 'clinica', nota = null) => c.query(
  `INSERT INTO kv.citas (clinica_id, mascota_id, profesional_id, inicio, motivo, origen, estado, nota_propietario)
   VALUES ($1, $2, $3, ${hora(dias, hh, mm)}, $4, $5, $6, $7)`, [clin, m, prof, motivo, origen, estado, nota]);

// ---- Clínica Los Pinos
const toby = await mascota(cl, 'Carla Méndez', '+59170000021', 'Toby', 'canino', 'Golden retriever', 'macho', '2019-03-10', 'Penicilina', '900108000123456');
const pelusa = await mascota(cl, 'Carla Méndez', '+59170000021', 'Pelusa', 'felino', 'Mestiza', 'hembra', '2021-08-01', null, null);
const mishi = await mascota(cl, 'Diego Rojas', '+59170000055', 'Mishi', 'felino', 'Mestizo', 'macho', '2020-11-15', null, null);
const canela = await mascota(cl, 'María Flores', '+59170000077', 'Canela', 'canino', 'Cocker spaniel', 'hembra', '2018-05-20', null, '900108000654321');

let a = await acto(cl, toby, vet, 'vacunacion', 'Vacunación anual', { examen: 'Normal. Peso 31,4 kg. T 38,6 °C.' }, 'Control anual en 12 meses.', 330);
await vacuna(cl, toby, a, 'Séxtuple', 'SX-2291', 330, 35);
await vacuna(cl, toby, a, 'Antirrábica', 'AR-1180', 330, 35);
await acto(cl, toby, vet, 'consulta', 'Otitis externa derecha',
  { anamnesis: 'Se rasca la oreja derecha hace 5 días.', examen: 'Conducto auditivo eritematoso, secreción ceruminosa.', diagnostico: 'Otitis externa bacteriana', tratamiento: 'Limpieza ótica; gotas óticas con enrofloxacina (sin penicilinas por alergia).' },
  'Gotas en el oído derecho cada 12 h por 7 días. Volver si no mejora.', 60);
a = await acto(cl, pelusa, vet, 'vacunacion', 'Vacunación anual', { examen: 'Normal. Peso 3,9 kg.' }, 'Próxima dosis en 12 meses.', 357);
await vacuna(cl, pelusa, a, 'Triple felina', 'TF-0042', 357, 8);
await c.query(`INSERT INTO kv.recordatorios (clinica_id, mascota_id, vacunacion_id, tipo, mensaje, programado_para)
  SELECT $1, $2, v.id, 'vacuna', 'Clínica Los Pinos: a Pelusa le toca Triple felina. Pida su cita desde la app.', ${hora(1, 9)} FROM kv.vacunaciones v WHERE v.mascota_id = $2 ORDER BY v.creado_en DESC LIMIT 1`, [cl, pelusa]);
a = await acto(cl, mishi, vet, 'vacunacion', 'Vacunación anual', { examen: 'Normal.' }, 'Control en 12 meses.', 380);
await vacuna(cl, mishi, a, 'Triple felina', 'TF-0017', 380, -15);
a = await acto(cl, canela, vet, 'control', 'Control dermatológico', { examen: 'Piel sin lesiones activas.' }, 'Baños con champú medicado cada 7 días.', 20);
await vacuna(cl, canela, a, 'Séxtuple', 'SX-2310', 20, 345);
// borrador sin firmar (la veterinaria lo firma en la demostración)
await acto(cl, canela, vet, 'consulta', 'Cojera leve del miembro posterior izquierdo',
  { anamnesis: 'Cojea desde ayer tras jugar.', examen: 'Dolor leve a la palpación de rodilla izquierda; sin inestabilidad.' }, null, 0, false);

await cita(cl, toby, vet, 0, 9, 0, 'Control de otitis', 'atendida');
await cita(cl, canela, vet, 0, 10, 30, 'Cojera posterior izquierda', 'en_sala');
await cita(cl, pelusa, vet, 0, 15, 0, 'Refuerzo triple felina', 'confirmada');
await cita(cl, mishi, vet, 0, 17, 30, 'Vacuna vencida', 'confirmada');
await cita(cl, toby, null, 2, 11, 0, 'Baño y corte de uñas', 'solicitada', 'app', 'Si se puede por la mañana, mejor.');
await cita(cl, mishi, vet, 1, 9, 30, 'Control general', 'confirmada');

await c.query(`INSERT INTO kv.pagos (clinica_id, mascota_id, concepto, monto_centavos, medio, estado, confirmado_en, creado_en)
  VALUES ($1, $2, 'Consulta de control (Toby)', 15000, 'efectivo', 'confirmado', now() - interval '3 hour', now() - interval '3 hour'),
         ($1, $2, 'Gotas óticas', 8500, 'tarjeta', 'confirmado', now() - interval '3 hour', now() - interval '3 hour')`, [cl, toby]);


// ---- PetVida: más pacientes con historia (para el panel), catálogo y servicios contratados desde la app
const extras = [
  ['Ana Torres', '+59170000101', 'Max', 'canino', 'Golden retriever'], ['Luis Peña', '+59170000102', 'Luna', 'felino', 'Siamés'],
  ['Pedro Rojas', '+59170000103', 'Nala', 'canino', 'Labrador'], ['Javier Pinto', '+59170000104', 'Milo', 'felino', 'Persa'],
  ['Carla Suárez', '+59170000105', 'Simba', 'felino', 'Mestizo'], ['Ana López', '+59170000106', 'Kira', 'canino', 'Husky'],
  ['María Cruz', '+59170000107', 'Rex', 'canino', 'Bulldog francés'], ['Jorge Vaca', '+59170000108', 'Bruno', 'canino', 'Beagle'],
  ['Lucía Arteaga', '+59170000109', 'Lola', 'canino', 'Poodle'], ['Rocío Saavedra', '+59170000110', 'Coco', 'ave', 'Cotorra'],
  ['Hugo Medina', '+59170000111', 'Michi', 'felino', 'Mestiza'], ['Sara Claure', '+59170000112', 'Thor', 'canino', 'Rottweiler']];
const extraIds = [];
for (const [prop, tel, nombre, especie, raza] of extras) extraIds.push(await mascota(cl, prop, tel, nombre, especie, raza, null, null, null, null));
const todos = [toby, pelusa, mishi, canela, ...extraIds];
// actos firmados de los últimos 8 meses (tendencia creciente)
const porMes = [14, 17, 16, 21, 20, 25, 28, 18];
const motivos = [['consulta', 'Consulta general'], ['control', 'Control de peso'], ['consulta', 'Dermatitis'], ['control', 'Control post vacuna'], ['consulta', 'Gastroenteritis leve'], ['cirugia', 'Esterilización']];
let k = 0;
for (let mesAtras = 7; mesAtras >= 0; mesAtras--) {
  for (let i = 0; i < porMes[7 - mesAtras]; i++, k++) {
    const dias = mesAtras * 30 + ((i * 7 + k) % 27) + (mesAtras === 0 ? 0 : 1);
    if (mesAtras === 0 && dias > new Date().getDate() - 1) continue;
    const [tipo, motivo] = motivos[k % motivos.length];
    await acto(cl, extraIds[k % extraIds.length], vet, tipo, motivo, { examen: 'Sin hallazgos de alarma.' }, null, dias);
  }
}

// antigüedad de los pacientes (los 4 originales hace meses; el resto en las últimas semanas)
await c.query(`UPDATE kv.pacientes_clinica SET creado_en = now() - interval '300 days' WHERE clinica_id = $1 AND mascota_id = ANY($2)`, [cl, [toby, pelusa, mishi, canela]]);
for (const [i, id] of extraIds.entries()) await c.query(`UPDATE kv.pacientes_clinica SET creado_en = now() - make_interval(days => $3) WHERE clinica_id = $1 AND mascota_id = $2`, [cl, id, 10 + i * 3]);
const ctx = (o) => c.query(`SELECT set_config('kv.clinica_id', $1, true), set_config('kv.usuario_id', $2, true), set_config('kv.propietario_id', $3, true), set_config('kv.rol', $4, true)`,
  [o.clinica ?? '', o.usuario ?? '', o.propietario ?? '', o.rol ?? '']);
const item = async (clin, tipo, nombre, precio, extra = {}) => (await uno(
  `INSERT INTO kv.catalogo (clinica_id, tipo, nombre, descripcion, categoria, precio_centavos, periodo, stock, detalle) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
  [clin, tipo, nombre, extra.descripcion ?? null, extra.categoria ?? null, precio, extra.periodo ?? (tipo === 'plan' ? 'mensual' : tipo === 'hospedaje' ? 'noche' : 'unico'),
   tipo === 'producto' ? (extra.stock ?? 20) : null, extra.detalle ?? {}])).id;
const K = {
  tele: await item(cl, 'teleconsulta', 'Teleconsulta veterinaria (30 min)', 12000, { descripcion: 'Videollamada con la Dra. Paola Rivero. Incluye indicaciones y receta digital.' }),
  planCan: await item(cl, 'plan', 'Plan Bienestar Canino', 9900, { detalle: { coberturas: ['Consultas ilimitadas', 'Vacunas anuales', 'Desparasitación trimestral', '10 % de descuento en tienda'] } }),
  planFel: await item(cl, 'plan', 'Plan Bienestar Felino', 8900, { detalle: { coberturas: ['Consultas ilimitadas', 'Vacunas anuales', 'Desparasitación trimestral'] } }),
  planPrem: await item(cl, 'plan', 'Seguro Premium', 15900, { detalle: { coberturas: ['Todo el Plan Bienestar', 'Emergencias y ambulancia', 'Cirugías y hospitalización hasta Bs 5.000', 'Exámenes de laboratorio'] } }),
  hemo: await item(cl, 'analisis', 'Hemograma completo', 12000, { detalle: { muestra: 'Sangre (ayuno de 8 h)', entrega: '24 h' } }),
  bioq: await item(cl, 'analisis', 'Perfil bioquímico', 18000, { detalle: { muestra: 'Sangre (ayuno de 8 h)', entrega: '48 h' } }),
  copro: await item(cl, 'analisis', 'Coprológico', 7000, { detalle: { muestra: 'Heces frescas', entrega: '24 h' } }),
  alimento: await item(cl, 'producto', 'Alimento Premium 15 kg', 25000, { categoria: 'Alimentos', stock: 25 }),
  antipulgas: await item(cl, 'producto', 'Antipulgas pipeta', 7000, { categoria: 'Medicamentos', stock: 12 }),
  juguete: await item(cl, 'producto', 'Juguete interactivo', 8000, { categoria: 'Juguetes', stock: 18 }),
  shampoo: await item(cl, 'producto', 'Shampoo medicado', 6500, { categoria: 'Higiene', stock: 10 }),
  snack: await item(cl, 'producto', 'Snack saludable', 3500, { categoria: 'Alimentos', stock: 40 }),
  collar: await item(cl, 'producto', 'Collar con placa QR', 9000, { categoria: 'Accesorios', stock: 3 }),
  hotel: await item(cl, 'hospedaje', 'Hospedaje con patio', 12000, { descripcion: 'Habitación individual, dos paseos diarios y reporte con fotos.' }),
  paseo: await item(cl, 'paseo', 'Paseo de 1 hora', 5000, { descripcion: 'Paseador capacitado, con seguimiento.' }),
  transp: await item(cl, 'transporte', 'Transporte ida y vuelta', 6000, { descripcion: 'Recojo y entrega en domicilio (zona urbana).' })
};
await item(cl2, 'analisis', 'Hemograma', 11000, { detalle: { muestra: 'Sangre' } });
await item(cl2, 'producto', 'Alimento senior 10 kg', 21000, { categoria: 'Alimentos', stock: 8 });

let ref = 1;
async function contratar(tel, tipo, mascotaId, items, opts = {}, pasos = [], extra = {}) {
  await ctx({ propietario: props[tel] });
  const r = await uno(`SELECT * FROM kv.app_crear_orden($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [cl, tipo, mascotaId, JSON.stringify(items), opts.inicio ?? null, opts.fin ?? null, opts.entrega ?? null, opts.direccion ?? null, opts.nota ?? null, opts.medio ?? 'tarjeta']);
  await ctx({});
  if (opts.sinPagar) return r.orden_id;
  await c.query('SELECT * FROM kv.webhook_confirmar_pago($1, $2, $3)', [r.pago_id, 'DEMO-TRX-' + String(ref++).padStart(4, '0'), r.total]);
  await ctx({ clinica: cl, usuario: vet, rol: 'veterinario' });
  for (const e of pasos) {
    await c.query(`UPDATE kv.ordenes SET estado = $2, resultados = coalesce($3::jsonb, resultados), datos = datos || $4::jsonb WHERE id = $1`,
      [r.orden_id, e, e === 'resultado_listo' ? JSON.stringify(extra.resultados) : null, JSON.stringify(extra.datos ?? {})]);
  }
  await ctx({});
  return r.orden_id;
}
// día d (desde hoy) a la hora h de La Paz; si ya pasó, al día siguiente
const enDias = (d, h = 10) => {
  const hoyLP = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10);
  let t = Date.parse(`${hoyLP}T${String(h).padStart(2, '0')}:00:00-04:00`) + d * 864e5;
  if (t < Date.now() + 2 * 3600e3) t += 864e5;
  return new Date(t).toISOString();
};
await contratar('+59170000021', 'plan', toby, [{ catalogo_id: K.planCan }]);
await c.query(`UPDATE kv.ordenes SET inicio = now() - interval '24 days', fin = now() + interval '6 days' WHERE tipo = 'plan' AND mascota_id = $1`, [toby]);
await contratar('+59170000021', 'analisis', toby, [{ catalogo_id: K.hemo }], {}, ['muestra_tomada', 'en_proceso', 'resultado_listo'], { resultados: [
  { parametro: 'Eritrocitos', valor: '6.9', unidad: 'x10⁶/µL', ref_min: 5.5, ref_max: 8.5 }, { parametro: 'Hemoglobina', valor: '15.8', unidad: 'g/dL', ref_min: 12, ref_max: 18 },
  { parametro: 'Leucocitos', valor: '18.4', unidad: 'x10³/µL', ref_min: 6, ref_max: 17 }, { parametro: 'Plaquetas', valor: '310', unidad: 'x10³/µL', ref_min: 200, ref_max: 500 }] });
await contratar('+59170000021', 'teleconsulta', pelusa, [{ catalogo_id: K.tele }], { inicio: enDias(0, 18), nota: 'Estornuda desde hace dos días.' });
await contratar('+59170000021', 'producto', null, [{ catalogo_id: K.alimento }, { catalogo_id: K.juguete }], { entrega: 'delivery', direccion: 'Calle Los Tajibos 245, Equipetrol' }, ['preparando', 'en_camino', 'entregado']);
await contratar('+59170000021', 'producto', null, [{ catalogo_id: K.antipulgas, cantidad: 2 }], { entrega: 'retiro', medio: 'qr' });
await contratar('+59170000077', 'hospedaje', canela, [{ catalogo_id: K.hotel }], { inicio: enDias(3, 9), fin: enDias(5, 18), nota: 'Come dos veces al día; trae su cama.' });
await contratar('+59170000077', 'paseo', canela, [{ catalogo_id: K.paseo }], { inicio: enDias(1, 8) }, ['confirmada'], { datos: { personal: 'Luis Gutiérrez (paseador)' } });
await contratar('+59170000055', 'analisis', mishi, [{ catalogo_id: K.copro }], { medio: 'billetera' });
const tels = extras.map((e) => e[1]);
const compras = [[K.alimento, 2], [K.antipulgas, 1], [K.juguete, 1], [K.alimento, 1], [K.shampoo, 1], [K.snack, 3], [K.alimento, 1], [K.antipulgas, 2], [K.snack, 2], [K.juguete, 2]];
for (let i = 0; i < compras.length; i++) {
  await contratar(tels[i % tels.length], 'producto', null, [{ catalogo_id: compras[i][0], cantidad: compras[i][1] }], { entrega: i % 2 ? 'retiro' : 'delivery', direccion: 'Barrio Equipetrol, calle ' + (10 + i) }, i % 3 ? ['preparando', 'listo_retiro', 'entregado'] : ['preparando', 'en_camino', 'entregado']);
}
for (const [idx, plan] of [[0, K.planCan], [1, K.planFel], [2, K.planPrem], [5, K.planCan]]) {
  await contratar(tels[idx], 'plan', extraIds[idx], [{ catalogo_id: plan }]);
}

// ---- Veterinaria San Martín: Rocky (de María Flores) se atendió sólo aquí
const rocky = await mascota(cl2, 'María Flores', '+59170000077', 'Rocky', 'canino', 'Pastor alemán', 'macho', '2016-02-02', 'Ivermectina', null);
a = await acto(cl2, rocky, ids['vet@sanmartin.demo.kuravet.bo'], 'cirugia', 'Extracción de masa cutánea en flanco',
  { diagnostico: 'Lipoma benigno (confirmado por histopatología)', tratamiento: 'Exéresis completa. Meloxicam 5 días.' },
  'Retirar puntos a los 10 días. Collar isabelino hasta entonces.', 90);
await vacuna(cl2, rocky, a, 'Séxtuple', 'SX-1902', 200, 165);

// ---- Cuidado integral (004): ubicación, domicilio, urgencias, tratamiento, traspaso, seguros externos y consejos
await c.query(`UPDATE kv.clinicas SET departamento = 'Santa Cruz', ciudad = 'Santa Cruz de la Sierra', telefono = '+591 70000300', emergencias_24h = true WHERE id = $1`, [cl]);
await c.query(`UPDATE kv.clinicas SET departamento = 'Cochabamba', ciudad = 'Cochabamba', telefono = '+591 70000400', emergencias_24h = true WHERE id = $1`, [cl2]);
const K2 = {
  domCons: await item(cl, 'domicilio', 'Consulta veterinaria a domicilio', 25000, { descripcion: 'La Dra. Rivero va a su casa: examen, indicaciones y receta (zona urbana).' }),
  domVac: await item(cl, 'domicilio', 'Vacunación a domicilio', 18000, { descripcion: 'Aplicación de vacunas en casa, ideal para gatos y mascotas mayores.' }),
  amb: await item(cl, 'ambulancia', 'Ambulancia veterinaria (zona urbana)', 20000, { descripcion: 'Recojo con camilla y oxígeno; tarifa base, se cobra en la clínica.' }),
  emer: await item(cl, 'emergencia', 'Atención de emergencia 24 h (tarifa base)', 30000, { descripcion: 'Triaje y estabilización. Estudios y medicamentos se cobran aparte.' })
};
await item(cl2, 'emergencia', 'Emergencias 24 h (tarifa base)', 28000, { descripcion: 'Atención inmediata, también a pacientes de otras ciudades.' });
await item(cl2, 'ambulancia', 'Ambulancia (Cercado)', 18000);
await contratar('+59170000055', 'domicilio', mishi, [{ catalogo_id: K2.domVac }], { inicio: enDias(1, 16), direccion: 'Av. Busch 1450, edificio Torre Azul, piso 3', nota: 'Mishi se esconde: mejor que vengan dos personas.' });
// urgencias abiertas (no esperan pago)
const recep = ids['recepcion@demo.kuravet.bo'];
const urgencia = async (tel, mascotaId, tipo, sintomas, direccion, pasos = [], datos = {}) => {
  await ctx({ propietario: props[tel] });
  const r = await uno('SELECT * FROM kv.app_solicitar_urgencia($1, $2, $3, $4, $5)', [cl, tipo, mascotaId, sintomas, direccion]);
  await ctx({ clinica: cl, usuario: recep, rol: 'recepcion' });
  for (const e of pasos) await c.query(`UPDATE kv.ordenes SET estado = $2, datos = datos || $3::jsonb WHERE id = $1`, [r.orden_id, e, JSON.stringify(datos)]);
  await ctx({});
};
await urgencia(tels[0], extraIds[0], 'emergencia', 'Comió una barra de chocolate amargo hace unos 30 minutos. Está inquieto.', null);
await urgencia(tels[11], extraIds[11], 'ambulancia', 'Lo atropelló una moto; no apoya la pata trasera derecha.', 'Av. Cristo Redentor, 4.º anillo, frente al surtidor', ['asignada', 'en_camino'], { unidad: 'Unidad 2 · chofer Marco Rojas', eta_min: 12 });
// tratamiento ambulatorio de Canela (dosis en casa y sesiones en la clínica)
await ctx({ clinica: cl, usuario: vet, rol: 'veterinario' });
const hoyLP8 = new Date(Date.parse(`${new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10)}T08:00:00-04:00`)).toISOString();   // hoy 08:00 en La Paz
const trat = (await uno('SELECT kv.tratamiento_crear($1, $2, $3, $4) AS id', [canela, 'Distensión leve de ligamento de rodilla izquierda',
  'Reposo relativo: paseos cortos con correa, sin saltos ni escaleras durante 10 días. Si deja de apoyar la pata, llame a la clínica.',
  JSON.stringify([
    { medicamento: 'Meloxicam suspensión 1,5 mg/ml', dosis: '0,7 ml', via: 'oral, con comida', cada_horas: 24, dias: 5, lugar: 'casa', desde: hoyLP8 },
    { medicamento: 'Láser terapéutico y fisioterapia', dosis: '1 sesión de 20 min', via: 'en la clínica', cada_horas: 48, dias: 6, lugar: 'clinica', desde: enDias(0, 11) }])])).id;
const primera = (await uno(`SELECT id FROM kv.tratamiento_dosis WHERE tratamiento_id = $1 AND lugar = 'casa' ORDER BY programada_para LIMIT 1`, [trat])).id;
await ctx({}); await ctx({ propietario: props['+59170000077'] });
if ((await uno('SELECT programada_para < now() + interval \'2 hours\' AS ok FROM kv.tratamiento_dosis WHERE id = $1', [primera])).ok) await c.query('SELECT kv.dosis_registrar($1, $2, $3)', [primera, 'aplicada', 'Se la di con el desayuno.']);
// María pidió trasladar a Rocky de San Martín (Cochabamba) a Los Pinos (Santa Cruz): la clínica destino decide
await c.query('SELECT kv.app_solicitar_traspaso($1, $2, $3, $4, $5)', [rocky, cl, cl2, 'trasladar', 'Nos mudamos a Santa Cruz; queremos que lo atiendan en Los Pinos con su historial.']);
await ctx({});
// seguros externos (aseguradoras ficticias)
const poliza = async (tel, mascotaId, x) => {
  await ctx({ propietario: props[tel] });
  const id = (await uno(`INSERT INTO kv.polizas (mascota_id, aseguradora, numero, tipo, coberturas, tope_centavos, deducible_centavos, vigente_desde, vigente_hasta, departamentos, telefono_asistencia)
    VALUES ($1, $2, $3, $4, $5, $6, $7, current_date - $8::int, current_date + $9::int, $10, $11) RETURNING id`,
    [mascotaId, x.aseguradora, x.numero, x.tipo, x.coberturas, x.tope, x.deducible, x.desde, x.hasta, x.departamentos, x.asistencia])).id;
  await ctx({});
  return id;
};
const polToby = await poliza('+59170000021', toby, { aseguradora: 'Aseguradora Andina (ficticia)', numero: 'MSV-2026-004512', tipo: 'viaje',
  coberturas: ['Emergencias', 'Ambulancia', 'Hospitalización hasta 3 días', 'Medicamentos'], tope: 300000, deducible: 10000, desde: 30, hasta: 150,
  departamentos: ['Santa Cruz', 'Cochabamba', 'La Paz'], asistencia: '+591 800100000' });
await poliza('+59170000077', canela, { aseguradora: 'Seguros del Oriente (ficticia)', numero: 'SO-SALUD-88231', tipo: 'salud',
  coberturas: ['Consultas', 'Cirugías', 'Laboratorio'], tope: 500000, deducible: 15000, desde: 90, hasta: 275, departamentos: ['Santa Cruz'], asistencia: '+591 800100200' });
await ctx({ clinica: cl, usuario: ids['caja@demo.kuravet.bo'], rol: 'finanzas' });
const rec = (await uno('SELECT kv.reclamo_crear($1, $2, $3, NULL) AS id', [polToby, 'Consulta y gotas óticas por otitis externa', 23500])).id;
await c.query('SELECT kv.reclamo_estado($1, $2, $3, $4)', [rec, 'autorizado', 'AUT-55821', 'Autorizado por teléfono; reembolso en 5 días hábiles.']);
// consejos enviados por la veterinaria
await ctx({ clinica: cl, usuario: vet, rol: 'veterinario' });
const consejo = async (titulo) => (await uno('SELECT id FROM kv.consejos WHERE titulo = $1', [titulo])).id;
await c.query('SELECT * FROM kv.consejos_enviar($1, $2, NULL, $3)', [await consejo('Paseos sin quemarse las patitas'), [toby, canela], 'Esta semana se esperan 38 °C en Santa Cruz.']);
await c.query('SELECT * FROM kv.consejos_enviar($1, $2, NULL, NULL)', [await consejo('Lirios y azucenas: peligro para gatos'), [pelusa, mishi]]);
await c.query('SELECT * FROM kv.consejos_enviar($1, $2, NULL, $3)', [await consejo('Juegos de olfato en casa'), [toby], 'Ideal mientras se recupera de la otitis.']);
await ctx({}); await ctx({ propietario: props['+59170000021'] });
const leido = (await uno(`SELECT e.id FROM kv.consejos_enviados e JOIN kv.consejos k ON k.id = e.consejo_id WHERE e.mascota_id = $1 AND k.titulo LIKE 'Paseos%'`, [toby])).id;
await c.query('SELECT kv.app_consejo_leido($1, true)', [leido]);
await ctx({});

await c.query('COMMIT');
await c.end();
console.log(`Datos de demostración creados.
Contraseña común: ${clave}
Clínica Los Pinos:   admin@demo.kuravet.bo · vet@demo.kuravet.bo · recepcion@demo.kuravet.bo · caja@demo.kuravet.bo
San Martín:          vet@sanmartin.demo.kuravet.bo
OCORO:               ocoro@demo.kuravet.bo · soporte@demo.kuravet.bo
App del propietario: +59170000021 (Carla) · +59170000055 (Diego) · +59170000077 (María: Canela y Rocky)`);
