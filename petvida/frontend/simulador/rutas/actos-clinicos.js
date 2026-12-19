  // ---- actos clínicos
  const TIPOS = ['consulta', 'vacunacion', 'cirugia', 'laboratorio', 'control', 'hospitalizacion'];
  ruta('POST', '/api/pacientes/:id/actos', CLINICO, ({ ctx, p, body }) => {
    req(body, ['tipo', 'motivo']); if (!TIPOS.includes(body.tipo)) falla(400, 'datos_invalidos', 'Tipo de acto no válido'); largo(body.motivo, 2, 300, 'motivo');
    if (!atiendeActivo(ctx.clinicaId, p.id)) falla(403, 'sin_permiso', 'Operación no permitida para su clínica o rol');
    const a = { id: uid(), clinica_id: ctx.clinicaId, mascota_id: p.id, autor_id: ctx.usuarioId, tipo: body.tipo, motivo: body.motivo, contenido: body.contenido ?? {},
      indicaciones_propietario: body.indicaciones_propietario ?? null, visible_propietario: body.visible_propietario ?? true, firmado_en: null, firmado_por: null, creado_en: iso(ahora()) };
    D.actos.push(a); auditar(ctx, 'crear', 'acto', a.id, { tipo: a.tipo });
    return [201, { id: a.id, creado_en: a.creado_en }];
  });
  const actoPropio = (ctx, id) => { const a = D.actos.find((y) => y.id === id && y.clinica_id === ctx.clinicaId); if (!a) falla(404, 'no_encontrado', 'Acto no encontrado'); return a; };
  ruta('PATCH', '/api/actos/:id', CLINICO, ({ ctx, p, body }) => {
    const a = actoPropio(ctx, p.id);
    if (a.firmado_en) falla(409, 'KV002', 'acto firmado; registre una adenda');
    if (body.motivo !== undefined) { largo(body.motivo, 2, 300, 'motivo'); a.motivo = body.motivo; }
    if (body.contenido !== undefined) a.contenido = body.contenido;
    if (body.indicaciones_propietario !== undefined) a.indicaciones_propietario = body.indicaciones_propietario;
    auditar(ctx, 'editar_borrador', 'acto', a.id);
    return { ok: true };
  });
  ruta('POST', '/api/actos/:id/firmar', ['veterinario'], ({ ctx, p }) => {
    const a = actoPropio(ctx, p.id);
    if (a.firmado_en) falla(409, 'KV002', 'acto firmado; registre una adenda');
    a.firmado_en = iso(ahora()); a.firmado_por = ctx.usuarioId; auditar(ctx, 'firmar', 'acto', a.id);
    return { firmado_en: a.firmado_en };
  });
  ruta('POST', '/api/actos/:id/adendas', CLINICO, ({ ctx, p, body }) => {
    req(body, ['texto']); largo(body.texto, 3, 2000, 'texto');
    const a = actoPropio(ctx, p.id);
    if (!a.firmado_en) falla(409, 'no_firmado', 'Un borrador se corrige directamente; las adendas son para actos firmados');
    const d = { id: uid(), acto_id: a.id, clinica_id: ctx.clinicaId, autor_id: ctx.usuarioId, texto: body.texto, creado_en: iso(ahora()) };
    D.adendas.push(d); auditar(ctx, 'adenda', 'acto', a.id);
    return [201, { id: d.id, creado_en: d.creado_en }];
  });

