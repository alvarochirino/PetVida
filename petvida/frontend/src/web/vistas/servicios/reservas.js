// Web · Servicios · Hospedaje, paseos y transporte.
Object.assign(CARGAS, {
  reservas: async () => { S.d.ordenes_reservas = (await api('GET', '/api/ordenes?tipo=hospedaje,paseo,transporte')).ordenes; }
});

Object.assign(VISTAS, {
  reservas() {
    const t = tabActiva('tabRes', 'todos'), l = S.d.ordenes_reservas.filter((o) => t === 'todos' || o.tipo === t);
    const vigentes = l.filter((o) => !['pendiente_pago', 'cancelada', 'finalizada'].includes(o.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const pasadas = l.filter((o) => !vigentes.includes(o));
    const etiquetaDia = (d) => (d === hoy() ? 'Hoy' : d === sumarDias(hoy(), 1) ? 'Mañana' : capital(diaCorto(d)));
    const dias = [...new Set(vigentes.map((o) => diaDe(o.inicio)))];
    const fila = (o) => `<div class="item">${icoServicio(o.tipo)}${avatar(o.mascota, 'chico')}<div class="grow"><b>${esc(o.mascota)}</b> <span class="small muted">· ${esc(o.items[0]?.nombre)} · ${esc(o.propietario)}</span><br>
      <span class="small">${o.tipo === 'hospedaje' ? `${fechaHora(o.inicio)} → ${fechaHora(o.fin)} · ${o.items[0]?.cantidad} noche(s)` : hora(o.inicio)} · ${bs(o.total_centavos)}${o.datos?.personal ? ` · <b>${esc(o.datos.personal)}</b>` : ''}</span>
      ${o.nota ? `<br><span class="small muted">“${esc(o.nota)}”</span>` : ''}${o.datos?.reporte ? `<br><span class="small">Reporte: ${esc(o.datos.reporte)}</span>` : ''}</div>${chip(ORDEN, o.estado)}${botonesOrden(o)}</div>`;
    return cabecera('Hospedaje, paseos y transporte', 'Reservas pagadas desde la app. La clínica confirma la disponibilidad, asigna al personal y registra el reporte del servicio.') +
      `<section class="panel">${filtroTabs('tabRes', [['todos', 'Todos'], ['hospedaje', 'Hospedaje'], ['paseo', 'Paseos'], ['transporte', 'Transporte']])}
        ${dias.length ? dias.map((d) => `<h3 style="margin:10px 0 4px">${etiquetaDia(d)}</h3><div class="lista">${vigentes.filter((o) => diaDe(o.inicio) === d).map(fila).join('')}</div>`).join('') : '<div class="vacio">Sin reservas próximas.</div>'}</section>
      ${pasadas.length ? `<section class="panel"><h3 style="margin-bottom:6px">Finalizadas, canceladas o sin pagar</h3><div class="lista">${pasadas.map(fila).join('')}</div></section>` : ''}`;
  }
});
