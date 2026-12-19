// Móvil · Historial clínico de la mascota.
Object.assign(CARGAS, {
  historial: async () => {
    if (!S.d.mascotas) await cargarMascotas();
    const [c] = await Promise.all([api('GET', `/api/app/mascotas/${S.param}/carnet`), cargarOrdenes()]);
    S.d.historial = c;
  }
});

Object.assign(APP, {
  historial() {
    const { mascota: m, vacunas, indicaciones, citas } = S.d.historial;
    const ords = (S.d.misOrdenes ?? []).filter((o) => o.mascota_id === m.id);
    const labs = ords.filter((o) => o.tipo === 'analisis' && o.estado === 'resultado_listo');
    const plan = ords.find((o) => o.tipo === 'plan' && ['activa', 'por_vencer'].includes(estadoPlan(o)));
    const t = S.d.tabHist ?? 'resumen';
    const tabs = [['resumen', 'Resumen'], ['consultas', 'Consultas'], ['vacunas', 'Vacunas'], ['resultados', 'Resultados']];
    const eventos = [...indicaciones.map((i) => ({ en: i.creado_en, ico: 'historial', c: 'si-plan', t: i.motivo, s: sinDemo(i.clinica), x: i.indicaciones_propietario })),
      ...vacunas.map((v) => ({ en: v.aplicada_en, ico: 'jeringa', c: 'si-lab', t: `Vacuna ${v.vacuna}`, s: v.proxima_en ? `Próxima: ${fecha(v.proxima_en)}` : '', e: VACUNA[v.estado] })),
      ...labs.map((o) => ({ en: o.validado_en, ico: 'matraz', c: 'si-lab', t: o.items[0]?.nombre, s: 'Resultado disponible', id: o.id }))].sort((a, b) => String(b.en).localeCompare(String(a.en)));
    let cuerpo;
    if (t === 'resumen') cuerpo = `<div class="linea-tiempo">${eventos.slice(0, 8).map((e) => `<div class="ev"><span class="servicio-ico ${e.c}">${ico(e.ico)}</span><div><b>${esc(e.t)}</b><br><span class="small muted">${fecha(e.en)}${e.s ? ' · ' + esc(e.s) : ''}</span>${e.e ? ' ' + chipLibre(e.e[0], e.e[1]) : ''}${e.id ? ` <button class="ver-todos" data-a="informe-app" data-id="${e.id}">Ver resultados</button>` : ''}</div></div>`).join('') || '<span class="muted small">Sin registros todavía.</span>'}</div>`;
    else if (t === 'consultas') cuerpo = indicaciones.length ? indicaciones.map((i) => `<div class="tarjeta"><span class="small muted">${fecha(i.creado_en)} · ${esc(sinDemo(i.clinica))}</span><b>${esc(i.motivo)}</b><div class="indicacion">${esc(i.indicaciones_propietario)}</div></div>`).join('') : '<span class="muted small">Sin indicaciones firmadas.</span>';
    else if (t === 'vacunas') cuerpo = `<div class="tarjeta">${vacunas.length ? vacunas.map((v) => `<div class="row-between"><div><b>${esc(v.vacuna)}</b><br><span class="small muted">Aplicada ${fecha(v.aplicada_en)}${v.proxima_en ? ` · refuerzo ${fecha(v.proxima_en)}` : ''}</span></div>${chip(VACUNA, v.estado)}</div>`).join('<hr style="border:0;border-top:1px solid var(--line);margin:4px 0;width:100%">') : '<span class="muted small">Sin vacunas registradas.</span>'}</div>`;
    else cuerpo = labs.length ? labs.map((o) => `<button class="tarjeta click" data-a="informe-app" data-id="${o.id}"><div class="row">${icoServicio('analisis')}<div class="grow"><b>${esc(o.items[0]?.nombre)}</b><br><span class="small muted">${fecha(o.validado_en)} · ${o.resultados.filter(fuera).length ? `${o.resultados.filter(fuera).length} valor(es) fuera de rango` : 'Todo dentro del rango'}</span></div><span class="muted">›</span></div></button>`).join('') : `<span class="muted small">Sin resultados validados.</span><button class="btn chico" data-a="app-ir" data-k="laboratorio_app">Pedir un análisis</button>`;
    const prox = citas.filter((c) => !['cancelada', 'atendida', 'no_asistio'].includes(c.estado));
    return `<div class="tarjeta"><div class="row">${carita(m.especie, m.nombre, 'grande')}<div class="grow"><b style="font-size:20px">${esc(m.nombre)}</b><br><span class="small muted">${esc(ESPECIE[m.especie])}${edad(m.nacimiento_estimado) ? ' · ' + edad(m.nacimiento_estimado) : ''}${m.raza ? ' · ' + esc(m.raza) : ''}</span>
        ${plan ? `<br>${chipLibre(plan.items[0]?.nombre ?? 'Plan activo', 'info')}` : ''}</div></div>
        ${m.alergias ? `<div class="aviso bad"><strong>Alergia:</strong>&nbsp;${esc(m.alergias)}</div>` : ''}</div>
      <div class="pestanas" role="tablist" style="margin-bottom:0">${tabs.map(([k, x]) => `<button class="${t === k ? 'on' : ''}" data-a="tab" data-clave="tabHist" data-k="${k}">${x}</button>`).join('')}</div>
      ${cuerpo}
      ${prox.length ? `<h3>Próximas citas</h3>${prox.map((c) => `<div class="tarjeta"><div class="row-between"><b class="num">${esc(capital(diaCorto(diaDe(c.inicio))))} · ${hora(c.inicio)}</b>${chip(CITA, c.estado)}</div><span class="small">${esc(c.motivo)} · ${esc(sinDemo(c.clinica))}</span>
        <div class="row"><button class="btn chico peligro" data-a="app-cancelar" data-id="${c.id}">Cancelar cita</button></div></div>`).join('')}` : ''}
      <button class="btn primario ancho" data-a="app-ir" data-k="pedir" data-id="${m.id}">${ico('agenda')}Programar nueva cita</button>
      <button class="btn ancho" data-a="app-compartir" data-id="${m.id}">${ico('compartir')}Compartir historial</button>
      <button class="btn ancho" data-a="app-ir" data-k="traslado_app" data-id="${m.id}">${ico('cambio')}Cambiar de veterinaria</button>`;
  }
});
