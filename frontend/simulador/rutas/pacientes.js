  // ---- pacientes
  ruta('GET', '/api/pacientes', soloLectura(...STAFF), ({ ctx, query }) => {
    const b = String(query.get('buscar') ?? '').trim().toLowerCase();
    const r = D.pacientes.filter((p) => p.clinica_id === ctx.clinicaId).map((pc) => {
      const m = mascota(pc.mascota_id), p = propietarioDe(m);
      return { id: m.id, nombre: m.nombre, especie: m.especie, raza: m.raza, microchip: m.microchip, historia_numero: pc.historia_numero, estado: pc.estado ?? 'activo', trasladado_en: pc.trasladado_en ?? null, propietario: p.nombre, telefono: p.telefono };
    }).filter((r) => !b || r.nombre.toLowerCase().includes(b) || r.propietario.toLowerCase().includes(b) || r.microchip === b || r.telefono.endsWith(b));
    return { pacientes: r.sort((a, b2) => a.nombre.localeCompare(b2.nombre)) };
  });
  ruta('POST', '/api/pacientes', STAFF, ({ ctx, body }) => {
    req(body, ['propietario', 'mascota']); req(body.propietario, ['nombre', 'telefono']); req(body.mascota, ['nombre', 'especie']);
    if (!/^\+[0-9]{8,15}$/.test(body.propietario.telefono)) falla(400, 'datos_invalidos', 'body/propietario/telefono must match pattern "^\\+[0-9]{8,15}$"');
    if (body.mascota.microchip && !/^[0-9]{15}$/.test(body.mascota.microchip)) falla(400, 'datos_invalidos', 'El microchip tiene 15 dígitos');
    let p = D.propietarios.find((y) => y.telefono === body.propietario.telefono);
    if (!p) { p = { id: uid(), nombre: body.propietario.nombre, telefono: body.propietario.telefono, email: body.propietario.email ?? null, acepta_promociones: false }; D.propietarios.push(p); }
    const m = { id: uid(), propietario_id: p.id, esterilizado: null, raza: null, sexo: null, nacimiento_estimado: null, microchip: null, alergias: null, ...body.mascota, creado_en: iso(ahora()) };
    if (m.microchip && D.mascotas.some((y) => y.microchip === m.microchip)) falla(409, 'duplicado', 'Ya existe un registro con esos datos');
    D.mascotas.push(m);
    const historia = 'H-' + String(D.pacientes.filter((y) => y.clinica_id === ctx.clinicaId).length + 1).padStart(5, '0');
    D.pacientes.push({ clinica_id: ctx.clinicaId, mascota_id: m.id, historia_numero: historia });
    D.consentimientos.push({ id: uid(), mascota_id: m.id, clinica_id: ctx.clinicaId, alcance: 'atencion', vigente_hasta: null, otorgado_en: iso(ahora()), revocado_en: null });
    auditar(ctx, 'crear', 'paciente', m.id, { historia });
    return [201, { mascotaId: m.id, propietarioId: p.id, historia }];
  });
  ruta('POST', '/api/pacientes/vincular', STAFF, ({ ctx, body }) => {
    if (!/^[A-Z0-9]{8}$/.test(body.codigo ?? '')) falla(400, 'datos_invalidos', 'El código tiene 8 caracteres');
    const c = D.codigos.find((y) => y.codigo === body.codigo);
    if (!c || c.usado_en || new Date(c.expira_en) < ahora()) falla(409, 'KV012', 'código inválido o vencido');
    c.usado_en = iso(ahora()); c.usado_por = ctx.clinicaId;
    if (!atiende(ctx.clinicaId, c.mascota_id)) D.pacientes.push({ clinica_id: ctx.clinicaId, mascota_id: c.mascota_id, historia_numero: 'H-' + String(D.pacientes.filter((y) => y.clinica_id === ctx.clinicaId).length + 1).padStart(5, '0') });
    D.consentimientos.push({ id: uid(), mascota_id: c.mascota_id, clinica_id: ctx.clinicaId, alcance: 'atencion', vigente_hasta: null, otorgado_en: iso(ahora()), revocado_en: null },
      { id: uid(), mascota_id: c.mascota_id, clinica_id: ctx.clinicaId, alcance: 'historial', vigente_hasta: iso(Date.now() + 24 * 3600e3), otorgado_en: iso(ahora()), revocado_en: null });
    auditar(ctx, 'vincular', 'paciente', c.mascota_id, { via: 'codigo_propietario' });
    return { mascotaId: c.mascota_id, historialVisibleHoras: 24 };
  });
  ruta('GET', '/api/pacientes/:id', soloLectura(...STAFF), ({ ctx, p }) => {
    const m = mascota(p.id);
    if (!m || !atiende(ctx.clinicaId, m.id)) falla(404, 'no_encontrado', 'Paciente no encontrado en su clínica');
    const pr = propietarioDe(m), pc = D.pacientes.find((y) => y.clinica_id === ctx.clinicaId && y.mascota_id === m.id);
    const actos = veClinico(ctx) ? actosVisibles(ctx, m.id).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).map((a) => ({
      id: a.id, tipo: a.tipo, motivo: a.motivo, contenido: a.contenido, indicaciones_propietario: a.indicaciones_propietario, firmado_en: a.firmado_en, creado_en: a.creado_en,
      propio: a.clinica_id === ctx.clinicaId, clinica: clinica(a.clinica_id)?.nombre ?? 'Otra clínica (compartido por el propietario)', autor: usuario(a.autor_id)?.nombre,
      adendas: D.adendas.filter((d) => d.acto_id === a.id).map((d) => ({ texto: d.texto, en: d.creado_en })) })) : [];
    const vacunas = vacunasVisibles(ctx, m.id).sort((a, b) => b.aplicada_en.localeCompare(a.aplicada_en)).map((v) => ({ id: v.id, vacuna: v.vacuna, lote: v.lote, aplicada_en: v.aplicada_en, proxima_en: v.proxima_en, propia: v.clinica_id === ctx.clinicaId }));
    const citas = D.citas.filter((c) => c.mascota_id === m.id && c.clinica_id === ctx.clinicaId && new Date(c.inicio) > Date.now() - 864e5).sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map(({ id, inicio, motivo, estado, origen }) => ({ id, inicio, motivo, estado, origen }));
    auditar(ctx, 'leer', 'historia', m.id);
    const servicios = D.ordenes.filter((o) => o.mascota_id === m.id && o.clinica_id === ctx.clinicaId && !['pendiente_pago', 'cancelada'].includes(o.estado)).sort((a, b) => b.creado_en.localeCompare(a.creado_en))
      .map((o) => ({ id: o.id, tipo: o.tipo, estado: o.estado, inicio: o.inicio, fin: o.fin, creado_en: o.creado_en, total_centavos: o.total_centavos, validado_en: o.validado_en,
        resultados: veClinico(ctx) ? o.resultados : null, detalle: o.items.map((i) => i.nombre).join(', ') }));
    return { mascota: { ...m, historia_numero: pc?.historia_numero, estado_paciente: pc?.estado ?? 'activo', trasladado_en: pc?.trasladado_en ?? null, propietario_nombre: pr.nombre, propietario_telefono: pr.telefono, propietario_email: pr.email }, actos, vacunas, citas, servicios };
  });

