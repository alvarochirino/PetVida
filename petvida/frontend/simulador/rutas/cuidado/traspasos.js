  // ---- traspasos
  const vistaTraspaso = (t, ctx) => { const m = mascota(t.mascota_id), pr = propietarioDe(m), co = clinica(t.origen_id), cd = clinica(t.destino_id);
    return { id: t.id, mascota_id: m.id, mascota: m.nombre, especie: m.especie, raza: m.raza, propietario: pr.nombre, telefono: pr.telefono, origen: co?.nombre ?? null, destino: cd.nombre,
      destino_departamento: cd.departamento ?? null, entrante: t.destino_id === ctx.clinicaId, modo: t.modo, estado: t.estado, motivo: t.motivo, nota_clinica: t.nota_clinica, creado_en: t.creado_en, resuelto_en: t.resuelto_en,
      actos: D.actos.filter((a) => a.mascota_id === m.id && a.firmado_en).length, vacunas: D.vacunaciones.filter((v) => v.mascota_id === m.id).length }; };
  ruta('GET', '/api/traspasos', STAFF, ({ ctx }) => ({ traspasos: D.traspasos.filter((t) => t.destino_id === ctx.clinicaId || (t.origen_id === ctx.clinicaId && t.estado === 'aceptado'))
    .sort((a, b) => (b.estado === 'solicitado') - (a.estado === 'solicitado') || b.creado_en.localeCompare(a.creado_en)).map((t) => vistaTraspaso(t, ctx)) }));
  ruta('POST', '/api/traspasos/:id/resolver', ['admin_clinica', 'veterinario', 'recepcion'], ({ ctx, p, body }) => {
    if (typeof body.aceptar !== 'boolean') falla(400, 'datos_invalidos', "body must have required property 'aceptar'");
    const t = D.traspasos.find((x) => x.id === p.id && x.destino_id === ctx.clinicaId);
    if (!t || t.estado !== 'solicitado') falla(409, 'KV053', 'solicitud no encontrada o ya resuelta');
    Object.assign(t, { estado: body.aceptar ? 'aceptado' : 'rechazado', resuelto_en: iso(ahora()), resuelto_por: ctx.usuarioId, nota_clinica: body.nota?.trim() || null });
    if (body.aceptar) {
      vincularPaciente(t.destino_id, t.mascota_id);
      D.consentimientos.filter((c) => c.mascota_id === t.mascota_id && c.clinica_id === t.destino_id && !c.revocado_en).forEach((c) => { c.revocado_en = iso(ahora()); });
      consentir(t.mascota_id, t.destino_id, 'atencion'); consentir(t.mascota_id, t.destino_id, 'historial');
      if (t.modo === 'trasladar') {
        D.consentimientos.filter((c) => c.mascota_id === t.mascota_id && c.clinica_id === t.origen_id && !c.revocado_en).forEach((c) => { c.revocado_en = iso(ahora()); });
        Object.assign(D.pacientes.find((y) => y.clinica_id === t.origen_id && y.mascota_id === t.mascota_id) ?? {}, { estado: 'trasladado', trasladado_en: iso(ahora()), trasladado_a: t.destino_id });
        D.recordatorios.filter((r) => r.mascota_id === t.mascota_id && r.clinica_id === t.origen_id && r.estado === 'programado').forEach((r) => { r.estado = 'cancelado'; });
      }
    }
    auditar(ctx, body.aceptar ? 'aceptar' : 'rechazar', 'traspaso', t.id, { modo: t.modo, mascota: t.mascota_id });
    const m = mascota(t.mascota_id), cl = sinDemoS(clinica(t.destino_id).nombre);
    notificar(propietarioDe(m).telefono, 'traspaso', body.aceptar ? `PetVida: ${cl} aceptó a ${m.nombre} como paciente y ya tiene su historial.` : `PetVida: ${cl} no pudo aceptar a ${m.nombre} como paciente.${body.nota ? ' ' + body.nota : ''}`);
    return { ok: true, mascotaId: m.id };
  });
  ruta('GET', '/api/app/traspasos', ['propietario'], ({ ctx }) => ({ traspasos: D.traspasos.filter((t) => t.propietario_id === ctx.propietarioId).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).map((t) => {
    const v = vistaTraspaso(t, ctx); delete v.telefono; delete v.propietario; delete v.entrante; delete v.actos; delete v.vacunas; return v; }) }));
  function solicitarTraspaso(ctx, b) {
    if (!misMascotas(ctx).includes(b.mascota_id)) falla(409, 'KV010', 'mascota ajena');
    if (!['trasladar', 'agregar'].includes(b.modo)) falla(400, 'datos_invalidos', 'body/modo must be equal to one of the allowed values');
    const cd = clinica(b.destino_id);
    if (!cd || !['piloto', 'activa'].includes(cd.estado) || cd.en_directorio === false) falla(409, 'KV050', 'esa clínica no está recibiendo pacientes por PetVida');
    if (consiente(cd.id, b.mascota_id) && atiendeActivo(cd.id, b.mascota_id)) falla(409, 'KV050', 'esa clínica ya atiende a su mascota');
    if (b.modo === 'trasladar' && !D.consentimientos.some((c) => c.mascota_id === b.mascota_id && c.clinica_id === b.origen_id && c.alcance === 'atencion' && !c.revocado_en)) falla(409, 'KV052', 'elija la clínica actual de la que se traslada');
    if (D.traspasos.some((t) => t.mascota_id === b.mascota_id && t.estado === 'solicitado')) falla(409, 'KV051', 'ya hay un traspaso pendiente para esta mascota');
    const t = { id: uid(), mascota_id: b.mascota_id, propietario_id: ctx.propietarioId, origen_id: b.modo === 'trasladar' ? b.origen_id : null, destino_id: cd.id, modo: b.modo,
      motivo: String(b.motivo ?? '').trim().slice(0, 500) || null, estado: 'solicitado', nota_clinica: null, creado_en: iso(ahora()), resuelto_en: null, resuelto_por: null };
    D.traspasos.push(t); auditar({ ...ctx, clinicaId: cd.id }, 'solicitar', 'traspaso', t.id, { modo: t.modo });
    return t;
  }
  ruta('POST', '/api/app/traspasos', ['propietario'], ({ ctx, body }) => { req(body, ['mascota_id', 'destino_id', 'modo']); const t = solicitarTraspaso(ctx, body); return [201, { id: t.id, mensaje: 'La clínica revisará la solicitud' }]; });
  ruta('POST', '/api/app/traspasos/:id/cancelar', ['propietario'], ({ ctx, p }) => {
    const t = D.traspasos.find((x) => x.id === p.id && x.propietario_id === ctx.propietarioId && x.estado === 'solicitado'); if (!t) falla(409, 'KV053', 'solicitud no encontrada o ya resuelta');
    Object.assign(t, { estado: 'cancelado', resuelto_en: iso(ahora()) }); return { ok: true };
  });

