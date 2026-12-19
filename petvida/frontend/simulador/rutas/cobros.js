  // ---- cobros
  ruta('POST', '/api/pagos', CAJA, ({ ctx, body }) => {
    req(body, ['concepto', 'monto_centavos', 'medio']); largo(body.concepto, 2, 200, 'concepto');
    if (!Number.isInteger(body.monto_centavos) || body.monto_centavos < 1) falla(400, 'datos_invalidos', 'Monto no válido');
    if (!['qr', 'efectivo', 'tarjeta'].includes(body.medio)) falla(400, 'datos_invalidos', 'Medio de pago no válido');
    const estado = body.medio === 'qr' ? 'pendiente' : 'confirmado';
    const pg = { id: uid(), clinica_id: ctx.clinicaId, mascota_id: body.mascota_id ?? null, concepto: body.concepto, monto_centavos: body.monto_centavos, medio: body.medio, estado,
      beneficiario: null, referencia_proveedor: null, confirmado_en: estado === 'confirmado' ? iso(ahora()) : null, factura_numero: null, creado_en: iso(ahora()), vence_en: iso(Date.now() + 15 * 6e4) };
    D.pagos.push(pg); auditar(ctx, 'crear', 'pago', pg.id, { medio: pg.medio, monto_centavos: pg.monto_centavos });
    return [201, { id: pg.id, estado: pg.estado, vence_en: pg.vence_en, referenciaCobro: estado === 'pendiente' ? pg.id : undefined }];
  });
  ruta('GET', '/api/pagos', CAJA, ({ ctx, query }) => {
    vencerPagos();
    const f = query.get('fecha') || diaLP(), a = inicioDiaLP(f), b = a + 864e5;
    const pagos = D.pagos.filter((x) => x.clinica_id === ctx.clinicaId && new Date(x.creado_en) >= a && new Date(x.creado_en) < b).sort((x, y) => y.creado_en.localeCompare(x.creado_en))
      .map(({ id, concepto, monto_centavos, medio, origen = 'caja', orden_id = null, estado, beneficiario, referencia_proveedor, confirmado_en, factura_numero, creado_en }) => ({ id, concepto, monto_centavos, medio, origen, orden_id, estado, beneficiario, referencia_proveedor, confirmado_en, factura_numero, creado_en }));
    const total = (e) => pagos.filter((x) => e.includes(x.estado)).reduce((s, x) => s + x.monto_centavos, 0);
    return { pagos, totales: { cobrado_centavos: total(['confirmado', 'conciliado']), pendiente_centavos: total(['pendiente']) } };
  });
  ruta('POST', '/api/pagos/:id/conciliar', ['admin_clinica', 'finanzas'], ({ ctx, p }) => {
    const pg = D.pagos.find((y) => y.id === p.id && y.clinica_id === ctx.clinicaId);
    if (!pg) falla(404, 'no_encontrado', 'Pago no encontrado');
    if (pg.estado !== 'confirmado') falla(409, 'KV006', `transición de pago no permitida: ${pg.estado} -> conciliado`);
    pg.estado = 'conciliado'; auditar(ctx, 'conciliar', 'pago', pg.id);
    return { ok: true };
  });

