  // ---- seguros externos y reclamos
  const ve_poliza = (ctx, po) => (ctx.rol === 'propietario' ? po.propietario_id === ctx.propietarioId : (esStaff(ctx) && (atiende(ctx.clinicaId, po.mascota_id) || conHistorial(ctx.clinicaId, po.mascota_id))));
  function cobertura(ctx, po) {
    const dep = clinica(ctx.clinicaId)?.departamento ?? null, hoyD = diaLP(), motivos = [];
    const usado = D.reclamos.filter((r) => r.poliza_id === po.id && ['autorizado', 'pagado'].includes(r.estado)).reduce((a, r) => a + r.monto_centavos, 0);
    if (!po.activa) motivos.push('La póliza fue dada de baja por el titular');
    if (hoyD < po.vigente_desde || hoyD > po.vigente_hasta) motivos.push(`Fuera de vigencia (${po.vigente_desde} a ${po.vigente_hasta})`);
    if (po.departamentos.length && (!dep || !po.departamentos.includes(dep))) motivos.push(`No cubre atenciones en ${dep ?? 'el departamento de la clínica (sin registrar)'}`);
    if (usado >= po.tope_centavos) motivos.push('Tope de cobertura agotado');
    return { cubre: !motivos.length, motivos, departamento: dep, disponible_centavos: Math.max(0, po.tope_centavos - usado), deducible_centavos: po.deducible_centavos };
  }
  const vistaReclamo = (r) => { const po = D.polizas.find((x) => x.id === r.poliza_id); return { ...r, mascota: mascota(r.mascota_id).nombre, aseguradora: po.aseguradora, numero: po.numero, clinica: clinica(r.clinica_id)?.nombre ?? null }; };
  ruta('GET', '/api/polizas', STAFF_S, ({ ctx, query }) => {
    const mid = query.get('mascota_id');
    const polizas = D.polizas.filter((po) => ve_poliza(ctx, po) && (!mid || po.mascota_id === mid)).sort((a, b) => b.activa - a.activa || b.vigente_hasta.localeCompare(a.vigente_hasta))
      .map((po) => { const m = mascota(po.mascota_id); return { ...po, mascota: m.nombre, especie: m.especie, propietario: propietarioDe(m).nombre, cobertura: cobertura(ctx, po) }; });
    return { polizas, reclamos: D.reclamos.filter((r) => r.clinica_id === ctx.clinicaId && (!mid || r.mascota_id === mid)).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).map(vistaReclamo) };
  });
  ruta('POST', '/api/reclamos', STAFF, ({ ctx, body: b }) => {
    req(b, ['poliza_id', 'descripcion', 'monto_centavos']); largo(b.descripcion, 3, 500, 'descripcion');
    if (!Number.isInteger(b.monto_centavos) || b.monto_centavos < 1) falla(400, 'datos_invalidos', 'Monto no válido');
    const po = D.polizas.find((x) => x.id === b.poliza_id); if (!po || !ve_poliza(ctx, po)) falla(409, 'KV064', 'póliza no encontrada');
    const cob = cobertura(ctx, po);
    if (!cob.cubre) falla(409, 'KV060', `la póliza no cubre esta atención: ${cob.motivos[0]}`);
    if (b.monto_centavos > cob.disponible_centavos) falla(409, 'KV062', 'el monto supera el saldo disponible de la póliza');
    const r = { id: uid(), poliza_id: po.id, clinica_id: ctx.clinicaId, mascota_id: po.mascota_id, orden_id: b.orden_id ?? null, descripcion: b.descripcion.trim(), monto_centavos: b.monto_centavos,
      estado: 'presentado', autorizacion: null, nota: null, creado_por: ctx.usuarioId, creado_en: iso(ahora()), actualizado_en: iso(ahora()) };
    D.reclamos.push(r); auditar(ctx, 'crear', 'reclamo', r.id, { monto_centavos: r.monto_centavos });
    return [201, { id: r.id }];
  });
  function estadoReclamo(ctx, id, b) {
    const r = D.reclamos.find((x) => x.id === id && x.clinica_id === ctx.clinicaId); if (!r) falla(409, 'KV064', 'reclamo no encontrado');
    if (![['presentado', 'autorizado'], ['presentado', 'rechazado'], ['autorizado', 'pagado']].some(([a, c]) => a === r.estado && c === b.estado)) falla(409, 'KV065', `paso no permitido: ${r.estado} -> ${b.estado}`);
    if (b.estado === 'autorizado') {
      if (String(b.autorizacion ?? '').trim().length < 3) falla(409, 'KV063', 'registre el número de autorización de la aseguradora');
      const po = D.polizas.find((x) => x.id === r.poliza_id), usado = D.reclamos.filter((x) => x.poliza_id === po.id && ['autorizado', 'pagado'].includes(x.estado)).reduce((a, x) => a + x.monto_centavos, 0);
      if (usado + r.monto_centavos > po.tope_centavos) falla(409, 'KV062', 'el monto supera el saldo disponible de la póliza');
    }
    Object.assign(r, { estado: b.estado, autorizacion: b.autorizacion?.trim() || r.autorizacion, nota: b.nota?.trim() || r.nota, actualizado_en: iso(ahora()) });
    auditar(ctx, 'estado_' + b.estado, 'reclamo', r.id, { autorizacion: b.autorizacion ?? null });
    return { ok: true };
  }
  ruta('POST', '/api/reclamos/:id/estado', ['admin_clinica', 'recepcion', 'finanzas'], ({ ctx, p, body }) => {
    if (!['autorizado', 'rechazado', 'pagado'].includes(body.estado)) falla(400, 'datos_invalidos', 'body/estado must be equal to one of the allowed values');
    return estadoReclamo(ctx, p.id, body);
  });
  ruta('GET', '/api/app/polizas', ['propietario'], ({ ctx }) => {
    const mias = D.polizas.filter((po) => po.propietario_id === ctx.propietarioId);
    return { polizas: mias.sort((a, b) => b.activa - a.activa || b.vigente_hasta.localeCompare(a.vigente_hasta)).map((po) => ({ ...po, mascota: mascota(po.mascota_id).nombre })),
      reclamos: D.reclamos.filter((r) => mias.some((po) => po.id === r.poliza_id)).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).map(vistaReclamo) };
  });
  function registrarPoliza(ctx, b) {
    if (!misMascotas(ctx).includes(b.mascota_id)) falla(403, 'sin_permiso', 'Operación no permitida para su clínica o rol');
    largo(b.aseguradora, 2, 120, 'aseguradora'); largo(b.numero, 2, 60, 'numero');
    if (!['viaje', 'salud', 'accidentes'].includes(b.tipo)) falla(400, 'datos_invalidos', 'body/tipo must be equal to one of the allowed values');
    if (!Number.isInteger(b.tope_centavos) || b.tope_centavos < 1) falla(400, 'datos_invalidos', 'Tope no válido');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.vigente_desde ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(b.vigente_hasta ?? '')) falla(400, 'datos_invalidos', 'Fechas de vigencia no válidas');
    if (b.vigente_hasta < b.vigente_desde) falla(400, 'datos_invalidos', 'La vigencia termina antes de empezar');
    if ((b.departamentos ?? []).some((d) => !DEPTOS.includes(d))) falla(400, 'datos_invalidos', 'Departamento no válido');
    const po = { id: uid(), mascota_id: b.mascota_id, propietario_id: ctx.propietarioId, aseguradora: b.aseguradora.trim(), numero: b.numero.trim(), tipo: b.tipo, coberturas: b.coberturas ?? [],
      tope_centavos: b.tope_centavos, deducible_centavos: b.deducible_centavos ?? 0, vigente_desde: b.vigente_desde, vigente_hasta: b.vigente_hasta, departamentos: [...new Set(b.departamentos ?? [])],
      telefono_asistencia: b.telefono_asistencia?.trim() || null, activa: true, creado_en: iso(ahora()) };
    D.polizas.push(po); return po;
  }
  ruta('POST', '/api/app/polizas', ['propietario'], ({ ctx, body }) => { req(body, ['mascota_id', 'aseguradora', 'numero', 'tipo', 'tope_centavos', 'vigente_desde', 'vigente_hasta']); return [201, { id: registrarPoliza(ctx, body).id }]; });
  ruta('POST', '/api/app/polizas/:id/baja', ['propietario'], ({ ctx, p }) => {
    const po = D.polizas.find((x) => x.id === p.id && x.propietario_id === ctx.propietarioId && x.activa); if (!po) falla(404, 'no_encontrado', 'Póliza no encontrada');
    po.activa = false; return { ok: true };
  });

