  // ------------------------------------------------------------------ datos de demostración
  const D = { clinicas: [], usuarios: [], propietarios: [], mascotas: [], pacientes: [], consentimientos: [], actos: [], adendas: [],
    vacunaciones: [], citas: [], recordatorios: [], pagos: [], catalogo: [], ordenes: [], accesos: [], auditoria: [], sesiones: {}, otp: {}, codigos: [], mensajes: [],
    tratamientos: [], dosis: [], traspasos: [], polizas: [], reclamos: [], consejos: [], enviados: [] };

  function sembrar() {
    const cl = uid(), cl2 = uid();
    D.clinicas.push(
      { id: cl, nombre: 'Clínica Los Pinos (demostración)', subdominio: 'demo', plan: 'profesional', estado: 'piloto', fundadora: true, inicio_cobro: null, permanencia_hasta: null, creado_en: iso(Date.now() - 40 * 864e5) },
      { id: cl2, nombre: 'Veterinaria San Martín (demostración)', subdominio: 'demo-sanmartin', plan: 'esencial', estado: 'activa', fundadora: false, inicio_cobro: null, permanencia_hasta: null, creado_en: iso(Date.now() - 200 * 864e5) });
    const u = (clinica_id, email, nombre, rol, matricula = null) => {
      const r = { id: uid(), clinica_id, email, nombre, rol, matricula, activo: true, debe_cambiar_clave: false, clave: CLAVE, intentos: 0, bloqueado_hasta: null, creado_en: iso(Date.now() - 30 * 864e5) };
      D.usuarios.push(r); return r.id;
    };
    u(cl, 'admin@demo.kuravet.bo', 'Lucía Paz (administración)', 'admin_clinica');
    const vet = u(cl, 'vet@demo.kuravet.bo', 'Dra. Paola Rivero', 'veterinario', 'MV-DEMO-01');
    u(cl, 'recepcion@demo.kuravet.bo', 'Andrés Vaca (recepción)', 'recepcion');
    u(cl, 'caja@demo.kuravet.bo', 'Rosa Justiniano (finanzas)', 'finanzas');
    const vet2 = u(cl2, 'vet@sanmartin.demo.kuravet.bo', 'Dr. Jorge Áñez', 'veterinario', 'MV-DEMO-02');
    u(null, 'ocoro@demo.kuravet.bo', 'Administración OCORO', 'ocoro_admin');
    u(null, 'soporte@demo.kuravet.bo', 'Mesa de soporte OCORO', 'ocoro_soporte');

    const props = {};
    const prop = (nombre, tel) => props[tel] ??= (D.propietarios.push({ id: uid(), nombre, telefono: tel, email: null, acepta_promociones: false }), D.propietarios.at(-1).id);
    const nums = { [cl]: 1, [cl2]: 1 };
    const masc = (clin, p, tel, nombre, especie, raza, sexo, nac, alergias, chip) => {
      const id = uid();
      D.mascotas.push({ id, propietario_id: prop(p, tel), nombre, especie, raza, sexo, esterilizado: null, nacimiento_estimado: nac, microchip: chip, alergias, creado_en: iso(Date.now() - 300 * 864e5) });
      D.pacientes.push({ clinica_id: clin, mascota_id: id, historia_numero: 'H-' + String(nums[clin]++).padStart(5, '0') });
      D.consentimientos.push({ id: uid(), mascota_id: id, clinica_id: clin, alcance: 'atencion', vigente_hasta: null, otorgado_en: iso(Date.now() - 300 * 864e5), revocado_en: null });
      return id;
    };
    const acto = (clin, m, autor, tipo, motivo, contenido, indic, diasAtras, firmado = true) => {
      const t = iso(Date.now() - diasAtras * 864e5 - (diasAtras ? 0 : 20 * 6e4));
      const id = uid();
      D.actos.push({ id, clinica_id: clin, mascota_id: m, autor_id: autor, tipo, motivo, contenido, indicaciones_propietario: indic, visible_propietario: true,
        firmado_en: firmado ? t : null, firmado_por: firmado ? autor : null, creado_en: t });
      return id;
    };
    const vac = (clin, m, a, vacuna, lote, diasAtras, prox) => D.vacunaciones.push({ id: uid(), clinica_id: clin, mascota_id: m, acto_id: a, vacuna, lote,
      aplicada_en: sumarDias(diaLP(), -diasAtras), proxima_en: sumarDias(diaLP(), prox), creado_en: iso(Date.now() - diasAtras * 864e5) });
    const cita = (clin, m, prof, dias, hh, mm, motivo, estado, origen = 'clinica', nota = null) => D.citas.push({ id: uid(), clinica_id: clin, mascota_id: m, profesional_id: prof,
      inicio: enLP(dias, hh, mm), duracion_min: 30, motivo, nota_propietario: nota, origen, estado, creado_en: iso(Date.now() - 864e5) });

    const toby = masc(cl, 'Carla Méndez', '+59170000021', 'Toby', 'canino', 'Golden retriever', 'macho', '2019-03-10', 'Penicilina', '900108000123456');
    const pelusa = masc(cl, 'Carla Méndez', '+59170000021', 'Pelusa', 'felino', 'Mestiza', 'hembra', '2021-08-01', null, null);
    const mishi = masc(cl, 'Diego Rojas', '+59170000055', 'Mishi', 'felino', 'Mestizo', 'macho', '2020-11-15', null, null);
    const canela = masc(cl, 'María Flores', '+59170000077', 'Canela', 'canino', 'Cocker spaniel', 'hembra', '2018-05-20', null, '900108000654321');
    let a = acto(cl, toby, vet, 'vacunacion', 'Vacunación anual', { examen: 'Normal. Peso 31,4 kg. T 38,6 °C.' }, 'Control anual en 12 meses.', 330);
    vac(cl, toby, a, 'Séxtuple', 'SX-2291', 330, 35); vac(cl, toby, a, 'Antirrábica', 'AR-1180', 330, 35);
    acto(cl, toby, vet, 'consulta', 'Otitis externa derecha', { anamnesis: 'Se rasca la oreja derecha hace 5 días.', examen: 'Conducto auditivo eritematoso, secreción ceruminosa.',
      diagnostico: 'Otitis externa bacteriana', tratamiento: 'Limpieza ótica; gotas óticas con enrofloxacina (sin penicilinas por alergia).' }, 'Gotas en el oído derecho cada 12 h por 7 días. Volver si no mejora.', 60);
    a = acto(cl, pelusa, vet, 'vacunacion', 'Vacunación anual', { examen: 'Normal. Peso 3,9 kg.' }, 'Próxima dosis en 12 meses.', 357);
    vac(cl, pelusa, a, 'Triple felina', 'TF-0042', 357, 8);
    D.recordatorios.push({ id: uid(), clinica_id: cl, mascota_id: pelusa, vacunacion_id: D.vacunaciones.at(-1).id, tipo: 'vacuna', estado: 'programado', enviado_en: null, mensaje: 'Clínica Los Pinos: a Pelusa le toca Triple felina. Pida su cita desde la app.', programado_para: iso(inicioDiaLP(sumarDias(diaLP(), 1)) + 9 * 3600e3) });
    a = acto(cl, mishi, vet, 'vacunacion', 'Vacunación anual', { examen: 'Normal.' }, 'Control en 12 meses.', 380);
    vac(cl, mishi, a, 'Triple felina', 'TF-0017', 380, -15);
    a = acto(cl, canela, vet, 'control', 'Control dermatológico', { examen: 'Piel sin lesiones activas.' }, 'Baños con champú medicado cada 7 días.', 20);
    vac(cl, canela, a, 'Séxtuple', 'SX-2310', 20, 345);
    acto(cl, canela, vet, 'consulta', 'Cojera leve del miembro posterior izquierdo', { anamnesis: 'Cojea desde ayer tras jugar.', examen: 'Dolor leve a la palpación de rodilla izquierda; sin inestabilidad.' }, null, 0, false);
    cita(cl, toby, vet, 0, 9, 0, 'Control de otitis', 'atendida');
    cita(cl, canela, vet, 0, 10, 30, 'Cojera posterior izquierda', 'en_sala');
    cita(cl, pelusa, vet, 0, 15, 0, 'Refuerzo triple felina', 'confirmada');
    cita(cl, mishi, vet, 0, 17, 30, 'Vacuna vencida', 'confirmada');
    cita(cl, toby, null, 2, 11, 0, 'Baño y corte de uñas', 'solicitada', 'app', 'Si se puede por la mañana, mejor.');
    cita(cl, mishi, vet, 1, 9, 30, 'Control general', 'confirmada');
    const t3 = iso(Date.now() - 3 * 3600e3);
    D.pagos.push(
      { id: uid(), clinica_id: cl, mascota_id: toby, concepto: 'Consulta de control (Toby)', monto_centavos: 15000, medio: 'efectivo', estado: 'confirmado', beneficiario: null, referencia_proveedor: null, confirmado_en: t3, factura_numero: null, creado_en: t3, vence_en: t3 },
      { id: uid(), clinica_id: cl, mascota_id: toby, concepto: 'Gotas óticas', monto_centavos: 8500, medio: 'tarjeta', estado: 'confirmado', beneficiario: null, referencia_proveedor: null, confirmado_en: t3, factura_numero: null, creado_en: t3, vence_en: t3 });
    const rocky = masc(cl2, 'María Flores', '+59170000077', 'Rocky', 'canino', 'Pastor alemán', 'macho', '2016-02-02', 'Ivermectina', null);
    a = acto(cl2, rocky, vet2, 'cirugia', 'Extracción de masa cutánea en flanco', { diagnostico: 'Lipoma benigno (confirmado por histopatología)', tratamiento: 'Exéresis completa. Meloxicam 5 días.' },
      'Retirar puntos a los 10 días. Collar isabelino hasta entonces.', 90);
    vac(cl2, rocky, a, 'Séxtuple', 'SX-1902', 200, 165);
    // más pacientes con historia para el panel (tendencia de 8 meses)
    const extras = [['Ana Torres', '+59170000101', 'Max', 'canino', 'Golden retriever'], ['Luis Peña', '+59170000102', 'Luna', 'felino', 'Siamés'],
      ['Pedro Rojas', '+59170000103', 'Nala', 'canino', 'Labrador'], ['Javier Pinto', '+59170000104', 'Milo', 'felino', 'Persa'], ['Carla Suárez', '+59170000105', 'Simba', 'felino', 'Mestizo'],
      ['Ana López', '+59170000106', 'Kira', 'canino', 'Husky'], ['María Cruz', '+59170000107', 'Rex', 'canino', 'Bulldog francés'], ['Jorge Vaca', '+59170000108', 'Bruno', 'canino', 'Beagle'],
      ['Lucía Arteaga', '+59170000109', 'Lola', 'canino', 'Poodle'], ['Rocío Saavedra', '+59170000110', 'Coco', 'ave', 'Cotorra'], ['Hugo Medina', '+59170000111', 'Michi', 'felino', 'Mestiza'], ['Sara Claure', '+59170000112', 'Thor', 'canino', 'Rottweiler']];
    const extraIds = extras.map(([p, t, n, e, r]) => masc(cl, p, t, n, e, r, null, null, null, null));
    const porMes = [14, 17, 16, 21, 20, 25, 28, 18], motivos = [['consulta', 'Consulta general'], ['control', 'Control de peso'], ['consulta', 'Dermatitis'], ['control', 'Control post vacuna'], ['consulta', 'Gastroenteritis leve'], ['cirugia', 'Esterilización']];
    let k = 0;
    const diaMes = Number(diaLP().slice(8, 10));
    for (let mesAtras = 7; mesAtras >= 0; mesAtras--) for (let i = 0; i < porMes[7 - mesAtras]; i++, k++) {
      const dias = mesAtras * 30 + ((i * 7 + k) % 27) + (mesAtras === 0 ? 0 : 1);
      if (mesAtras === 0 && dias > diaMes - 1) continue;
      const [tipo, motivo] = motivos[k % motivos.length];
      acto(cl, extraIds[k % extraIds.length], vet, tipo, motivo, { examen: 'Sin hallazgos de alarma.' }, null, dias);
    }
    D.pacientes.forEach((p, i) => { p.creado_en = iso(Date.now() - (i < 4 ? 300 : 10 + i * 3) * 864e5); });
    Object.assign(SEM, { cl, cl2, vet, toby, pelusa, mishi, canela, extraIds, tels: extras.map((e) => e[1]) });
  }
  const SEM = {};
  sembrar();

