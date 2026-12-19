// Web · Campos del portal que cambian la pantalla al seleccionarse (fechas, filtros, estado de clínica).
Object.assign(C, {
  'ag-fecha': (el) => { if (el.value) { S.d.agFecha = el.value; ir('clinica', 'agenda'); } },
  'ag-canceladas': (el) => { S.d.agVerCanceladas = el.checked; render(); },
  'caja-fecha': (el) => { if (el.value) { S.d.cajaFecha = el.value; ir('clinica', 'caja'); } },
  'estado-clinica': async (el) => { await hacer(() => api('PATCH', '/api/ocoro/clinicas/' + el.dataset.id, { estado: el.value }), `Estado cambiado a «${CLINICA[el.value][0]}»`); recargar(); },
  'item-tipo': (el) => { S.cajon.tipo = el.value; render(); }
});
