// Web · Cuidado integral: pestañas de tratamientos y seguros en la ficha del paciente.
// pestañas nuevas de la ficha
function fichaTratamientos(m, lista) {
  return (tiene('veterinario') && !soporte() && m.estado_paciente !== 'trasladado' ? `<div class="row-between" style="margin-bottom:12px"><span class="small muted">Las dosis de casa se recuerdan a la familia; ella las marca en su app.</span><button class="btn primario" data-a="cajon" data-k="nuevo-tratamiento" data-id="${m.id}">${ico('mas')}Nuevo tratamiento</button></div>` : '') +
    `<div class="stack">${lista.map((t) => { const p = progresoTrat(t); return `<div class="acto ${t.propio ? '' : 'ajeno'}"><div class="row-between"><b>${esc(t.diagnostico)}</b>${chip(TRAT, t.estado)}</div>
      ${p.html}<span class="small muted">${p.ap} de ${p.total} dosis · ${fecha(t.inicio)} → ${fecha(t.fin)}${t.propio ? '' : ` · ${esc(t.clinica ?? 'otra clínica')}`}</span>
      ${t.indicaciones ? `<div class="indicacion">${esc(t.indicaciones)}</div>` : ''}<div class="row"><button class="btn chico" data-a="cajon" data-k="tratamiento" data-id="${t.id}">Calendario de dosis</button></div></div>`; }).join('') || '<div class="vacio">Sin tratamientos indicados.</div>'}</div>`;
}

function fichaSeguros(polizas) {
  return `<div class="grid-3">${polizas.map((p) => `<div class="poliza-card ${p.activa ? '' : 'baja'}"><span class="eyebrow" style="color:#5E4A66">${TIPO_POLIZA[p.tipo]}</span><b style="font-size:17px">${esc(p.aseguradora)}</b>
      <span class="numero">${esc(p.numero)}</span><span class="small">Vigente ${fecha(p.vigente_desde)} → ${fecha(p.vigente_hasta)} · tope ${bs(p.tope_centavos)}</span>
      <div class="deptos">${(p.departamentos.length ? p.departamentos : ['Todo el país']).map((d) => chipLibre(d)).join('')}</div>
      ${p.coberturas?.length ? `<span class="small">${esc(p.coberturas.join(' · '))}</span>` : ''}${p.telefono_asistencia ? `<span class="small">Asistencia: <b class="num">${esc(p.telefono_asistencia)}</b></span>` : ''}</div>
    <div class="stack" style="gap:8px"><div class="cubre ${p.cobertura.cubre ? 'si' : 'no'}">${ico(p.cobertura.cubre ? 'check' : 'escudo')}${p.cobertura.cubre ? `Cubre en su clínica hoy · disponible ${bs(p.cobertura.disponible_centavos)}` : esc(p.cobertura.motivos.join(' · '))}</div>
      ${p.cobertura.cubre && !soporte() ? `<button class="btn chico primario" data-a="cajon" data-k="reclamo" data-id="${p.id}">Presentar reclamo</button>` : ''}</div>`).join('') || '<div class="vacio">La familia no registró seguros externos para esta mascota.</div>'}</div>`;
}

const polizaPorId = (id) => S.d.seguros?.polizas.find((p) => p.id === id) ?? S.d.ficha?.polizas?.find((p) => p.id === id);

const tratPorId = (id) => S.d.tratamientos?.find((t) => t.id === id) ?? S.d.ficha?.tratamientos?.find((t) => t.id === id);

const filaMed = (i) => `<div class="med-fila"><label class="campo">Medicamento o procedimiento<input name="med${i}" ${i === 0 ? 'required' : ''} placeholder="${i === 0 ? 'Amoxicilina 250 mg' : ''}"></label>
  <label class="campo">Dosis<input name="dos${i}" placeholder="1 comprimido"></label><label class="campo">Vía<input name="via${i}" placeholder="oral"></label>
  <label class="campo">Cada<select name="cada${i}">${[[4, '4 h'], [6, '6 h'], [8, '8 h'], [12, '12 h'], [24, '24 h'], [48, '48 h'], [72, '72 h'], [168, 'semana']].map(([v, t]) => `<option value="${v}" ${v === 12 ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <label class="campo">Días<input name="dias${i}" type="number" min="1" max="90" value="7"></label><label class="campo">Dónde<select name="lugar${i}"><option value="casa">En casa</option><option value="clinica">En la clínica</option><option value="domicilio">A domicilio</option></select></label>
  <label class="campo">Desde<input name="desde${i}" type="datetime-local" value="${enLaPazLocal(Date.now() + 15 * 6e4)}"></label></div>`;

const enLaPazLocal = (t) => new Date(t - 4 * 3600e3).toISOString().slice(0, 16);
