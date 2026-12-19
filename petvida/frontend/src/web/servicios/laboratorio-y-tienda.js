// Web · Servicios: iconos de productos, plantillas de análisis de laboratorio e informe de resultados.
const iconoProducto = (cat) => ({ Alimentos: 'bolsa', Medicamentos: 'pastilla', Juguetes: 'hueso', Higiene: 'gota', Accesorios: 'huella' }[cat] ?? 'caja2');

// parámetros sugeridos por análisis (la veterinaria puede agregar o cambiar)
const PLANTILLAS_LAB = {
  hemograma: [['Eritrocitos', 'x10⁶/µL', 5.5, 8.5], ['Hemoglobina', 'g/dL', 12, 18], ['Hematocrito', '%', 37, 55], ['Leucocitos', 'x10³/µL', 6, 17], ['Plaquetas', 'x10³/µL', 200, 500]],
  bioq: [['Glucosa', 'mg/dL', 70, 143], ['Urea', 'mg/dL', 7, 27], ['Creatinina', 'mg/dL', 0.5, 1.8], ['ALT', 'U/L', 10, 125], ['Fosfatasa alcalina', 'U/L', 23, 212]],
  copro: [['Parásitos', '', null, null], ['Consistencia', '', null, null], ['Sangre oculta', '', null, null]]
};

const plantillaLab = (nombre) => { const n = String(nombre).toLowerCase(); return n.includes('hemo') ? PLANTILLAS_LAB.hemograma : n.includes('bioq') ? PLANTILLAS_LAB.bioq : n.includes('copro') ? PLANTILLAS_LAB.copro : [['', '', null, null]]; };

const fuera = (r) => { const v = parseFloat(String(r.valor).replace(',', '.')); return Number.isFinite(v) && r.ref_min != null && r.ref_max != null && (v < r.ref_min || v > r.ref_max); };

function filaResultado(r) {
  const v = parseFloat(String(r.valor).replace(',', '.'));
  let barra = '';
  if (Number.isFinite(v) && r.ref_min != null && r.ref_max != null && r.ref_max > r.ref_min) {
    const pos = Math.max(2, Math.min(98, 20 + ((v - r.ref_min) / (r.ref_max - r.ref_min)) * 60));
    barra = `<div class="barra-ref" title="Referencia ${r.ref_min}–${r.ref_max}"><div class="rango"></div><div class="marca ${fuera(r) ? 'fuera' : ''}" style="left:${pos}%"></div></div>`;
  }
  return `<div class="resultado"><span><b>${esc(r.parametro)}</b>${r.ref_min != null ? `<br><span class="small muted">Ref. ${r.ref_min}–${r.ref_max} ${esc(r.unidad ?? '')}</span>` : ''}</span>
    <span class="val ${fuera(r) ? 'fuera' : ''}">${esc(r.valor)} <span class="small muted">${esc(r.unidad ?? '')}</span>${fuera(r) ? (v > r.ref_max ? ' ↑' : ' ↓') : ''}</span>${barra || '<span></span>'}</div>`;
}

function informeLab(o, clinica) {
  return `<div class="stack"><div class="row">${icoServicio('analisis')}<div class="grow"><b>${esc(o.items?.map((i) => i.nombre).join(', ') ?? o.detalle)}</b><br><span class="small muted">${esc(o.mascota ?? '')} · ${esc(sinDemo(clinica ?? o.clinica ?? ''))}</span></div>${chip(ORDEN, 'resultado_listo')}</div>
    <div>${o.resultados.map(filaResultado).join('')}</div>
    <p class="small muted">Validado el ${fechaHora(o.validado_en)}${o.validado_por ? ` por ${esc(o.validado_por)}` : ''}. Los valores en rojo están fuera del rango de referencia; su veterinario le indicará si requieren tratamiento.</p></div>`;
}
