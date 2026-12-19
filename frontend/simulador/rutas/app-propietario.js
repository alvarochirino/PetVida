  // ---- app del propietario
  const prop = ['propietario'];
  const miMascota = (ctx, id) => { const m = mascota(id); if (!m || m.propietario_id !== ctx.propietarioId) falla(404, 'no_encontrado', 'Mascota no encontrada'); return m; };
  ruta('GET', '/api/app/mascotas', prop, ({ ctx }) => ({ mascotas: D.mascotas.filter((m) => m.propietario_id === ctx.propietarioId).sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map((m) => ({ id: m.id, nombre: m.nombre, especie: m.especie, raza: m.raza, sexo: m.sexo, nacimiento_estimado: m.nacimiento_estimado, microchip: m.microchip, alergias: m.alergias,
      clinicas: D.consentimientos.filter((c) => c.mascota_id === m.id && c.alcance === 'atencion' && !c.revocado_en).map((c) => ({ id: c.clinica_id, nombre: clinica(c.clinica_id).nombre }))
        .filter((c, i, arr) => arr.findIndex((y) => y.id === c.id) === i) })) }));
  ruta('GET', '/api/app/mascotas/:id/carnet', prop, ({ ctx, p }) => {
    const m = miMascota(ctx, p.id), hoy = diaLP(), en7 = sumarDias(hoy, 7);
    const vacunas = vacunasVisibles(ctx, m.id).sort((a, b) => b.aplicada_en.localeCompare(a.aplicada_en)).map((v) => ({ vacuna: v.vacuna, aplicada_en: v.aplicada_en, proxima_en: v.proxima_en,
      estado: !v.proxima_en ? 'sin_refuerzo' : v.proxima_en < hoy ? 'vencida' : v.proxima_en <= en7 ? 'por_vencer' : 'al_dia' }));
    const indicaciones = actosVisibles(ctx, m.id).filter((a) => a.indicaciones_propietario).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).slice(0, 20)
      .map((a) => ({ creado_en: a.creado_en, motivo: a.motivo, indicaciones_propietario: a.indicaciones_propietario, clinica: clinica(a.clinica_id).nombre }));
    const citas = D.citas.filter((c) => c.mascota_id === m.id && new Date(c.inicio) > Date.now() - 864e5).sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map((c) => ({ id: c.id, inicio: c.inicio, motivo: c.motivo, estado: c.estado, clinica: clinica(c.clinica_id).nombre }));
    const { creado_en, propietario_id, ...mascotaPublica } = m;
    return { mascota: mascotaPublica, vacunas, indicaciones, citas };
  });
  ruta('POST', '/api/app/citas', prop, ({ ctx, body }) => {
    req(body, ['mascota_id', 'clinica_id', 'inicio', 'motivo']); largo(body.motivo, 2, 120, 'motivo');
    if (new Date(body.inicio) <= ahora()) falla(400, 'fecha_pasada', 'Elija una fecha futura');
    miMascota(ctx, body.mascota_id);
    if (!D.consentimientos.some((c) => c.mascota_id === body.mascota_id && c.clinica_id === body.clinica_id && c.alcance === 'atencion' && !c.revocado_en)) falla(403, 'sin_permiso', 'Operación no permitida para su clínica o rol');
    const c = { id: uid(), clinica_id: body.clinica_id, mascota_id: body.mascota_id, profesional_id: null, inicio: iso(body.inicio), duracion_min: 30, motivo: body.motivo, nota_propietario: body.nota ?? null,
      origen: 'app', estado: 'solicitada', creado_en: iso(ahora()) };
    D.citas.push(c);
    return [201, { id: c.id, estado: c.estado, mensaje: 'La clínica confirmará su solicitud' }];
  });
  ruta('POST', '/api/app/citas/:id/cancelar', prop, ({ ctx, p }) => {
    const c = D.citas.find((y) => y.id === p.id && misMascotas(ctx).includes(y.mascota_id) && ['solicitada', 'confirmada'].includes(y.estado));
    if (!c) falla(404, 'no_encontrado', 'Cita no encontrada o ya no se puede cancelar');
    c.estado = 'cancelada';
    return { ok: true };
  });
  ruta('POST', '/api/app/mascotas/:id/compartir', prop, ({ ctx, p }) => {
    const m = mascota(p.id);
    if (!m || m.propietario_id !== ctx.propietarioId) falla(409, 'KV010', 'mascota ajena');
    const codigo = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALF[b % ALF.length]).join('');
    const expira = iso(Date.now() + 15 * 6e4);
    D.codigos.push({ codigo, mascota_id: m.id, expira_en: expira, usado_en: null, usado_por: null });
    auditar(ctx, 'compartir', 'mascota', m.id);
    return { codigo, expira };
  });
  ruta('GET', '/api/app/consentimientos', prop, ({ ctx }) => {
    const mias = misMascotas(ctx);
    return { consentimientos: D.consentimientos.filter((c) => mias.includes(c.mascota_id) && vigente(c)).sort((a, b) => b.otorgado_en.localeCompare(a.otorgado_en))
      .map((c) => ({ id: c.id, alcance: c.alcance, vigente_hasta: c.vigente_hasta, otorgado_en: c.otorgado_en, mascota: mascota(c.mascota_id).nombre, clinica: clinica(c.clinica_id).nombre })) };
  });
  ruta('POST', '/api/app/consentimientos/:id/revocar', prop, ({ ctx, p }) => {
    const c = D.consentimientos.find((y) => y.id === p.id && misMascotas(ctx).includes(y.mascota_id) && !y.revocado_en);
    if (!c) falla(404, 'no_encontrado', 'Autorización no encontrada');
    c.revocado_en = iso(ahora()); auditar(ctx, 'revocar', 'consentimiento', c.id);
    return { ok: true };
  });
  ruta('PATCH', '/api/app/preferencias', prop, ({ ctx, body }) => {
    if (typeof body.acepta_promociones !== 'boolean') falla(400, 'datos_invalidos', 'acepta_promociones debe ser verdadero o falso');
    D.propietarios.find((y) => y.id === ctx.propietarioId).acepta_promociones = body.acepta_promociones;
    auditar(ctx, 'preferencias', 'propietario', ctx.propietarioId, { acepta_promociones: body.acepta_promociones });
    return { ok: true };
  });

