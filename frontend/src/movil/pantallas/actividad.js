// Móvil · Actividad: órdenes, pagos y avisos.
Object.assign(CARGAS, {
  actividad: async () => {
    await Promise.all([cargarMascotas(), cargarOrdenes()]);
    const cs = await Promise.all(S.d.mascotas.map((m) => api('GET', `/api/app/mascotas/${m.id}/carnet`)));
    S.d.misCitas = cs.flatMap((c) => c.citas.map((x) => ({ ...x, mascota: c.mascota.nombre })));
    S.d.actividad = true;
  }
});

Object.assign(APP, {
  actividad() {
    const ords = (S.d.misOrdenes ?? []).filter((o) => o.estado !== 'cancelada');
    const citas = (S.d.misCitas ?? []).filter((c) => new Date(c.inicio) > Date.now() - 864e5 && c.estado !== 'cancelada');
    const items = [...ords.map((o) => ({ en: o.inicio ?? o.creado_en, html: `<div class="tarjeta"><div class="row">${icoServicio(o.tipo)}<div class="grow"><b>${esc(o.items.map((i) => (i.cantidad > 1 ? `${i.cantidad} × ` : '') + i.nombre).join(', '))}</b><br>
        <span class="small muted">${esc(o.mascota ?? 'Pedido de tienda')} · ${o.tipo === 'plan' ? `hasta ${fecha(o.fin)}` : o.inicio ? fechaHora(o.inicio) : fechaHora(o.creado_en)} · ${bs(o.total_centavos)}</span></div>${o.tipo === 'plan' ? chip(PLAN, estadoPlan(o)) : chip(ORDEN, o.estado)}</div>
        ${o.datos?.personal ? `<span class="small">Le atiende: <b>${esc(o.datos.personal)}</b></span>` : ''}${o.datos?.reporte ? `<div class="indicacion">${esc(o.datos.reporte)}</div>` : ''}
        ${o.datos?.sala ? `<a class="btn primario chico" href="${esc(o.datos.sala)}" target="_blank" rel="noopener">${ico('video')}Entrar a la videollamada</a>` : ''}
        ${o.estado === 'resultado_listo' ? `<button class="btn chico" data-a="informe-app" data-id="${o.id}">Ver resultados</button>` : ''}
        ${o.estado === 'pendiente_pago' ? `<div class="row"><span class="small muted">Pago pendiente</span><button class="btn chico peligro" data-a="cancelar-orden" data-id="${o.id}">Cancelar</button></div>` : ''}</div>` })),
      ...citas.map((c) => ({ en: c.inicio, html: `<div class="tarjeta"><div class="row"><span class="servicio-ico si-agenda">${ico('agenda')}</span><div class="grow"><b>Cita · ${esc(c.mascota)}</b><br><span class="small muted">${esc(capital(diaCorto(diaDe(c.inicio))))} ${hora(c.inicio)} · ${esc(c.motivo)}</span></div>${chip(CITA, c.estado)}</div></div>` }))]
      .sort((a, b) => String(b.en).localeCompare(String(a.en)));
    return items.map((i) => i.html).join('') || '<div class="vacio">Sin actividad todavía.</div>';
  }
});
