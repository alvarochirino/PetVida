// Móvil · Mis mascotas.
Object.assign(CARGAS, {
  mascotas: async () => { await cargarMascotas(); }
});

Object.assign(APP, {
  mascotas() {
    return (S.d.mascotas ?? []).map((m) => `<button class="tarjeta click" data-a="app-ir" data-k="historial" data-id="${m.id}"><div class="row">${carita(m.especie, m.nombre)}<div class="grow"><b style="font-size:17px">${esc(m.nombre)}</b><br><span class="small muted">${esc(ESPECIE[m.especie])}${m.raza ? ' · ' + esc(m.raza) : ''}${edad(m.nacimiento_estimado) ? ' · ' + edad(m.nacimiento_estimado) : ''}</span></div><span class="muted">›</span></div>
      <div class="row">${m.clinicas.map((c) => chipLibre(sinDemo(c.nombre))).join('')}</div></button>`).join('') + `<button class="btn ancho" data-a="app-ir" data-k="compartir">${ico('compartir')}Compartir historial con otra veterinaria</button>
      <button class="btn ancho" data-a="app-ir" data-k="traslado_app">${ico('cambio')}Cambiar de veterinaria (con su historial)</button>`;
  }
});
