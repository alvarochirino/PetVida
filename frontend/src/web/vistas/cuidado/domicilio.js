// Web · Cuidado · Visitas a domicilio.
Object.assign(CARGAS, {
  domicilio: async () => { S.d.ordenes_domicilio = (await api('GET', '/api/ordenes?tipo=domicilio')).ordenes; }
});

Object.assign(VISTAS, {
  domicilio() {
    const l = S.d.ordenes_domicilio, vigentes = l.filter((o) => !['pendiente_pago', 'cancelada', 'finalizada'].includes(o.estado)).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const pasadas = l.filter((o) => !vigentes.includes(o));
    const fila = (o) => `<div class="item">${icoServicio('domicilio')}${carita(o.especie, o.mascota, 'chico')}<div class="grow"><b>${esc(o.mascota)}</b> <span class="small muted">· ${esc(o.items[0]?.nombre)} · ${esc(o.propietario)} · <span class="num">${esc(o.telefono ?? '')}</span></span><br>
      <span class="small"><b>${esc(capital(diaCorto(diaDe(o.inicio))))} ${hora(o.inicio)}</b> · ${ico('pin')} ${esc(o.direccion ?? '')} · ${bs(o.total_centavos)} ${pagoOrden(o)}</span>
      ${o.nota ? `<br><span class="small muted">“${esc(o.nota)}”</span>` : ''}${o.datos?.personal ? `<br><span class="small">Equipo: <b>${esc(o.datos.personal)}</b></span>` : ''}${o.datos?.reporte ? `<br><span class="small">Reporte: ${esc(o.datos.reporte)}</span>` : ''}</div>
      ${chip(ORDEN, o.estado)}${o.direccion ? mapa(o.direccion) : ''}${botonesOrden(o)}${!soporte() && ['por_confirmar', 'confirmada', 'en_camino', 'en_curso'].includes(o.estado) ? `<button class="btn chico fantasma" data-a="cajon" data-k="personal" data-id="${o.id}">Equipo y reporte</button>` : ''}</div>`;
    return cabecera('Visitas a domicilio', 'Consultas y vacunas en casa, reservadas y pagadas desde la app. Confirme la visita, asigne al equipo y registre el reporte.') +
      `<div class="kpis"><div class="kpi"><span class="ico c-orange">${ico('maletin')}</span><div><div class="t">Por confirmar</div><div class="v">${l.filter((o) => o.estado === 'por_confirmar').length}</div></div></div>
        <div class="kpi"><span class="ico c-blue">${ico('agenda')}</span><div><div class="t">Próximas visitas</div><div class="v">${vigentes.length}</div></div></div>
        <div class="kpi"><span class="ico c-green">${ico('check')}</span><div><div class="t">Realizadas</div><div class="v">${l.filter((o) => o.estado === 'finalizada').length}</div></div></div></div>
      <section class="panel"><div class="panel-cab"><h3>Agenda de visitas</h3></div><div class="lista">${vigentes.map(fila).join('') || '<div class="vacio">Sin visitas próximas.</div>'}</div></section>
      ${pasadas.length ? `<section class="panel"><div class="panel-cab"><h3>Finalizadas, canceladas o sin pagar</h3></div><div class="lista">${pasadas.map(fila).join('')}</div></section>` : ''}`;
  }
});
