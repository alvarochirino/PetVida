  // ---- vacunas y recordatorios
  ruta('POST', '/api/pacientes/:id/vacunaciones', CLINICO, ({ ctx, p, body }) => {
    req(body, ['vacuna', 'lote', 'aplicada_en']); largo(body.vacuna, 2, 120, 'vacuna'); largo(body.lote, 1, 60, 'lote');
    if (!atiendeActivo(ctx.clinicaId, p.id)) falla(403, 'sin_permiso', 'Operación no permitida para su clínica o rol');
    const v = { id: uid(), clinica_id: ctx.clinicaId, mascota_id: p.id, acto_id: body.acto_id ?? null, vacuna: body.vacuna, lote: body.lote, aplicada_en: body.aplicada_en, proxima_en: body.proxima_en ?? null, creado_en: iso(ahora()) };
    D.vacunaciones.push(v);
    let recordatorio = null;
    if (body.proxima_en && body.recordar_dias_antes !== undefined) {
      const dia = sumarDias(body.proxima_en, -Number(body.recordar_dias_antes));
      const [a, mm, d] = body.proxima_en.split('-');
      const r = { id: uid(), clinica_id: ctx.clinicaId, mascota_id: p.id, vacunacion_id: v.id, tipo: 'vacuna', estado: 'programado', enviado_en: null,
        mensaje: `${clinica(ctx.clinicaId).nombre}: a ${mascota(p.id).nombre} le toca ${body.vacuna} el ${d}/${mm}/${a}. Pida su cita desde la app.`, programado_para: iso(inicioDiaLP(dia) + 9 * 3600e3) };
      D.recordatorios.push(r); recordatorio = { id: r.id, programado_para: r.programado_para };
    }
    auditar(ctx, 'crear', 'vacunacion', v.id, { vacuna: v.vacuna, recordatorio: !!recordatorio });
    return [201, { id: v.id, recordatorio }];
  });
  ruta('GET', '/api/recordatorios', STAFF, ({ ctx }) => ({ recordatorios: D.recordatorios.filter((r) => r.clinica_id === ctx.clinicaId)
    .sort((a, b) => b.programado_para.localeCompare(a.programado_para)).map((r) => ({ id: r.id, tipo: r.tipo, estado: r.estado, programado_para: r.programado_para, enviado_en: r.enviado_en, mascota: mascota(r.mascota_id).nombre })) }));

