// Web · Cuidado · Tratamientos ambulatorios y calendario de dosis.
Object.assign(CARGAS, {
  tratamientos: async () => { const [t, p] = await Promise.all([api('GET', '/api/tratamientos'), tiene('veterinario') ? api('GET', '/api/pacientes') : null]); if (p) S.d.tratPacientes = p.pacientes; S.d.tratamientos = t.tratamientos; }
});

Object.assign(VISTAS, {
  tratamientos() {
    const l = S.d.tratamientos, activos = l.filter((t) => t.estado === 'activo'), cerrados = l.filter((t) => t.estado !== 'activo');
    const hoyFin = Date.parse(enLaPaz(sumarDias(hoy(), 1), '00:00'));
    const enClinicaHoy = activos.flatMap((t) => t.dosis.filter((d) => d.estado === 'programada' && d.lugar !== 'casa' && Date.parse(d.programada_para) < hoyFin).map((d) => ({ ...d, t })));
    const casa = activos.flatMap((t) => t.dosis.filter((d) => d.lugar === 'casa' && Date.parse(d.programada_para) < Date.now() - 2 * 3600e3 && d.estado !== 'cancelada'));
    const adherencia = casa.length ? Math.round((casa.filter((d) => d.estado === 'aplicada').length / casa.length) * 100) : null;
    const tarjeta = (t) => { const p = progresoTrat(t), prox = proximaDosis(t);
      return `<section class="panel"><div class="row-between" style="flex-wrap:nowrap;align-items:flex-start"><span class="row" style="flex-wrap:nowrap;min-width:0">${carita(t.especie, t.mascota)}<span style="min-width:0"><b style="font-size:17px">${esc(t.mascota)}</b><br><span class="small muted">${esc(t.diagnostico)}</span></span></span>${chip(TRAT, t.estado)}</div>
        <div class="stack" style="gap:6px;margin-top:10px">${p.html}<span class="small muted">${p.ap} de ${p.total} dosis aplicadas${p.om ? ` · ${p.om} omitidas` : ''} · ${fecha(t.inicio)} → ${fecha(t.fin)}${t.veterinario ? ` · ${esc(t.veterinario)}` : ''}</span>
          ${prox ? `<span class="small">Próxima: <b>${fechaHora(prox.programada_para)}</b> · ${esc(prox.medicamento)} ${esc(prox.dosis)} · ${LUGAR[prox.lugar][0]}</span>` : ''}</div>
        <div class="row" style="margin-top:10px"><button class="btn chico" data-a="cajon" data-k="tratamiento" data-id="${t.id}">${ico('agenda')}Calendario de dosis</button><button class="btn chico fantasma" data-a="ficha" data-id="${t.mascota_id}">Ficha</button></div></section>`; };
    return cabecera('Tratamientos ambulatorios', 'El veterinario indica medicamentos y sesiones; PetVida arma el calendario, recuerda a la familia las dosis de casa y registra cada aplicación.',
        tiene('veterinario') ? `<button class="btn primario" data-a="cajon" data-k="nuevo-tratamiento">${ico('mas')}Nuevo tratamiento</button>` : '') +
      `<div class="kpis"><div class="kpi"><span class="ico c-green">${ico('pastilla')}</span><div><div class="t">Tratamientos activos</div><div class="v">${activos.length}</div></div></div>
        <div class="kpi"><span class="ico c-blue">${ico('cruz')}</span><div><div class="t">Dosis en clínica para hoy</div><div class="v">${enClinicaHoy.length}</div></div></div>
        <div class="kpi"><span class="ico c-pink">${ico('casa')}</span><div><div class="t">Adherencia en casa</div><div class="v">${adherencia == null ? '—' : adherencia + ' %'}</div><span class="d">dosis marcadas por la familia</span></div></div></div>
      ${enClinicaHoy.length ? `<section class="panel"><div class="panel-cab"><h3>Para aplicar hoy en la clínica</h3></div><div class="lista">${enClinicaHoy.sort((a, b) => a.programada_para.localeCompare(b.programada_para)).map((d) => `<div class="item"><span class="hora">${hora(d.programada_para)}</span>${carita(d.t.especie, d.t.mascota, 'chico')}
        <div class="grow"><b>${esc(d.t.mascota)}</b> · ${esc(d.medicamento)} <span class="small muted">${esc(d.dosis)}${d.via ? ' · ' + esc(d.via) : ''}</span></div>${chip(DOSIS, estadoDosis(d))}
        ${!soporte() ? `<button class="btn chico primario" data-a="dosis" data-id="${d.id}" data-k="aplicada">Aplicada</button><button class="btn chico fantasma" data-a="dosis" data-id="${d.id}" data-k="omitida">No vino</button>` : ''}</div>`).join('')}</div></section>` : ''}
      <div class="grid-3">${activos.map(tarjeta).join('') || '<section class="panel"><div class="vacio">Sin tratamientos activos.</div></section>'}</div>
      ${cerrados.length ? `<section class="panel"><div class="panel-cab"><h3>Finalizados o suspendidos</h3></div><div class="lista">${cerrados.map((t) => `<div class="item">${carita(t.especie, t.mascota, 'chico')}<div class="grow"><b>${esc(t.mascota)}</b> · ${esc(t.diagnostico)}<br><span class="small muted">${fecha(t.inicio)} → ${fecha(t.fin)}</span></div>${chip(TRAT, t.estado)}<button class="btn chico fantasma" data-a="cajon" data-k="tratamiento" data-id="${t.id}">Ver</button></div>`).join('')}</div></section>` : ''}`;
  }
});
