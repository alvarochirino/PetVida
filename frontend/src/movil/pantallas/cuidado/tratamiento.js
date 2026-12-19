// Móvil · Cuidado · Tratamiento en casa y dosis.
Object.assign(CARGAS, {
  tratamiento_app: async () => { await cargarTratamientos(); }
});

Object.assign(APP_LISTO, {
  tratamiento_app: () => S.d.tratApp
});

Object.assign(APP, {
  tratamiento_app() {
    const l = S.d.tratApp, fin = Date.parse(enLaPaz(sumarDias(hoy(), 1), '00:00'));
    if (!l.length) return `<div class="tarjeta" style="align-items:center;text-align:center"><span style="width:110px">${KAWAII.duo()}</span><b>Sin tratamientos por ahora</b><span class="small muted">Cuando su veterinaria indique uno, verá aquí cada dosis y le recordaremos las que se dan en casa.</span></div>`;
    return l.map((t) => {
      const p = progresoTrat(t), hoyD = t.dosis.filter((d) => Date.parse(d.programada_para) < fin && (d.estado === 'programada' ? Date.parse(d.programada_para) > Date.now() - 24 * 3600e3 : diaDe(d.programada_para) === hoy()));
      const prox = t.dosis.filter((d) => d.estado === 'programada' && Date.parse(d.programada_para) >= fin).slice(0, 3);
      const fila = (d) => { const e = estadoDosis(d), puede = d.lugar === 'casa' && d.estado === 'programada' && t.estado === 'activo' && Date.parse(d.programada_para) <= Date.now() + 2 * 3600e3;
        return `<div class="dosis ${['aplicada', 'omitida'].includes(e) ? 'hecha' : ''}"><span class="cuando">${hora(d.programada_para)}</span><span><b>${esc(d.medicamento)}</b> ${esc(d.dosis)}<br><span class="small muted">${ico(LUGAR[d.lugar][1])} ${LUGAR[d.lugar][0]}${d.via ? ' · ' + esc(d.via) : ''}</span></span>
          <span class="row">${puede ? `<button class="btn chico primario" data-a="app-dosis" data-id="${d.id}" data-k="aplicada">${ico('check')}Le di la dosis</button><button class="btn chico fantasma" data-a="app-dosis" data-id="${d.id}" data-k="omitida">No pude</button>` : chip(DOSIS, e)}</span></div>`; };
      return `<div class="tarjeta"><div class="row">${carita(t.especie, t.mascota)}<div class="grow"><b style="font-size:16px">${esc(t.mascota)}</b><br><span class="small muted">${esc(t.diagnostico)} · ${esc(sinDemo(t.clinica ?? ''))}</span></div>${chip(TRAT, t.estado)}</div>
        ${p.html}<span class="small muted">${p.ap} de ${p.total} dosis · hasta el ${fecha(t.fin)}</span>
        ${t.indicaciones ? `<div class="indicacion">${esc(t.indicaciones)}</div>` : ''}
        ${t.estado === 'activo' ? `<span class="eyebrow">Hoy</span>${hoyD.map(fila).join('') || '<span class="small muted">Nada para hoy.</span>'}${prox.length ? `<span class="eyebrow">Próximas</span>${prox.map((d) => `<div class="dosis"><span class="cuando">${esc(diaCorto(diaDe(d.programada_para)).replace(/ de \w+$/, ''))} ${hora(d.programada_para)}</span><span>${esc(d.medicamento)} <span class="small muted">${esc(d.dosis)} · ${LUGAR[d.lugar][0]}</span></span><span></span></div>`).join('')}` : ''}` : ''}
        <details><summary class="small" style="cursor:pointer;font-weight:800">Todas las dosis (${t.dosis.length})</summary>${t.dosis.map((d) => `<div class="dosis"><span class="cuando">${fecha(d.programada_para).slice(0, 5)} ${hora(d.programada_para)}</span><span>${esc(d.medicamento)}</span>${chip(DOSIS, estadoDosis(d))}</div>`).join('')}</details></div>`;
    }).join('');
  }
});
