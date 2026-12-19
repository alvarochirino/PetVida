// Móvil · Inicio: botón SOS, mascotas, dosis de hoy, consejos y atajos.
Object.assign(CARGAS, {
  inicio_app: async () => { await Promise.all([cargarMascotas(), cargarOrdenes(), cargarCatalogo(), cargarConsejos(), cargarTratamientos()]); }
});

Object.assign(APP, {
  inicio() {
    const ms = S.d.mascotas ?? [], nombre = S.yo.nombre.split(' ')[0];
    const atajos = [['pedir-rapido', 'Citas', 'agenda', 'si-agenda'], ['historial-rapido', 'Historial', 'historial', 'si-plan'], ['vacunas-rapido', 'Vacunas', 'jeringa', 'si-lab'], ['seguro', 'Seguro', 'escudo', 'si-plan'],
      ['tienda_app', 'Tienda', 'carrito', 'si-tienda'], ['teleconsulta', 'Teleconsulta', 'video', 'si-tele'], ['servicios_app', 'Servicios', 'casa', 'si-hotel'], ['laboratorio_app', 'Laboratorio', 'matraz', 'si-lab'],
      ['domicilio_app', 'A domicilio', 'maletin', 'si-dom'], ['urgencia-amb', 'Ambulancia', 'ambulancia', 'si-urg'], ['tratamiento_app', 'Tratamientos', 'pastilla', 'si-trat'], ['consejos_app', 'Consejos', 'bombilla', 'si-consejo']];
    const prox = (S.d.misOrdenes ?? []).filter((o) => ['confirmada', 'por_confirmar', 'en_curso'].includes(o.estado) && o.inicio).sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 2);
    const urg = (S.d.misOrdenes ?? []).find((o) => ['emergencia', 'ambulancia'].includes(o.tipo) && URGENCIA_ABIERTA.includes(o.estado));
    return `<div class="saludo"><div><h2>Hola, ${esc(nombre)} <span aria-hidden="true">🐾</span></h2><p class="muted small">¡Qué bueno verte!</p></div>${avatar(S.yo.nombre)}</div>
      ${urg ? `<button class="sos" data-a="app-ir" data-k="urgencia"><span class="anillo">${ico(SERVICIO[urg.tipo].ico)}</span><span class="grow"><b>${urg.tipo === 'ambulancia' ? 'Ambulancia' : 'Emergencia'} de ${esc(urg.mascota)}</b><span>${esc(ORDEN[urg.estado]?.[0] ?? '')} · ${esc(sinDemo(urg.clinica))} · toque para ver el seguimiento</span></span></button>`
        : `<button class="sos" data-a="app-ir" data-k="urgencia"><span class="anillo">${ico('sirena')}</span><span class="grow"><b>¿Emergencia?</b><span>Pida ayuda ahora: su veterinaria o una clínica 24 h. Se paga después.</span></span></button>`}
      <div class="row-between"><h3>Mis mascotas</h3></div>
      <div class="mis-mascotas">${ms.map((m) => `<button data-a="app-ir" data-k="historial" data-id="${m.id}">${carita(m.especie, m.nombre)}${esc(m.nombre)}<small>${esc(ESPECIE[m.especie])}</small></button>`).join('') || '<span class="muted small">Su veterinaria todavía no registró mascotas con este número.</span>'}</div>
      <button class="banner" data-a="pedir-rapido"><div><h3>¡Su salud, nuestra prioridad!</h3><p>Agende una cita fácil y rápido.</p></div><span class="ilu">${KAWAII.duo()}</span></button>
      ${bloqueDosisHoy()}
      <div class="atajos">${atajos.map(([k, t, i, c]) => `<button data-a="app-ir" data-k="${k}"><span class="servicio-ico ${c}">${ico(i)}</span>${t}</button>`).join('')}</div>
      ${bloqueConsejos()}
      ${prox.length ? `<h3>Próximamente</h3>${prox.map((o) => `<button class="tarjeta click" data-a="app-ir" data-k="actividad"><div class="row">${icoServicio(o.tipo)}<div class="grow"><b>${esc(o.items[0]?.nombre)}</b><br><span class="small muted">${esc(o.mascota ?? '')} · ${esc(capital(diaCorto(diaDe(o.inicio))))} ${hora(o.inicio)}</span></div>${chip(ORDEN, o.estado)}</div></button>`).join('')}` : ''}`;
  }
});
