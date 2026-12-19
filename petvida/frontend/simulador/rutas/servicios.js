  const STAFF_S = soloLectura(...STAFF);
  ruta('GET', '/api/panel', STAFF_S, ({ ctx }) => {
    const cl = ctx.clinicaId; if (!cl) return null;
    const hoyI = inicioDiaLP(diaLP()), mes = inicioDiaLP(diaLP().slice(0, 8) + '01');
    const mesAnt = (() => { const d = new Date(diaLP().slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return inicioDiaLP(d.toISOString().slice(0, 10)); })();
    const ci = D.citas.filter((c) => c.clinica_id === cl && new Date(c.inicio) >= hoyI && new Date(c.inicio) < hoyI + 864e5);
    const pac = D.pacientes.filter((p) => p.clinica_id === cl);
    const caja = ['admin_clinica', 'finanzas', 'recepcion'].includes(ctx.rol);
    const ing = (a, b) => D.pagos.filter((p) => p.clinica_id === cl && ['confirmado', 'conciliado'].includes(p.estado) && new Date(p.creado_en) >= a && new Date(p.creado_en) < b).reduce((s, p) => s + p.monto_centavos, 0);
    const ords = D.ordenes.filter((o) => o.clinica_id === cl), activas = (o) => !['pendiente_pago', 'cancelada'].includes(o.estado), en90 = (t) => Date.now() - Date.parse(t) < 90 * 864e5;
    const meses = Array.from({ length: 8 }, (_, i) => { const d = new Date(diaLP().slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - (7 - i)); return d.toISOString().slice(0, 7); });
    const vend = {}; ords.filter((o) => o.tipo === 'producto' && activas(o)).forEach((o) => o.items.forEach((i) => { vend[i.nombre] = (vend[i.nombre] ?? 0) + i.cantidad; }));
    const actos = D.actos.filter((a) => a.clinica_id === cl);
    return {
      citas_hoy: ci.filter((c) => c.estado !== 'cancelada').length, citas_confirmadas_hoy: ci.filter((c) => ['confirmada', 'en_sala', 'atendida'].includes(c.estado)).length,
      pacientes: pac.filter((p) => (p.estado ?? 'activo') === 'activo').length, pacientes_semana: pac.filter((p) => Date.now() - Date.parse(p.creado_en ?? 0) < 7 * 864e5).length,
      nuevos_mes: pac.filter((p) => new Date(p.creado_en) >= mes).length, nuevos_mes_anterior: pac.filter((p) => new Date(p.creado_en) >= mesAnt && new Date(p.creado_en) < mes).length,
      ingresos_mes: caja ? ing(mes, Infinity) : null, ingresos_mes_anterior: caja ? ing(mesAnt, mes) : null,
      atendidos_por_mes: meses.map((m) => ({ mes: m, n: actos.filter((a) => a.firmado_en && diaLP(a.creado_en).slice(0, 7) === m).length })),
      servicios_90d: { Consultas: actos.filter((a) => ['consulta', 'control'].includes(a.tipo) && en90(a.creado_en)).length, Vacunas: D.vacunaciones.filter((v) => v.clinica_id === cl && en90(v.creado_en)).length,
        Laboratorio: ords.filter((o) => o.tipo === 'analisis' && activas(o) && en90(o.creado_en)).length, 'Cirugías': actos.filter((a) => a.tipo === 'cirugia' && en90(a.creado_en)).length,
        Teleconsultas: ords.filter((o) => o.tipo === 'teleconsulta' && activas(o) && en90(o.creado_en)).length, Tienda: ords.filter((o) => o.tipo === 'producto' && activas(o) && en90(o.creado_en)).length,
        'Hospedaje y paseos': ords.filter((o) => ['hospedaje', 'paseo', 'transporte'].includes(o.tipo) && activas(o) && en90(o.creado_en)).length,
        Urgencias: ords.filter((o) => ['emergencia', 'ambulancia'].includes(o.tipo) && o.estado !== 'cancelada' && en90(o.creado_en)).length,
        'A domicilio': ords.filter((o) => o.tipo === 'domicilio' && activas(o) && en90(o.creado_en)).length },
      mas_vendidos: Object.entries(vend).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([nombre, cantidad]) => ({ nombre, cantidad })),
      ultimos_atendidos: actos.filter((a) => a.firmado_en).sort((a, b) => b.firmado_en.localeCompare(a.firmado_en)).slice(0, 5).map((a) => { const m = mascota(a.mascota_id); return { mascota_id: m.id, nombre: m.nombre, especie: m.especie, tipo: a.tipo, en: a.firmado_en }; }),
      planes_activos: ords.filter((o) => o.tipo === 'plan' && o.estado === 'activa' && new Date(o.fin) > ahora()).length,
      tratamientos_activos: D.tratamientos.filter((t) => t.clinica_id === cl && t.estado === 'activo').length,
      pendientes: { emergencias: ords.filter((o) => ['emergencia', 'ambulancia'].includes(o.tipo) && URGENCIA_ABIERTA.includes(o.estado)).length,
        domicilio: ords.filter((o) => o.tipo === 'domicilio' && o.estado === 'por_confirmar').length,
        tratamientos: D.dosis.filter((d) => { const t = D.tratamientos.find((x) => x.id === d.tratamiento_id); return t.clinica_id === cl && t.estado === 'activo' && d.estado === 'programada' && d.lugar !== 'casa' && new Date(d.programada_para) < hoyI + 864e5; }).length,
        traspasos: D.traspasos.filter((t) => t.destino_id === cl && t.estado === 'solicitado').length,
        teleconsultas: ords.filter((o) => o.tipo === 'teleconsulta' && o.estado === 'confirmada').length, laboratorio: ords.filter((o) => o.tipo === 'analisis' && ['solicitado', 'muestra_tomada', 'en_proceso'].includes(o.estado)).length,
        pedidos: ords.filter((o) => o.tipo === 'producto' && ['pagado', 'preparando', 'en_camino', 'listo_retiro'].includes(o.estado)).length, reservas: ords.filter((o) => ['hospedaje', 'paseo', 'transporte'].includes(o.tipo) && o.estado === 'por_confirmar').length },
      recordatorios: D.recordatorios.filter((r) => r.clinica_id === cl && r.estado === 'programado').sort((a, b) => a.programado_para.localeCompare(b.programado_para)).slice(0, 5).map((r) => ({ programado_para: r.programado_para, tipo: r.tipo, mascota: mascota(r.mascota_id).nombre })),
      renovaciones: ords.filter((o) => o.tipo === 'plan' && o.estado === 'activa' && new Date(o.fin) > ahora() && new Date(o.fin) - Date.now() < 10 * 864e5).sort((a, b) => a.fin.localeCompare(b.fin)).slice(0, 5).map((o) => ({ fin: o.fin, mascota: mascota(o.mascota_id).nombre }))
    };
  });
  ruta('GET', '/api/catalogo', STAFF_S, ({ ctx, query }) => ({ catalogo: D.catalogo.filter((c) => c.clinica_id === ctx.clinicaId && (!query.get('tipo') || c.tipo === query.get('tipo')))
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre)).map((c) => ({ ...c, detalle: { ...c.detalle } })) }));
  ruta('POST', '/api/catalogo', ['admin_clinica'], ({ ctx, body: b }) => {
    req(b, ['tipo', 'nombre', 'precio_centavos']); largo(b.nombre, 2, 120, 'nombre');
    if (!TIPOS_S.includes(b.tipo)) falla(400, 'datos_invalidos', 'Tipo no válido');
    if (!Number.isInteger(b.precio_centavos) || b.precio_centavos < 1) falla(400, 'datos_invalidos', 'Precio no válido');
    if ((b.tipo === 'producto') !== (b.stock !== undefined)) falla(400, 'datos_invalidos', 'Sólo los productos llevan stock, y lo requieren');
    const c = { id: uid(), clinica_id: ctx.clinicaId, tipo: b.tipo, nombre: b.nombre, descripcion: b.descripcion ?? null, categoria: b.categoria ?? null, precio_centavos: b.precio_centavos,
      periodo: b.periodo ?? (b.tipo === 'plan' ? 'mensual' : b.tipo === 'hospedaje' ? 'noche' : 'unico'), stock: b.tipo === 'producto' ? b.stock : null, detalle: b.detalle ?? {}, activo: true, creado_en: iso(ahora()) };
    D.catalogo.push(c); auditar(ctx, 'crear', 'catalogo', c.id, { tipo: c.tipo, precio_centavos: c.precio_centavos });
    return [201, { id: c.id }];
  });
  ruta('PATCH', '/api/catalogo/:id', ['admin_clinica'], ({ ctx, p, body: b }) => {
    const c = D.catalogo.find((x) => x.id === p.id && x.clinica_id === ctx.clinicaId); if (!c) falla(404, 'no_encontrado', 'Elemento del catálogo no encontrado');
    if (b.precio_centavos !== undefined && (!Number.isInteger(b.precio_centavos) || b.precio_centavos < 1)) falla(400, 'datos_invalidos', 'Precio no válido');
    if (b.stock !== undefined && (!Number.isInteger(b.stock) || b.stock < 0)) falla(400, 'datos_invalidos', 'Stock no válido');
    for (const k of ['nombre', 'descripcion', 'categoria', 'precio_centavos', 'detalle', 'activo']) if (b[k] !== undefined) c[k] = b[k];
    if (b.stock !== undefined && c.tipo === 'producto') c.stock = b.stock;
    auditar(ctx, 'actualizar', 'catalogo', c.id, b);
    return { ok: true };
  });
  ruta('GET', '/api/ordenes', STAFF_S, ({ ctx, query }) => {
    vencerPagos();
    const tipos = String(query.get('tipo') ?? '').split(',').filter((t) => TIPOS_S.includes(t)), mid = query.get('mascota_id');
    const l = D.ordenes.filter((o) => o.clinica_id === ctx.clinicaId && (!tipos.length || tipos.includes(o.tipo)) && (!mid || o.mascota_id === mid))
      .sort((a, b) => String(b.inicio ?? b.creado_en).localeCompare(String(a.inicio ?? a.creado_en))).map((o) => vistaOrden(o, ctx));
    if (!veClinico(ctx)) l.forEach((o) => { o.resultados = o.resultados ? 'reservado' : null; });
    return { ordenes: l };
  });
  ruta('PATCH', '/api/ordenes/:id', STAFF, ({ ctx, p, body: b }) => {
    if (b.triage !== undefined && !['rojo', 'naranja', 'amarillo', 'verde'].includes(b.triage)) falla(400, 'datos_invalidos', 'Triaje no válido');
    if (b.triage !== undefined && !CLINICO.includes(ctx.rol)) falla(403, 'sin_permiso', 'El triaje lo define el equipo clínico');
    const o = D.ordenes.find((x) => x.id === p.id && x.clinica_id === ctx.clinicaId); if (!o) falla(404, 'no_encontrado', 'Orden no encontrada');
    if (b.resultados !== undefined) {
      if (o.tipo !== 'analisis') falla(409, 'KV023', 'sólo los análisis llevan resultados');
      if (!CLINICO.includes(ctx.rol)) falla(409, 'KV023', 'sólo veterinarios o administración registran resultados');
      if (o.estado === 'resultado_listo') falla(409, 'KV024', 'resultados validados; no se modifican');
    }
    const nuevosRes = b.resultados ?? o.resultados;
    if (b.estado === 'resultado_listo' && o.estado !== 'resultado_listo' && !(nuevosRes ?? []).length) falla(409, 'KV025', 'cargue los resultados antes de validarlos');
    if (b.estado) cambiarOrden(o, b.estado);
    if (b.resultados !== undefined) o.resultados = b.resultados;
    if (b.estado === 'resultado_listo') { o.validado_por = ctx.usuarioId; o.validado_en = iso(ahora()); }
    if (b.personal !== undefined) o.datos.personal = b.personal;
    if (b.reporte !== undefined) o.datos.reporte = b.reporte;
    if (b.unidad !== undefined) o.datos.unidad = b.unidad;
    if (b.eta_min !== undefined) o.datos.eta_min = b.eta_min;
    if (b.triage !== undefined) o.datos.triage = b.triage;
    auditar(ctx, b.estado ? 'estado_' + b.estado : 'actualizar', 'orden', o.id, { resultados: !!b.resultados });
    const pl = b.estado && AVISOS[o.tipo]?.[b.estado];
    if (pl) { const m = mascota(o.mascota_id), pr = D.propietarios.find((x) => x.id === o.propietario_id); notificar(pr.telefono, 'urgencia', 'PetVida: ' + pl({ mascota: m.nombre, clinica: clinica(o.clinica_id).nombre.replace(' (demostración)', ''), eta: o.datos.eta_min, unidad: o.datos.unidad })); }
    return { ok: true, estado: o.estado };
  });
  ruta('GET', '/api/app/catalogo', ['propietario'], ({ ctx, query }) => {
    const mias = new Set(D.consentimientos.filter((c) => misMascotas(ctx).includes(c.mascota_id) && !c.revocado_en).map((c) => c.clinica_id));
    return { catalogo: D.catalogo.filter((c) => c.activo && mias.has(c.clinica_id) && ['piloto', 'activa'].includes(clinica(c.clinica_id).estado) && (!query.get('tipo') || c.tipo === query.get('tipo')))
      .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.precio_centavos - b.precio_centavos)
      .map((c) => ({ id: c.id, clinica_id: c.clinica_id, clinica: clinica(c.clinica_id).nombre, tipo: c.tipo, nombre: c.nombre, descripcion: c.descripcion, categoria: c.categoria, precio_centavos: c.precio_centavos, periodo: c.periodo, disponible: c.tipo === 'producto' ? c.stock > 0 : null, detalle: { ...c.detalle } })) };
  });
  ruta('POST', '/api/app/ordenes', ['propietario'], ({ ctx, body }) => {
    req(body, ['clinica_id', 'tipo', 'items', 'medio']);
    const { o, pg } = crearOrden(ctx, body);
    return [201, { ordenId: o.id, pagoId: pg.id, total_centavos: o.total_centavos, vence_en: pg.vence_en }];
  });
  ruta('GET', '/api/app/ordenes', ['propietario'], ({ ctx, query }) => {
    vencerPagos();
    const tipos = String(query.get('tipo') ?? '').split(',').filter((t) => TIPOS_S.includes(t));
    return { ordenes: D.ordenes.filter((o) => o.propietario_id === ctx.propietarioId && (!tipos.length || tipos.includes(o.tipo))).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).map((o) => {
      const v = vistaOrden(o, ctx); if (o.estado !== 'resultado_listo') v.resultados = null; if (!['confirmada', 'en_curso'].includes(o.estado)) delete v.datos.sala; delete v.telefono; return v; }) };
  });
  ruta('POST', '/api/app/ordenes/:id/cancelar', ['propietario'], ({ ctx, p }) => {
    const o = D.ordenes.find((x) => x.id === p.id && x.propietario_id === ctx.propietarioId); if (!o) falla(409, 'KV026', 'orden no encontrada');
    if (['emergencia', 'ambulancia'].includes(o.tipo)) {
      if (!['alerta', 'solicitada'].includes(o.estado)) falla(409, 'KV026', 'la clínica ya está atendiendo la urgencia; llámela para cancelar');
      cambiarOrden(o, 'cancelada'); auditar({ ...ctx, clinicaId: o.clinica_id }, 'cancelar', 'orden', o.id); return { ok: true };
    }
    if (o.estado !== 'pendiente_pago') falla(409, 'KV026', 'la orden ya fue pagada; pida la cancelación a su clínica');
    cambiarOrden(o, 'cancelada');
    D.pagos.filter((g) => g.orden_id === o.id && g.estado === 'pendiente').forEach((g) => { g.estado = 'rechazado'; });
    auditar({ ...ctx, clinicaId: o.clinica_id }, 'cancelar', 'orden', o.id);
    return { ok: true };
  });

