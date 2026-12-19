  // ------------------------------------------------------------------ servicios PetVida (equivalente a 003_servicios.sql)
  const TIPOS_S = ['teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte', 'domicilio', 'ambulancia', 'emergencia'];
  const URGENCIA_ABIERTA = ['alerta', 'recibida', 'en_atencion', 'solicitada', 'asignada', 'en_camino', 'en_sitio', 'trasladando'];
  const FLUJO = {
    teleconsulta: [['pendiente_pago', 'confirmada'], ['confirmada', 'en_curso'], ['en_curso', 'finalizada'], ['pendiente_pago', 'cancelada'], ['confirmada', 'cancelada']],
    plan: [['pendiente_pago', 'activa'], ['pendiente_pago', 'cancelada'], ['activa', 'cancelada']],
    analisis: [['pendiente_pago', 'solicitado'], ['solicitado', 'muestra_tomada'], ['muestra_tomada', 'en_proceso'], ['en_proceso', 'resultado_listo'], ['pendiente_pago', 'cancelada'], ['solicitado', 'cancelada']],
    producto: [['pendiente_pago', 'pagado'], ['pagado', 'preparando'], ['preparando', 'en_camino'], ['preparando', 'listo_retiro'], ['en_camino', 'entregado'], ['listo_retiro', 'entregado'], ['pendiente_pago', 'cancelada'], ['pagado', 'cancelada'], ['preparando', 'cancelada']],
    domicilio: [['pendiente_pago', 'por_confirmar'], ['por_confirmar', 'confirmada'], ['confirmada', 'en_camino'], ['en_camino', 'en_curso'], ['en_curso', 'finalizada'], ['pendiente_pago', 'cancelada'], ['por_confirmar', 'cancelada'], ['confirmada', 'cancelada']],
    ambulancia: [['solicitada', 'asignada'], ['asignada', 'en_camino'], ['en_camino', 'en_sitio'], ['en_sitio', 'trasladando'], ['en_sitio', 'finalizada'], ['trasladando', 'finalizada'], ['solicitada', 'cancelada'], ['asignada', 'cancelada']],
    emergencia: [['alerta', 'recibida'], ['recibida', 'en_atencion'], ['en_atencion', 'finalizada'], ['recibida', 'derivada'], ['en_atencion', 'derivada'], ['alerta', 'cancelada'], ['recibida', 'cancelada']],
    reserva: [['pendiente_pago', 'por_confirmar'], ['por_confirmar', 'confirmada'], ['confirmada', 'en_curso'], ['en_curso', 'finalizada'], ['pendiente_pago', 'cancelada'], ['por_confirmar', 'cancelada'], ['confirmada', 'cancelada']]
  };
  const flujoDe = (t) => FLUJO[['hospedaje', 'paseo', 'transporte'].includes(t) ? 'reserva' : t];
  function cambiarOrden(o, estado, viaWebhook = false) {
    if (o.estado === estado) return;
    if (!flujoDe(o.tipo).some(([a, b]) => a === o.estado && b === estado)) falla(409, 'KV020', `paso no permitido para ${o.tipo}: ${o.estado} -> ${estado}`);
    if (o.estado === 'pendiente_pago' && estado !== 'cancelada' && !viaWebhook) falla(409, 'KV021', 'la orden se activa sólo cuando el banco confirma el pago');
    if (o.tipo === 'producto' && estado === 'cancelada') o.items.forEach((i) => { const c = D.catalogo.find((x) => x.id === i.catalogo_id); if (c) c.stock += i.cantidad; });
    o.estado = estado; o.actualizado_en = iso(ahora());
  }
  function confirmarPago(pg, referencia) {
    Object.assign(pg, { estado: 'confirmado', referencia_proveedor: referencia, confirmado_en: iso(ahora()) });
    const o = D.ordenes.find((x) => x.id === pg.orden_id);
    if (o && o.estado === 'pendiente_pago') {
      cambiarOrden(o, { teleconsulta: 'confirmada', plan: 'activa', analisis: 'solicitado', producto: 'pagado' }[o.tipo] ?? 'por_confirmar', true);
      if (o.tipo === 'plan' && new Date(o.inicio) < ahora()) { o.inicio = iso(ahora()); o.fin = iso(masUnMes(Date.now())); }
      if (o.tipo === 'teleconsulta') o.datos.sala = 'https://meet.jit.si/PetVida-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    auditar({ clinicaId: pg.clinica_id, rol: 'proveedor_pagos', modo: 'normal' }, 'confirmar', 'pago', pg.id, { referencia, orden: pg.orden_id ?? null });
  }
  const masUnMes = (t) => { const d = new Date(t); d.setMonth(d.getMonth() + 1); return d.getTime(); };
  function crearOrden(ctx, b) {
    if (!ctx.propietarioId) falla(409, 'KV030', 'sólo propietarios');
    if (['emergencia', 'ambulancia'].includes(b.tipo)) falla(400, 'datos_invalidos', 'body/tipo must be equal to one of the allowed values');
    if (!TIPOS_S.includes(b.tipo)) falla(409, 'KV031', 'servicio desconocido');
    if (!b.mascota_id && b.tipo !== 'producto') falla(409, 'KV031', 'elija la mascota');
    if (b.mascota_id && !misMascotas(ctx).includes(b.mascota_id)) falla(409, 'KV010', 'mascota ajena');
    const consiente = D.consentimientos.some((c) => c.clinica_id === b.clinica_id && c.alcance === 'atencion' && !c.revocado_en && misMascotas(ctx).includes(c.mascota_id) && (!b.mascota_id || c.mascota_id === b.mascota_id));
    if (!consiente) falla(409, 'KV032', 'esa clínica no atiende a su mascota');
    if (!['piloto', 'activa'].includes(clinica(b.clinica_id)?.estado)) falla(409, 'KV033', 'la clínica no está recibiendo pedidos');
    if (!['qr', 'tarjeta', 'billetera', 'transferencia'].includes(b.medio)) falla(409, 'KV038', 'medio de pago no válido');
    let inicio = b.inicio ? iso(b.inicio) : null, fin = b.fin ? iso(b.fin) : null, noches = 1;
    if (['teleconsulta', 'hospedaje', 'paseo', 'transporte', 'domicilio'].includes(b.tipo)) {
      if (!inicio || new Date(inicio) <= ahora()) falla(409, 'KV036', 'elija una fecha y hora futuras');
      if (b.tipo === 'hospedaje') { if (!fin || fin <= inicio) falla(409, 'KV036', 'la salida debe ser posterior al ingreso'); noches = Math.max(1, Math.round((Date.parse(diaLP(fin)) - Date.parse(diaLP(inicio))) / 864e5)); }
      else fin = iso(Date.parse(inicio) + (b.tipo === 'teleconsulta' ? 30 : 60) * 6e4);
    } else if (b.tipo === 'plan') {
      const vig = D.ordenes.filter((o) => o.mascota_id === b.mascota_id && o.tipo === 'plan' && o.estado === 'activa' && new Date(o.fin) > ahora()).map((o) => o.fin).sort().at(-1);
      inicio = vig ?? iso(ahora()); fin = iso(masUnMes(Date.parse(inicio)));
    } else { inicio = null; fin = null; }
    if (b.tipo === 'producto') {
      if (!['delivery', 'retiro'].includes(b.entrega)) falla(409, 'KV037', 'elija delivery o retiro en la clínica');
      if (b.entrega === 'delivery' && String(b.direccion ?? '').trim().length < 5) falla(409, 'KV037', 'indique la dirección de entrega');
    }
    if (b.tipo === 'domicilio' && String(b.direccion ?? '').trim().length < 5) falla(409, 'KV037', 'indique la dirección de la visita');
    const items = [];
    for (const it of b.items ?? []) {
      const c = D.catalogo.find((x) => x.id === it.catalogo_id && x.clinica_id === b.clinica_id && x.tipo === b.tipo && x.activo);
      if (!c) falla(409, 'KV034', 'un producto o servicio no está disponible');
      const cant = it.cantidad ?? 1;
      if (cant < 1 || cant > 20) falla(409, 'KV034', 'cantidad entre 1 y 20');
      if (b.tipo === 'producto') { if (c.stock < cant) falla(409, 'KV035', `sin stock suficiente de ${c.nombre}`); }
      else if (cant !== 1) falla(409, 'KV034', 'un servicio por orden');
      items.push({ c, cantidad: b.tipo === 'hospedaje' ? noches : cant });
    }
    if (!items.length) falla(409, 'KV034', 'la orden está vacía');
    if (b.tipo !== 'producto' && items.length > 1) falla(409, 'KV034', 'un servicio por orden');
    if (new Set(items.map((i) => i.c.id)).size !== items.length) falla(409, 'KV034', 'un producto repetido; ajuste la cantidad');
    if (b.tipo === 'producto') items.forEach((i) => { i.c.stock -= i.cantidad; });
    const total = items.reduce((a, i) => a + i.c.precio_centavos * i.cantidad, 0);
    const o = { id: uid(), clinica_id: b.clinica_id, propietario_id: ctx.propietarioId, mascota_id: b.mascota_id ?? null, tipo: b.tipo, estado: 'pendiente_pago', inicio, fin,
      entrega: b.tipo === 'producto' ? b.entrega : null, direccion: (b.tipo === 'producto' && b.entrega === 'delivery') || b.tipo === 'domicilio' ? b.direccion.trim() : null, nota: b.nota?.trim() || null, total_centavos: total,
      datos: {}, resultados: null, validado_por: null, validado_en: null, creado_en: iso(ahora()), actualizado_en: iso(ahora()),
      items: items.map((i) => ({ catalogo_id: i.c.id, nombre: i.c.nombre, cantidad: i.cantidad, precio_centavos: i.c.precio_centavos })) };
    D.ordenes.push(o);
    const pg = { id: uid(), clinica_id: b.clinica_id, mascota_id: b.mascota_id ?? null, concepto: ('App · ' + o.items.map((i) => i.nombre).join(', ')).slice(0, 200), monto_centavos: total, medio: b.medio,
      origen: 'app', orden_id: o.id, estado: 'pendiente', beneficiario: null, referencia_proveedor: null, confirmado_en: null, factura_numero: null, creado_en: iso(ahora()), vence_en: iso(Date.now() + 15 * 6e4) };
    D.pagos.push(pg);
    auditar({ ...ctx, clinicaId: b.clinica_id }, 'crear', 'orden', o.id, { tipo: b.tipo, total_centavos: total, medio: b.medio });
    return { o, pg };
  }
  const vistaOrden = (o, ctx) => {
    const m = mascota(o.mascota_id), p = D.propietarios.find((x) => x.id === o.propietario_id), pg = D.pagos.filter((x) => x.orden_id === o.id).at(-1);
    return { id: o.id, tipo: o.tipo, estado: o.estado, inicio: o.inicio, fin: o.fin, entrega: o.entrega, direccion: o.direccion, nota: o.nota, total_centavos: o.total_centavos,
      datos: JSON.parse(JSON.stringify(o.datos)), resultados: o.resultados, validado_en: o.validado_en, creado_en: o.creado_en, actualizado_en: o.actualizado_en, clinica_id: o.clinica_id, mascota_id: o.mascota_id,
      mascota: m?.nombre ?? null, especie: m?.especie ?? null, propietario: p.nombre, telefono: p.telefono, clinica: clinica(o.clinica_id).nombre,
      validado_por: ctx.rol === 'propietario' ? null : usuario(o.validado_por)?.nombre ?? null, items: o.items.map((i) => ({ ...i })),
      pago: pg ? { id: pg.id, estado: pg.estado, medio: pg.medio, vence_en: pg.vence_en, referencia: pg.referencia_proveedor } : null };
  };
