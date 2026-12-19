// Móvil · Análisis de laboratorio.
Object.assign(CARGAS, {
  laboratorio_app: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarCatalogo(), cargarOrdenes()]); }
});

Object.assign(APP_LISTO, {
  laboratorio_app: () => S.d.catalogoApp && S.d.misOrdenes
});

Object.assign(APP, {
  laboratorio_app() {
    const m = mascotaSel(), cat = catalogoPara('analisis', m);
    const mias = (S.d.misOrdenes ?? []).filter((o) => o.tipo === 'analisis' && o.estado !== 'cancelada');
    return `<span class="eyebrow">Mis análisis</span>${mias.length ? mias.map((o) => `<button class="tarjeta click" ${o.estado === 'resultado_listo' ? `data-a="informe-app" data-id="${o.id}"` : 'data-a="nada"'}><div class="row">${icoServicio('analisis')}<div class="grow"><b>${esc(o.items[0]?.nombre)} · ${esc(o.mascota)}</b><br><span class="small muted">Pedido ${fecha(o.creado_en)}${o.estado === 'solicitado' ? ' · lleve a su mascota a la clínica para tomar la muestra' : ''}</span></div>${chip(ORDEN, o.estado)}</div></button>`).join('') : '<span class="small muted">Todavía no pidió análisis.</span>'}
      <span class="eyebrow">Pedir un análisis para</span>${selectorMascota()}
      ${cat.map((c) => `<div class="tarjeta"><div class="row-between"><b>${esc(c.nombre)}</b><b class="num">${bs(c.precio_centavos)}</b></div><span class="small muted">Muestra: ${esc(c.detalle?.muestra ?? '—')}${c.detalle?.entrega ? ` · resultado en ${esc(c.detalle.entrega)}` : ''}</span>
        <button class="btn primario ancho" data-a="lab-pagar" data-id="${c.id}">Pagar y solicitar</button></div>`).join('') || '<div class="tarjeta"><span class="muted small">La clínica de esta mascota aún no ofrece análisis.</span></div>'}`;
  }
});
