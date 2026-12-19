  // ---- agenda
  ruta('GET', '/api/citas', soloLectura(...AGENDA), ({ ctx, query }) => {
    const desde = query.get('desde') || diaLP(), hasta = query.get('hasta') || desde;
    const a = inicioDiaLP(desde), b = inicioDiaLP(hasta) + 864e5;
    return { citas: D.citas.filter((c) => c.clinica_id === ctx.clinicaId && new Date(c.inicio) >= a && new Date(c.inicio) < b).sort((x, y) => x.inicio.localeCompare(y.inicio)).map((c) => {
      const m = mascota(c.mascota_id);
      return { id: c.id, inicio: c.inicio, duracion_min: c.duracion_min, motivo: c.motivo, estado: c.estado, origen: c.origen, nota_propietario: c.nota_propietario, profesional_id: c.profesional_id,
        mascota: m.nombre, mascota_id: m.id, especie: m.especie, propietario: propietarioDe(m).nombre };
    }) };
  });
  ruta('POST', '/api/citas', AGENDA, ({ ctx, body }) => {
    req(body, ['mascota_id', 'inicio', 'motivo']); largo(body.motivo, 2, 200, 'motivo');
    if (!atiendeActivo(ctx.clinicaId, body.mascota_id)) falla(403, 'sin_permiso', 'Operación no permitida para su clínica o rol');
    const c = { id: uid(), clinica_id: ctx.clinicaId, mascota_id: body.mascota_id, profesional_id: body.profesional_id ?? null, inicio: iso(body.inicio), duracion_min: body.duracion_min ?? 30,
      motivo: body.motivo, nota_propietario: null, origen: 'clinica', estado: 'confirmada', creado_en: iso(ahora()) };
    D.citas.push(c); auditar(ctx, 'crear', 'cita', c.id);
    return [201, { id: c.id }];
  });
  ruta('PATCH', '/api/citas/:id', AGENDA, ({ ctx, p, body }) => {
    if (!['confirmada', 'en_sala', 'atendida', 'cancelada', 'no_asistio'].includes(body.estado)) falla(400, 'datos_invalidos', 'Estado no válido');
    const c = D.citas.find((y) => y.id === p.id && y.clinica_id === ctx.clinicaId);
    if (!c) falla(404, 'no_encontrado', 'Cita no encontrada');
    c.estado = body.estado; if (body.inicio) c.inicio = iso(body.inicio);
    auditar(ctx, 'estado_' + body.estado, 'cita', c.id);
    return { ok: true };
  });

