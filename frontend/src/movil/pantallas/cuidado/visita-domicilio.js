// Móvil · Cuidado · Visita a domicilio.
Object.assign(CARGAS, {
  domicilio_app: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarCatalogo(), cargarOrdenes()]); S.d.dom ??= { dia: sumarDias(hoy(), 1), hora: '10:00', direccion: '', nota: '' }; }
});

Object.assign(APP_LISTO, {
  domicilio_app: () => S.d.dom && S.d.catalogoApp && S.d.misOrdenes
});

Object.assign(APP, {
  domicilio_app() {
    const m = mascotaSel(), cat = catalogoPara('domicilio', m), d = S.d.dom, item = cat.find((c) => c.id === d.item) ?? cat[0];
    const mias = (S.d.misOrdenes ?? []).filter((o) => o.tipo === 'domicilio' && o.estado !== 'cancelada');
    const dias = Array.from({ length: 8 }, (_, i) => sumarDias(hoy(), i + 1));
    const horas = ['08:00', '09:00', '10:00', '11:00', '15:00', '16:00', '17:00', '18:00'];
    return `${mias.length ? `<span class="eyebrow">Mis visitas</span>${mias.map((o) => `<div class="tarjeta"><div class="row">${icoServicio('domicilio')}<div class="grow"><b>${esc(o.items[0]?.nombre)} · ${esc(o.mascota)}</b><br><span class="small muted">${fechaHora(o.inicio)} · ${esc(o.direccion ?? '')}${o.datos?.personal ? ' · ' + esc(o.datos.personal) : ''}</span></div>${chip(ORDEN, o.estado)}</div>${o.datos?.reporte ? `<div class="indicacion">${esc(o.datos.reporte)}</div>` : ''}</div>`).join('')}` : ''}
      <div class="banner" style="cursor:default"><div><h3>Su veterinaria va a casa</h3><p>Ideal para gatos, mascotas mayores o con miedo al viaje.</p></div><span class="ilu">${KAWAII.duo()}</span></div>
      <span class="eyebrow">¿Para quién?</span>${selectorMascota()}
      ${cat.length ? `${cat.map((c) => `<button class="tarjeta click" data-a="dom-item" data-id="${c.id}" style="${item?.id === c.id ? 'border-color:var(--green)' : ''}"><div class="row-between"><b>${esc(c.nombre)}</b><b class="num">${bs(c.precio_centavos)}</b></div>${c.descripcion ? `<span class="small muted">${esc(c.descripcion)}</span>` : ''}</button>`).join('')}
        <span class="eyebrow">Día</span><div class="horas">${dias.map((x) => `<button class="${d.dia === x ? 'on' : ''}" data-a="dom-dia" data-k="${x}">${esc(diaCorto(x).replace(/ de \w+$/, ''))}</button>`).join('')}</div>
        <span class="eyebrow">Hora</span><div class="horas">${horas.map((h) => `<button class="${d.hora === h ? 'on' : ''}" data-a="dom-hora" data-k="${h}">${h}</button>`).join('')}</div>
        <label class="campo">Dirección de la visita<input id="dom-dir" value="${esc(d.direccion)}" placeholder="Calle, número, edificio y referencia"></label>
        <label class="campo">Indicaciones (opcional)<textarea id="dom-nota" maxlength="500" placeholder="Timbre, mascotas que se esconden…">${esc(d.nota)}</textarea></label>
        <button class="btn primario ancho" data-a="dom-pagar" data-id="${item.id}">Reservar y pagar ${bs(item.precio_centavos)}</button><p class="small muted">La clínica confirma la visita y le avisa cuando el equipo va en camino.</p>`
        : '<div class="tarjeta"><span class="muted small">La clínica de esta mascota aún no ofrece visitas a domicilio.</span></div>'}`;
  }
});
