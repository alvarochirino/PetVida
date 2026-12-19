// Móvil · Teleconsulta: horario y pago.
Object.assign(CARGAS, {
  teleconsulta: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarCatalogo(), cargarOrdenes()]); S.d.tele ??= { dia: hoy(), hora: null }; }
});

Object.assign(APP_LISTO, {
  teleconsulta: () => S.d.tele && S.d.catalogoApp && S.d.misOrdenes
});

Object.assign(APP, {
  teleconsulta() {
    const m = mascotaSel(), cat = catalogoPara('teleconsulta', m), t = (S.d.tele ??= { dia: hoy(), hora: null });
    const mias = (S.d.misOrdenes ?? []).filter((o) => o.tipo === 'teleconsulta' && ['confirmada', 'en_curso'].includes(o.estado));
    const dias = Array.from({ length: 4 }, (_, i) => sumarDias(hoy(), i));
    const ahora = Date.now();
    const horas = ['09:00', '10:00', '11:00', '12:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'].filter((h) => Date.parse(enLaPaz(t.dia, h)) > ahora + 30 * 6e4);
    return `${mias.map((o) => `<div class="tarjeta" style="border-color:var(--s-tele)"><div class="row">${icoServicio('teleconsulta')}<div class="grow"><b>${esc(o.mascota)} · ${esc(capital(diaCorto(diaDe(o.inicio))))} ${hora(o.inicio)}</b><br><span class="small muted">${esc(sinDemo(o.clinica))}</span></div>${chip(ORDEN, o.estado)}</div>
        ${o.datos?.sala ? `<a class="btn primario ancho" href="${esc(o.datos.sala)}" target="_blank" rel="noopener">${ico('video')}Entrar a la videollamada</a>` : ''}</div>`).join('')}
      <div class="tarjeta"><b>Atención profesional sin salir de casa</b><span class="small muted">Elija la mascota, el día y la hora. La sala de video se habilita cuando el pago se confirma.</span></div>
      <span class="eyebrow">¿Para quién?</span>${selectorMascota()}
      ${cat.length ? `${cat.map((c) => `<div class="tarjeta"><div class="row-between"><b>${esc(c.nombre)}</b><b class="num">${bs(c.precio_centavos)}</b></div>${c.descripcion ? `<span class="small muted">${esc(c.descripcion)}</span>` : ''}</div>`).join('')}
        <span class="eyebrow">Día</span><div class="horas">${dias.map((d) => `<button class="${t.dia === d ? 'on' : ''}" data-a="tele-dia" data-k="${d}">${d === hoy() ? 'Hoy' : esc(diaCorto(d).replace(/ de \w+$/, ''))}</button>`).join('')}</div>
        <span class="eyebrow">Hora</span><div class="horas">${horas.map((h) => `<button class="${t.hora === h ? 'on' : ''}" data-a="tele-hora" data-k="${h}">${h}</button>`).join('') || '<span class="small muted">Sin horarios hoy; elija otro día.</span>'}</div>
        <label class="campo">Cuéntenos qué le pasa (opcional)<textarea id="tele-nota" maxlength="500">${esc(t.nota ?? '')}</textarea></label>
        <button class="btn primario ancho" data-a="tele-pagar" ${t.hora && horas.includes(t.hora) ? '' : 'disabled'}>Agendar y pagar</button>` : '<div class="tarjeta"><span class="muted small">La clínica de esta mascota aún no ofrece teleconsulta.</span></div>'}`;
  }
});
