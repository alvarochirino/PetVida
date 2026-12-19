// Web · Cuidado integral: acciones del portal (triaje, traspasos, reclamos, dosis, consejos).
Object.assign(A, {
  // portal
  triaje: async (d) => { if (await hacer(() => api('PATCH', '/api/ordenes/' + d.id, { triage: d.k }), `Triaje: ${TRIAJE[d.k].toLowerCase()}`)) recargar(); },
  'traspaso-aceptar': async (d) => { const r = await hacer(() => api('POST', `/api/traspasos/${d.id}/resolver`, { aceptar: true }), 'Paciente recibido con su historial completo'); if (r) { delete S.d.panel; recargar(); } },
  'reclamo-pagado': async (d) => { if (await hacer(() => api('POST', `/api/reclamos/${d.id}/estado`, { estado: 'pagado' }), 'Reclamo marcado como pagado')) recargar(); },
  dosis: async (d) => { if (await hacer(() => api('POST', '/api/dosis/' + d.id, { estado: d.k }), d.k === 'aplicada' ? 'Dosis registrada' : 'Dosis marcada como omitida')) { await recargar(); } },
  'trat-cerrar': async (d) => { if (await hacer(() => api('POST', `/api/tratamientos/${d.id}/cerrar`, { estado: d.k }), d.k === 'finalizado' ? 'Tratamiento finalizado' : 'Tratamiento suspendido: se cancelaron las dosis y recordatorios pendientes')) { S.cajon = null; recargar(); } },
  'mas-meds': () => {
    const f = $('form[data-f="tratamiento"]'), n = f.querySelector('[name="n"]'), i = Number(n.value);
    if (i >= 8) return aviso('Máximo 8 indicaciones por tratamiento', true);
    n.insertAdjacentHTML('beforebegin', filaMed(i)); n.value = i + 1; f.querySelector(`[name="med${i}"]`).focus();
  },
  'cat-consejo': (d) => { S.d.catConsejo = d.k; render(); },
  'consejo-activo': async (d) => { if (await hacer(() => api('PATCH', '/api/consejos/' + d.id, { activo: d.k === '1' }), d.k === '1' ? 'Consejo visible' : 'Consejo oculto')) recargar(); }
});
