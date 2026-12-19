  // ---- tratamiento ambulatorio
  const vistaTrat = (t, ctx) => { const m = mascota(t.mascota_id); return { id: t.id, clinica_id: t.clinica_id, mascota_id: t.mascota_id, diagnostico: t.diagnostico, indicaciones: t.indicaciones, estado: t.estado,
    inicio: t.inicio, fin: t.fin, creado_en: t.creado_en, cerrado_en: t.cerrado_en, mascota: m.nombre, especie: m.especie, clinica: clinica(t.clinica_id)?.nombre ?? null,
    veterinario: ctx.rol === 'propietario' ? null : usuario(t.veterinario_id)?.nombre ?? null, propio: t.clinica_id === ctx.clinicaId,
    dosis: D.dosis.filter((d) => d.tratamiento_id === t.id).sort((a, b) => a.programada_para.localeCompare(b.programada_para)).map((d) => ({ id: d.id, medicamento: d.medicamento, dosis: d.dosis, via: d.via, lugar: d.lugar,
      programada_para: d.programada_para, estado: d.estado, registrado_en: d.registrado_en, registrado_por: d.registrado_por, nota: d.nota })) }; };
  const ordenTrat = (a, b) => (b.estado === 'activo') - (a.estado === 'activo') || b.creado_en.localeCompare(a.creado_en);
  ruta('GET', '/api/tratamientos', STAFF_S, ({ ctx, query }) => {
    const mid = query.get('mascota_id');
    if (!veClinico(ctx)) return { tratamientos: [] };   // contenido clínico
    return { tratamientos: D.tratamientos.filter((t) => (mid ? t.mascota_id === mid && (t.clinica_id === ctx.clinicaId || conHistorial(ctx.clinicaId, mid)) : t.clinica_id === ctx.clinicaId)).sort(ordenTrat).map((t) => vistaTrat(t, ctx)) };
  });
  function crearTratamiento(ctx, b) {
    if (ctx.rol !== 'veterinario') falla(409, 'KV070', 'sólo un veterinario indica tratamientos');
    if (!atiendeActivo(ctx.clinicaId, b.mascota_id)) falla(409, 'KV071', 'la mascota no es paciente activo de su clínica');
    largo(b.diagnostico, 2, 300, 'diagnostico');
    if (!Array.isArray(b.medicamentos) || b.medicamentos.length < 1 || b.medicamentos.length > 8) falla(409, 'KV072', 'indique entre 1 y 8 medicamentos o procedimientos');
    const t = { id: uid(), clinica_id: ctx.clinicaId, mascota_id: b.mascota_id, veterinario_id: ctx.usuarioId, diagnostico: b.diagnostico.trim(), indicaciones: b.indicaciones?.trim() || null, estado: 'activo', creado_en: iso(ahora()), cerrado_en: null };
    const nuevas = [], m = mascota(b.mascota_id);
    for (const x of b.medicamentos) {
      if (String(x.medicamento ?? '').trim().length < 2 || !String(x.dosis ?? '').trim()) falla(409, 'KV072', 'cada indicación necesita medicamento y dosis');
      if (!(x.cada_horas >= 4 && x.cada_horas <= 168) || !(x.dias >= 1 && x.dias <= 90)) falla(409, 'KV072', 'frecuencia entre 4 y 168 horas y duración entre 1 y 90 días');
      if (!['clinica', 'domicilio', 'casa'].includes(x.lugar)) falla(409, 'KV072', 'lugar no válido');
      if (!x.desde || Date.parse(x.desde) < Date.now() - 864e5) falla(409, 'KV072', 'indique cuándo empieza');
      const n = Math.max(1, Math.ceil(x.dias * 24 / x.cada_horas));
      for (let i = 0; i < n; i++) {
        const en = iso(Date.parse(x.desde) + i * x.cada_horas * 3600e3);
        let rec = null;
        if (x.lugar === 'casa' && Date.parse(en) > Date.now()) {
          rec = uid(); D.recordatorios.push({ id: rec, clinica_id: ctx.clinicaId, mascota_id: m.id, vacunacion_id: null, tipo: 'medicacion', estado: 'programado', programado_para: en, intentos: 0,
            mensaje: `PetVida: es hora de la dosis de ${m.nombre}: ${x.medicamento.trim()} ${x.dosis.trim()}${x.via ? ` (${x.via})` : ''}. Márquela en la app cuando se la dé.`.slice(0, 300), enviado_en: null, convertido_cita_id: null });
        }
        nuevas.push({ id: uid(), tratamiento_id: t.id, medicamento: x.medicamento.trim(), dosis: x.dosis.trim(), via: x.via?.trim() || null, lugar: x.lugar, programada_para: en, estado: 'programada', registrado_en: null, registrado_por: null, nota: null, recordatorio_id: rec });
      }
    }
    if (nuevas.length > 300) falla(409, 'KV072', 'máximo 300 dosis por tratamiento');
    const fechas = nuevas.map((d) => d.programada_para).sort();
    Object.assign(t, { inicio: fechas[0], fin: fechas.at(-1) });
    D.tratamientos.push(t); D.dosis.push(...nuevas);
    auditar(ctx, 'crear', 'tratamiento', t.id, { dosis: nuevas.length });
    return { t, n: nuevas.length };
  }
  ruta('POST', '/api/tratamientos', ['veterinario'], ({ ctx, body }) => {
    req(body, ['mascota_id', 'diagnostico', 'medicamentos']);
    const { t, n } = crearTratamiento(ctx, body), m = mascota(t.mascota_id);
    notificar(propietarioDe(m).telefono, 'servicio', `PetVida: la clínica indicó un tratamiento para ${m.nombre} (${n} dosis). Véalo en la app; le recordaremos las de casa.`);
    return [201, { id: t.id, dosis: n }];
  });
  ruta('POST', '/api/tratamientos/:id/cerrar', ['veterinario', 'admin_clinica'], ({ ctx, p, body }) => {
    if (!['finalizado', 'suspendido'].includes(body.estado)) falla(400, 'datos_invalidos', 'Estado no válido');
    const t = D.tratamientos.find((x) => x.id === p.id && x.clinica_id === ctx.clinicaId); if (!t) falla(409, 'KV073', 'tratamiento no encontrado');
    if (t.estado !== 'activo') falla(409, 'KV074', 'el tratamiento ya no está activo');
    Object.assign(t, { estado: body.estado, cerrado_en: iso(ahora()) });
    D.dosis.filter((d) => d.tratamiento_id === t.id && d.estado === 'programada').forEach((d) => { d.estado = 'cancelada'; const r = D.recordatorios.find((x) => x.id === d.recordatorio_id && x.estado === 'programado'); if (r) r.estado = 'cancelado'; });
    auditar(ctx, body.estado, 'tratamiento', t.id);
    return { ok: true };
  });
  function registrarDosis(ctx, id, b) {
    if (!['aplicada', 'omitida'].includes(b.estado)) falla(400, 'datos_invalidos', 'body/estado must be equal to one of the allowed values');
    const d = D.dosis.find((x) => x.id === id); if (!d) falla(409, 'KV073', 'dosis no encontrada');
    const t = D.tratamientos.find((x) => x.id === d.tratamiento_id);
    let quien;
    if (ctx.rol === 'propietario') {
      if (!misMascotas(ctx).includes(t.mascota_id)) falla(409, 'KV073', 'dosis no encontrada');
      if (d.lugar !== 'casa') falla(409, 'KV075', 'esta dosis la aplica la clínica');
      if (Date.parse(d.programada_para) > Date.now() + 2 * 3600e3) falla(409, 'KV076', 'todavía no es la hora de esta dosis');
      quien = 'Familia';
    } else {
      if (t.clinica_id !== ctx.clinicaId) falla(409, 'KV073', 'sólo el equipo clínico de la clínica que indicó el tratamiento');
      quien = usuario(ctx.usuarioId)?.nombre;
    }
    if (t.estado !== 'activo') falla(409, 'KV074', 'el tratamiento ya no está activo');
    if (d.estado !== 'programada') falla(409, 'KV073', 'esta dosis ya fue registrada');
    Object.assign(d, { estado: b.estado, registrado_en: iso(ahora()), registrado_por: quien, nota: b.nota?.trim() || null });
    const r = D.recordatorios.find((x) => x.id === d.recordatorio_id && x.estado === 'programado'); if (r) r.estado = 'cancelado';
    auditar({ ...ctx, clinicaId: t.clinica_id }, 'dosis_' + b.estado, 'tratamiento', t.id, { dosis: d.id });
    return { ok: true };
  }
  ruta('POST', '/api/dosis/:id', ['veterinario', 'admin_clinica'], ({ ctx, p, body }) => registrarDosis(ctx, p.id, body));
  ruta('GET', '/api/app/tratamientos', ['propietario'], ({ ctx }) => ({ tratamientos: D.tratamientos.filter((t) => misMascotas(ctx).includes(t.mascota_id)).sort(ordenTrat).map((t) => vistaTrat(t, ctx)) }));
  ruta('POST', '/api/app/dosis/:id', ['propietario'], ({ ctx, p, body }) => registrarDosis(ctx, p.id, body));

