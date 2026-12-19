  // ---- herramientas de demostración
  ruta('GET', '/api/demo/mensajes', null, () => ({ notificador: 'log', mensajes: D.mensajes.slice(-30).reverse() }));
  ruta('POST', '/api/demo/aviso-banco', ['admin_clinica', 'recepcion', 'finanzas', 'propietario'], ({ ctx, body }) => {
    vencerPagos();
    const pg = D.pagos.find((y) => y.id === body.pago_id && (ctx.rol === 'propietario' ? D.ordenes.some((o) => o.id === y.orden_id && o.propietario_id === ctx.propietarioId) : y.clinica_id === ctx.clinicaId));
    if (!pg) falla(404, 'no_encontrado', 'Pago no encontrado');
    const referencia = 'BNB-DEMO-' + Date.now().toString(36).toUpperCase();
    if (pg.estado !== 'pendiente') { if (pg.referencia_proveedor) return { ok: true, resultado: 'repetido', referencia: pg.referencia_proveedor }; falla(409, 'estado_' + pg.estado, `El banco no pudo confirmar: estado_${pg.estado}`); }
    confirmarPago(pg, referencia);
    return { ok: true, resultado: 'confirmado', referencia };
  });

