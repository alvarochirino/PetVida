// Web · Clínica · Panel de inicio: indicadores, gráficos, tareas pendientes y alerta de emergencias.
Object.assign(CARGAS, {
  inicio: async () => {
    if (S.portal === 'app') return CARGAS.inicio_app();
    const h = hoy();
    const [panel, citas] = await Promise.all([api('GET', '/api/panel'), tiene(...AGENDA) || soporte() ? api('GET', `/api/citas?desde=${h}&hasta=${sumarDias(h, 14)}`) : null]);
    S.d.panel = panel;
    S.d.inicio = { hoy: citas?.citas.filter((c) => diaDe(c.inicio) === h && c.estado !== 'cancelada'), solicitudes: citas?.citas.filter((c) => c.estado === 'solicitada') };
  }
});

Object.assign(VISTAS, {
  inicio() {
    const p = S.d.panel ?? {}, d = S.d.inicio ?? {};
    const nombre = S.yo.nombre.startsWith('Dra.') || S.yo.nombre.startsWith('Dr.') ? S.yo.nombre : S.yo.nombre.split(' ')[0];
    const kpi = (c, i, t, v, det) => `<div class="kpi"><span class="ico ${c}">${ico(i)}</span><div><div class="t">${t}</div><div class="v">${v}</div>${det}</div></div>`;
    const kpis = [
      kpi('c-blue', 'agenda', 'Citas de hoy', p.citas_hoy ?? 0, `<span class="d">${p.citas_confirmadas_hoy ?? 0} confirmadas</span>`),
      kpi('c-green', 'huella', 'Pacientes activos', p.pacientes ?? 0, `<span class="d sube">+${p.pacientes_semana ?? 0} esta semana</span>`),
      p.ingresos_mes != null ? kpi('c-purple', 'caja', 'Ingresos del mes', bsCorto(p.ingresos_mes), variacion(p.ingresos_mes, p.ingresos_mes_anterior))
        : kpi('c-purple', 'escudo', 'Planes activos', p.planes_activos ?? 0, '<span class="d">afiliaciones vigentes</span>'),
      kpi('c-orange', 'usuarios', 'Nuevos clientes', p.nuevos_mes ?? 0, variacion(p.nuevos_mes ?? 0, p.nuevos_mes_anterior))
    ].join('');
    const pend = p.pendientes ?? {};
    const tareas = [['emergencias', 'emergencia', pend.emergencias, 'urgencias activas'], ['domicilio', 'domicilio', pend.domicilio, 'visitas por confirmar'],
      ...(tiene(...CLINICO) ? [['tratamientos', 'tratamiento', pend.tratamientos, 'dosis en clínica hoy']] : []), ['traspasos', 'traspaso', pend.traspasos, 'traspasos por revisar'],
      ['teleconsultas', 'teleconsulta', pend.teleconsultas, 'teleconsultas por atender'], ['laboratorio', 'analisis', pend.laboratorio, 'análisis en curso'],
      ['tienda', 'producto', pend.pedidos, 'pedidos por despachar'], ['reservas', 'hospedaje', pend.reservas, 'reservas por confirmar']];
    const recs = [...(p.recordatorios ?? []).map((r) => ({ en: r.programado_para, t: `${r.tipo === 'medicacion' ? 'Dosis en casa' : r.tipo === 'vacuna' ? 'Vacunación' : capital(r.tipo)} · ${r.mascota}`, i: r.tipo === 'medicacion' ? 'pastilla' : 'jeringa', c: r.tipo === 'medicacion' ? 'si-trat' : 'si-lab' })),
      ...(p.renovaciones ?? []).map((r) => ({ en: r.fin, t: `Renovación de plan · ${r.mascota}`, i: 'escudo', c: 'si-plan' }))].sort((a, b) => a.en.localeCompare(b.en)).slice(0, 5);
    return cabecera(`Buen día, ${esc(nombre)}`, esc(capital(diaLargo(hoy()))), tiene(...AGENDA) && !soporte() ? `<button class="btn" data-a="nav" data-k="agenda">${ico('mas')}Nueva cita</button>` : '') +
      `${pend.emergencias ? `<button class="sos" data-a="nav" data-k="emergencias"><span class="anillo">${ico('sirena')}</span><span class="grow"><b>${pend.emergencias} urgencia(s) activa(s)</b><span>Llegaron desde la app sin esperar pago. Abra el tablero y asigne el triaje.</span></span>${ico('atras', 'girar')}</button>` : ''}
      <div class="kpis">${kpis}</div>
      <section class="panel"><div class="panel-cab"><h3>Para atender</h3><span class="small muted">Servicios contratados y pagados desde la app</span></div>
        <div class="kpis">${tareas.map(([v, t, n, l]) => `<button class="kpi" style="cursor:pointer;text-align:left;font:inherit;color:inherit" data-a="nav" data-k="${v}">${t === 'tratamiento' ? `<span class="servicio-ico si-trat">${ico('pastilla')}</span>` : t === 'traspaso' ? `<span class="servicio-ico si-agenda">${ico('cambio')}</span>` : icoServicio(t)}<div><div class="v" style="font-size:22px">${n ?? 0}</div><div class="d">${l}</div></div></button>`).join('')}</div></section>
      <div class="grid-3">
        <section class="panel"><div class="panel-cab"><h3>Citas de hoy</h3>${d.hoy ? '<button class="ver-todos" data-a="nav" data-k="agenda">Ver agenda</button>' : ''}</div>
          ${d.hoy ? `<div class="lista">${d.hoy.length ? d.hoy.map((c) => `<div class="item"><span class="hora">${hora(c.inicio)}</span>${avatar(c.mascota, 'chico')}<div class="grow"><b>${esc(c.mascota)}</b><br><span class="small muted">${esc(c.propietario)}</span></div>${chip(CITA, c.estado)}</div>`).join('') : '<div class="vacio">No hay citas para hoy.</div>'}</div>
            ${d.solicitudes?.length ? `<div class="aviso warn" style="margin-top:10px"><span class="grow">${d.solicitudes.length} cita(s) pedida(s) desde la app esperan confirmación.</span><button class="btn chico" data-a="nav" data-k="agenda">Revisar</button></div>` : ''}`
          : '<p class="muted small">La agenda la gestionan recepción y veterinaria.</p>'}</section>
        <section class="panel"><div class="panel-cab"><h3>Últimos pacientes atendidos</h3><button class="ver-todos" data-a="nav" data-k="pacientes">Ver todos</button></div>
          <div class="lista">${(p.ultimos_atendidos ?? []).map((u) => `<div class="item" style="cursor:pointer" data-a="ficha" data-id="${u.mascota_id}">${carita(u.especie, u.nombre, 'chico')}<div class="grow"><b>${esc(u.nombre)}</b><br><span class="small muted">${esc(TIPO_ACTO[u.tipo] ?? u.tipo)}</span></div><span class="small muted num">${diaDe(u.en) === hoy() ? 'Hoy ' + hora(u.en) : fecha(u.en)}</span></div>`).join('') || '<div class="vacio">Sin atenciones firmadas aún.</div>'}</div></section>
        <section class="panel"><div class="panel-cab"><h3>Próximos recordatorios</h3><button class="ver-todos" data-a="nav" data-k="recordatorios">Ver todos</button></div>
          <div class="lista">${recs.map((r) => `<div class="item"><span class="servicio-ico ${r.c}">${ico(r.i)}</span><div class="grow"><b>${esc(r.t)}</b><br><span class="small muted num">${fecha(r.en)}</span></div></div>`).join('') || '<div class="vacio">Se programan al registrar vacunas y planes.</div>'}</div></section>
        <section class="panel"><div class="panel-cab"><h3>Pacientes atendidos</h3><span class="small muted">últimos 8 meses</span></div>${graficoBarras(p.atendidos_por_mes ?? [])}</section>
        <section class="panel"><div class="panel-cab"><h3>Distribución de servicios</h3><span class="small muted">90 días</span></div>${graficoDona(p.servicios_90d ?? {})}</section>
        <section class="panel"><div class="panel-cab"><h3>Productos más vendidos</h3><button class="ver-todos" data-a="nav" data-k="tienda">Ver tienda</button></div>
          <div class="lista">${(p.mas_vendidos ?? []).map((m) => `<div class="item"><span class="servicio-ico si-tienda">${ico('bolsa')}</span><span class="grow">${esc(m.nombre)}</span><b class="num">${m.cantidad}</b></div>`).join('') || '<div class="vacio">Sin ventas en la tienda todavía.</div>'}</div></section>
      </div>`;
  }
});
