// Web · Servicios · Teleconsultas.
Object.assign(CARGAS, {
  teleconsultas: async () => { S.d.ordenes_teleconsulta = (await api('GET', '/api/ordenes?tipo=teleconsulta')).ordenes; }
});

Object.assign(VISTAS, {
  teleconsultas() {
    const l = S.d.ordenes_teleconsulta, t = tabActiva('tabTele', 'confirmada');
    const grupos = { confirmada: l.filter((o) => o.estado === 'confirmada').sort((a, b) => a.inicio.localeCompare(b.inicio)), en_curso: l.filter((o) => o.estado === 'en_curso'),
      finalizada: l.filter((o) => o.estado === 'finalizada'), pendiente_pago: l.filter((o) => ['pendiente_pago', 'cancelada'].includes(o.estado)) };
    return cabecera('Teleconsultas', 'Consultas por videollamada que la familia agenda y paga desde la app. La sala se crea cuando el pago se confirma.') +
      `<section class="panel">${filtroTabs('tabTele', [['confirmada', 'Pendientes', grupos.confirmada.length], ['en_curso', 'En curso', grupos.en_curso.length], ['finalizada', 'Finalizadas', grupos.finalizada.length], ['pendiente_pago', 'Sin pagar o canceladas', grupos.pendiente_pago.length]])}
      <div class="lista">${grupos[t].length ? grupos[t].map((o) => `<div class="item">${icoServicio('teleconsulta')}${avatar(o.mascota, 'chico')}
        <div class="grow"><b>${esc(o.mascota)}</b> <span class="small muted">· ${esc(ESPECIE[o.especie] ?? '')} · ${esc(o.propietario)} · <span class="num">${esc(o.telefono ?? '')}</span></span><br>
          <span class="small"><b>${esc(capital(diaCorto(diaDe(o.inicio))))} ${hora(o.inicio)}</b> · ${esc(o.items[0]?.nombre ?? '')} · ${bs(o.total_centavos)} ${pagoOrden(o)}</span>
          ${o.nota ? `<br><span class="small muted">“${esc(o.nota)}”</span>` : ''}</div>${chip(ORDEN, o.estado)}${botonesOrden(o)}</div>`).join('') : '<div class="vacio">No hay teleconsultas en esta lista.</div>'}</div></section>
      <div class="aviso"><span>Al finalizar, registre la consulta en la ficha del paciente con «Nueva consulta» y fírmela: así la indicación llega a la app de la familia.</span></div>`;
  }
});
