// Móvil · Acciones de la app: mascotas, citas, teleconsulta, tienda, carrito, pagos, compartir.
Object.assign(A, {
  'mascota-sel': (d) => { S.d.mascotaSel = d.id; render(); },
  'app-dia': (d) => { guardarPedido(); S.d.pedir.dia = d.k; render(); },
  'app-hora': (d) => { guardarPedido(); S.d.pedir.hora = d.k; render(); },
  'tele-dia': (d) => { S.d.tele.dia = d.k; S.d.tele.hora = null; render(); },
  'tele-hora': (d) => { S.d.tele.hora = d.k; render(); },
  'tele-pagar': () => {
    const m = mascotaSel(), c = catalogoPara('teleconsulta', m)[0], t = S.d.tele;
    abrirPago({ tipo: 'teleconsulta', clinica_id: c.clinica_id, mascota_id: m.id, items: [{ catalogo_id: c.id, cantidad: 1, nombre: c.nombre, precio: c.precio_centavos }],
      inicio: enLaPaz(t.dia, t.hora), nota: t.nota, titulo: `Teleconsulta para ${m.nombre}`, detalle: `${capital(diaCorto(t.dia))} a las ${t.hora} · ${sinDemo(c.clinica)}`, volver: 'teleconsulta' });
  },
  'tienda-cat': (d) => { S.d.catTienda = d.k; render(); },
  'carrito-mas': (d) => {
    const p = S.d.catalogoApp.find((x) => x.id === d.id);
    if (S.d.carrito && S.d.carrito.clinica_id !== p.clinica_id) return aviso('El carrito tiene productos de otra clínica; complete esa compra primero', true);
    S.d.carrito ??= { clinica_id: p.clinica_id, items: {}, entrega: 'delivery', direccion: '' };
    S.d.carrito.items[p.id] = Math.min(20, (S.d.carrito.items[p.id] ?? 0) + 1); render();
  },
  'carrito-menos': (d) => {
    const c = S.d.carrito; if (!c) return;
    c.items[d.id] = (c.items[d.id] ?? 0) - 1; if (c.items[d.id] <= 0) delete c.items[d.id];
    if (!Object.keys(c.items).length) S.d.carrito = null; render();
  },
  entrega: (d) => { S.d.carrito.entrega = d.k; render(); },
  'carrito-pagar': () => {
    const c = S.d.carrito;
    if (c.entrega === 'delivery' && (c.direccion ?? '').trim().length < 5) { aviso('Escriba la dirección de entrega', true); S.enfocar = '#carrito-dir'; return render(); }
    const items = Object.entries(c.items).map(([id, n]) => { const p = S.d.catalogoApp.find((x) => x.id === id); return { catalogo_id: id, cantidad: n, nombre: p.nombre, precio: p.precio_centavos, clinica: p.clinica }; });
    abrirPago({ tipo: 'producto', clinica_id: c.clinica_id, items, entrega: c.entrega, direccion: c.direccion, titulo: 'Compra en la tienda', detalle: `${c.entrega === 'delivery' ? 'Delivery a ' + c.direccion : 'Retiro en la clínica'} · ${sinDemo(items[0]?.clinica)}`, volver: 'carrito' });
  },
  'plan-pagar': (d) => {
    const m = mascotaSel(), p = S.d.catalogoApp.find((x) => x.id === d.id);
    abrirPago({ tipo: 'plan', clinica_id: p.clinica_id, mascota_id: m.id, items: [{ catalogo_id: p.id, cantidad: 1, nombre: `${p.nombre} (1 mes)`, precio: p.precio_centavos }], titulo: `${p.nombre} para ${m.nombre}`, detalle: sinDemo(p.clinica), volver: 'seguro' });
  },
  'lab-pagar': (d) => {
    const m = mascotaSel(), p = S.d.catalogoApp.find((x) => x.id === d.id);
    abrirPago({ tipo: 'analisis', clinica_id: p.clinica_id, mascota_id: m.id, items: [{ catalogo_id: p.id, cantidad: 1, nombre: p.nombre, precio: p.precio_centavos }], titulo: `${p.nombre} para ${m.nombre}`, detalle: `Muestra: ${p.detalle?.muestra ?? '—'} · ${sinDemo(p.clinica)}`, volver: 'laboratorio_app' });
  },
  'reserva-tipo': (d) => { S.d.reserva.tipo = d.k; render(); },
  'reserva-pagar': (d) => {
    const m = mascotaSel(), r = S.d.reserva, p = S.d.catalogoApp.find((x) => x.id === d.id);
    const hosp = r.tipo === 'hospedaje', noches = Math.max(1, Math.round((Date.parse(r.hasta) - Date.parse(r.dia)) / 864e5));
    if (hosp && r.hasta <= r.dia) return aviso('La salida debe ser posterior al ingreso', true);
    abrirPago({ tipo: r.tipo, clinica_id: p.clinica_id, mascota_id: m.id, items: [{ catalogo_id: p.id, cantidad: hosp ? noches : 1, nombre: p.nombre, precio: p.precio_centavos }],
      inicio: enLaPaz(r.dia, hosp ? '09:00' : r.hora), fin: hosp ? enLaPaz(r.hasta, '09:00') : undefined, nota: r.nota, titulo: `${p.nombre} · ${m.nombre}`,
      detalle: hosp ? `${fecha(r.dia)} → ${fecha(r.hasta)} · ${noches} noche(s)` : `${capital(diaCorto(r.dia))} a las ${r.hora}`, volver: 'servicios_app' });
  },
  'medio-app': (d) => { S.d.checkout.medio = d.k; render(); },
  'confirmar-pago': async () => {
    const k = S.d.checkout;
    const cuerpo = { clinica_id: k.clinica_id, tipo: k.tipo, items: k.items.map((i) => ({ catalogo_id: i.catalogo_id, ...(k.tipo === 'producto' ? { cantidad: i.cantidad } : {}) })), medio: k.medio,
      ...(k.mascota_id ? { mascota_id: k.mascota_id } : {}), ...(k.inicio ? { inicio: k.inicio } : {}), ...(k.fin ? { fin: k.fin } : {}),
      ...(k.entrega ? { entrega: k.entrega } : {}), ...(k.direccion ? { direccion: k.direccion } : {}), ...(k.nota ? { nota: k.nota } : {}) };
    const r = await hacer(() => api('POST', '/api/app/ordenes', cuerpo));
    if (!r) return;
    S.d.pago = { ordenId: r.ordenId, pagoId: r.pagoId, total: r.total_centavos, vence: r.vence_en, medio: k.medio, estado: 'pendiente_pago' };
    if (k.tipo === 'producto') S.d.carrito = null;
    S.d.catalogoApp = null; await cargarCatalogo(); render();
  },
  'simular-pasarela': async () => {
    const r = await hacer(() => api('POST', '/api/demo/aviso-banco', { pago_id: S.d.pago.pagoId }));
    if (!r) return;
    await cargarOrdenes();
    const o = S.d.misOrdenes.find((x) => x.id === S.d.pago.ordenId);
    Object.assign(S.d.pago, { estado: o?.estado ?? 'confirmado', orden: o });
    notificar('PetVida · Pago confirmado', `Recibimos ${bs(S.d.pago.total)} (${MEDIO[S.d.pago.medio]}). Referencia ${r.referencia}.`);
  },
  'cancelar-orden': async (d) => {
    if (await hacer(() => api('POST', `/api/app/ordenes/${d.id}/cancelar`), 'Compra cancelada')) { S.d.pago = null; S.d.checkout = null; S.d.catalogoApp = null; ir('app', 'actividad'); }
  },
  'informe-app': (d) => { const o = S.d.misOrdenes.find((x) => x.id === d.id); S.cajon = { k: 'informe', titulo: 'Resultados de laboratorio', orden: o }; render(); },
  'app-cancelar': async (d) => { if (await hacer(() => api('POST', `/api/app/citas/${d.id}/cancelar`), 'Cita cancelada')) recargar(); },
  'app-compartir': (d) => { S.d.codigo = null; generarCodigo(d.id); },
  'generar-codigo': (d) => generarCodigo(d.id),
  revocar: async (d) => { if (await hacer(() => api('POST', `/api/app/consentimientos/${d.id}/revocar`), 'Autorización revocada')) recargar(); }
});

function guardarPedido() { const f = $('form[data-f="app-cita"]'); if (f) Object.assign(S.d.pedir, { form: Object.fromEntries(new FormData(f)) }); }

async function generarCodigo(id) {
  const r = await hacer(() => api('POST', `/api/app/mascotas/${id}/compartir`));
  if (r) { S.d.codigo = { ...r, mascotaId: id }; ir('app', 'compartir', id); }
}
