// Móvil · Hospedaje, paseos y transporte.
Object.assign(CARGAS, {
  servicios_app: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarCatalogo(), cargarOrdenes()]); S.d.reserva ??= { tipo: 'hospedaje', dia: sumarDias(hoy(), 1), hasta: sumarDias(hoy(), 3), hora: '09:00' }; }
});

Object.assign(APP_LISTO, {
  servicios_app: () => S.d.reserva && S.d.catalogoApp && S.d.misOrdenes
});

Object.assign(APP, {
  servicios_app() {
    const m = mascotaSel(), r = (S.d.reserva ??= { tipo: 'hospedaje', dia: sumarDias(hoy(), 1), hasta: sumarDias(hoy(), 3), hora: '09:00' }), cat = catalogoPara(r.tipo, m);
    const item = cat.find((c) => c.id === r.item) ?? cat[0];
    const mias = (S.d.misOrdenes ?? []).filter((o) => ['hospedaje', 'paseo', 'transporte'].includes(o.tipo) && !['cancelada'].includes(o.estado));
    const noches = Math.max(1, Math.round((Date.parse(r.hasta) - Date.parse(r.dia)) / 864e5));
    return `${mias.length ? `<span class="eyebrow">Mis reservas</span>${mias.map((o) => `<div class="tarjeta"><div class="row">${icoServicio(o.tipo)}<div class="grow"><b>${esc(o.items[0]?.nombre)} · ${esc(o.mascota)}</b><br><span class="small muted">${o.tipo === 'hospedaje' ? `${fecha(o.inicio)} → ${fecha(o.fin)}` : fechaHora(o.inicio)}${o.datos?.personal ? ' · ' + esc(o.datos.personal) : ''}</span></div>${chip(ORDEN, o.estado)}</div>${o.datos?.reporte ? `<div class="indicacion">${esc(o.datos.reporte)}</div>` : ''}</div>`).join('')}` : ''}
      <div class="segmentos" role="radiogroup" style="width:100%">${[['hospedaje', 'Hospedaje'], ['paseo', 'Paseo'], ['transporte', 'Transporte']].map(([k, t]) => `<button style="flex:1" class="${r.tipo === k ? 'on' : ''}" data-a="reserva-tipo" data-k="${k}">${t}</button>`).join('')}</div>
      <span class="eyebrow">Mascota</span>${selectorMascota()}
      ${item ? `<div class="tarjeta"><div class="row-between"><b>${esc(item.nombre)}</b><span><b class="num">${bs(item.precio_centavos)}</b><span class="small muted">${r.tipo === 'hospedaje' ? '/noche' : ''}</span></span></div>${item.descripcion ? `<span class="small muted">${esc(item.descripcion)}</span>` : ''}</div>
        <div class="form-grid"><label class="campo">${r.tipo === 'hospedaje' ? 'Ingreso' : 'Día'}<input type="date" data-cambio="reserva-dia" value="${r.dia}" min="${sumarDias(hoy(), 1)}"></label>
          ${r.tipo === 'hospedaje' ? `<label class="campo">Salida<input type="date" data-cambio="reserva-hasta" value="${r.hasta}" min="${sumarDias(r.dia, 1)}"></label>` : `<label class="campo">Hora<select data-cambio="reserva-hora">${['08:00', '09:00', '10:00', '11:00', '15:00', '16:00', '17:00'].map((h) => `<option ${r.hora === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>`}</div>
        <label class="campo">Indicaciones (opcional)<textarea id="reserva-nota" maxlength="500" placeholder="Alimentación, medicación, carácter…">${esc(r.nota ?? '')}</textarea></label>
        <div class="recibo"><div class="fila"><span>${r.tipo === 'hospedaje' ? `${noches} noche(s)` : '1 servicio'}</span><b class="num">${bs(item.precio_centavos * (r.tipo === 'hospedaje' ? noches : 1))}</b></div></div>
        <button class="btn primario ancho" data-a="reserva-pagar" data-id="${item.id}">Reservar y pagar</button><p class="small muted">La clínica confirma la disponibilidad y le asigna personal. Si no puede atenderle, le devuelve el pago.</p>`
        : '<div class="tarjeta"><span class="muted small">La clínica de esta mascota aún no ofrece este servicio.</span></div>'}`;
  }
});
