// Móvil · Perfil del propietario.
Object.assign(CARGAS, {
  perfil: async () => { S.d.consentimientos = (await api('GET', '/api/app/consentimientos')).consentimientos; }
});

Object.assign(APP, {
  perfil() {
    const l = S.d.consentimientos;
    return `<div class="tarjeta"><div class="row">${avatar(S.yo.nombre)}<div><b>${esc(S.yo.nombre)}</b><br><span class="small muted">Ingresa con su celular y un código.</span></div></div></div>
      <span class="eyebrow">Quién puede ver a sus mascotas</span>${l.map((c) => `<div class="tarjeta"><div class="row-between"><b>${esc(c.mascota)}</b>${c.alcance === 'historial' ? chipLibre('Historial compartido', 'info') : chipLibre('Atención', 'acc')}</div>
        <span class="small">${esc(sinDemo(c.clinica))}${c.vigente_hasta ? ` · hasta ${fechaHora(c.vigente_hasta)}` : ''}</span>
        <div class="row"><button class="btn chico peligro" data-a="revocar" data-id="${c.id}">Revocar</button></div></div>`).join('')}
      <span class="eyebrow">Preferencias</span><div class="tarjeta"><label class="check"><input type="checkbox" data-cambio="promos" ${S.d.promos ? 'checked' : ''}> Recibir promociones y campañas de mis clínicas</label><span class="small muted">Los recordatorios de vacunas llegan siempre.</span></div>
      <button class="btn ancho" data-a="salir">${ico('salir')}Cerrar sesión</button>`;
  }
});
