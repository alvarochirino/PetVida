// Móvil · Plan de bienestar y seguro PetVida.
Object.assign(CARGAS, {
  seguro: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarCatalogo(), cargarOrdenes()]); }
});

Object.assign(APP_LISTO, {
  seguro: () => S.d.catalogoApp && S.d.misOrdenes
});

Object.assign(APP, {
  seguro() {
    const m = mascotaSel(), cat = catalogoPara('plan', m).filter((c) => !(/canino/i.test(c.nombre) && m.especie !== 'canino') && !(/felino/i.test(c.nombre) && m.especie !== 'felino'));
    const actual = (S.d.misOrdenes ?? []).filter((o) => o.tipo === 'plan' && o.mascota_id === m?.id && o.estado === 'activa').sort((a, b) => String(b.fin).localeCompare(String(a.fin)))[0];
    return `<span class="eyebrow">Mascota</span>${selectorMascota()}
      ${actual ? `<div class="tarjeta" style="border-color:var(--s-plan)"><div class="row">${icoServicio('plan')}<div class="grow"><b>${esc(actual.items[0]?.nombre)}</b><br><span class="small muted">Vigente hasta ${fecha(actual.fin)}</span></div>${chip(PLAN, estadoPlan(actual))}</div>
        ${estadoPlan(actual) === 'por_vencer' ? '<span class="small">Renueve antes del vencimiento: el nuevo mes empieza cuando termina el actual.</span>' : ''}</div>` : ''}
      <div class="banner" style="cursor:default;background:linear-gradient(120deg,#D9ECFF,#E9DBFF 60%,#FFE3EE)"><div><h3>Tranquilidad hoy y siempre</h3><p>Consultas, vacunas y descuentos con un pago mensual.</p></div><span class="ilu">${KAWAII.duo()}</span></div>
      <button class="tarjeta click" data-a="app-ir" data-k="polizas_app"><div class="row"><span class="servicio-ico si-viaje">${ico('avion')}</span><div class="grow"><b>¿Tiene un seguro externo o de viaje?</b><br><span class="small muted">Regístrelo: la clínica verá si cubre la atención en el departamento donde esté.</span></div><span class="muted">›</span></div></button>
      ${cat.map((p) => `<div class="tarjeta"><div class="row-between"><b style="font-size:16px">${esc(p.nombre)}</b><span><b class="num">${bs(p.precio_centavos)}</b><span class="small muted">/mes</span></span></div>
        <div class="stack" style="gap:5px">${(p.detalle?.coberturas ?? []).map((c) => `<div class="cobertura">${ico('check')}${esc(c)}</div>`).join('')}</div>
        <button class="btn ${actual?.items[0]?.catalogo_id === p.id ? '' : 'primario'} ancho" data-a="plan-pagar" data-id="${p.id}">${actual?.items[0]?.catalogo_id === p.id ? 'Renovar un mes' : 'Afiliar ahora'}</button></div>`).join('') || '<div class="tarjeta"><span class="muted small">La clínica de esta mascota aún no ofrece planes.</span></div>'}`;
  }
});
