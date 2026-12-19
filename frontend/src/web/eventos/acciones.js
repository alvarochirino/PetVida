// Web · Acciones del portal: ficha, agenda, actos, caja, soporte, exportación y órdenes.
Object.assign(A, {
  ficha: (d) => { S.fichaTab = 'historia'; S.cajon = null; ir('clinica', 'ficha', d.id); },
  'ficha-tab': (d) => { S.fichaTab = d.k; render(); },
  'admin-tab': (d) => { S.adminTab = d.k; render(); },
  'cita-estado': async (d) => { if (await hacer(() => api('PATCH', '/api/citas/' + d.id, { estado: d.k }), `Cita: ${CITA[d.k][0].toLowerCase()}`)) recargar(); },
  'ag-dia': (d) => { S.d.agFecha = d.k === '0' ? hoy() : sumarDias(S.d.agFecha, Number(d.k)); ir('clinica', 'agenda'); },
  firmar: async (d) => { if (await hacer(() => api('POST', `/api/actos/${d.id}/firmar`), 'Acto firmado. Ya no se puede modificar.')) { S.cajon = null; recargar(); } },
  'editar-firmado': async (d) => { await hacer(() => api('PATCH', '/api/actos/' + d.id, { motivo: 'Intento de cambio' })); },
  'agendar-desde-ficha': () => { S.cajon = { k: 'cita', titulo: 'Agendar cita' }; render(); },
  'cobrar-desde-ficha': () => { const m = S.d.ficha.mascota; S.d.cobroPre = { concepto: `Consulta (${m.nombre})`, monto: '150', mascota_id: m.id }; S.d.qr = null; ir('clinica', 'caja'); },
  medio: (d) => { const f = $('form[data-f="cobro"]'); if (f) S.d.cobroPre = { ...Object.fromEntries(new FormData(f)) }; S.d.medio = d.k; render(); },
  'aviso-banco': async () => { const r = await hacer(() => api('POST', '/api/demo/aviso-banco', { pago_id: S.d.qr.id })); if (r) { Object.assign(S.d.qr, { estado: 'confirmado', referencia: r.referencia }); aviso('El banco confirmó el pago: ' + r.referencia); recargar(); } },
  'cerrar-qr': () => { S.d.qr = null; S.d.cobroPre = null; render(); },
  'ver-qr': (d) => { const p = S.d.caja.pagos.find((x) => x.id === d.id); S.d.qr = { id: p.id, concepto: p.concepto, monto: p.monto_centavos, estado: p.estado, vence: new Date(Date.parse(p.creado_en) + 15 * 6e4).toISOString() }; render(); },
  conciliar: async (d) => { if (await hacer(() => api('POST', `/api/pagos/${d.id}/conciliar`), 'Pago conciliado')) recargar(); },
  aprobar: async (d) => { const h = Number($('#horas-' + d.id)?.value ?? 2); if (await hacer(() => api('POST', `/api/accesos-soporte/${d.id}/aprobar`, { horas: h }), `Acceso aprobado por ${h} h`)) recargar(); },
  exportar: async () => { const r = await hacer(() => api('GET', '/api/clinica/exportar'), 'Exportación lista'); if (r) { S.d.exportacion = r; render(); } },
  'copiar-export': () => copiar(JSON.stringify(S.d.exportacion, null, 2)),
  'descargar-export': () => { const b = new Blob([JSON.stringify(S.d.exportacion, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `petvida-exportacion-${hoy()}.json`; a.click(); },
  'cerrar-clave': () => { S.d.claveNueva = null; render(); },
  'cerrar-clave-clinica': () => { S.d.claveClinica = null; render(); },
  'entrar-soporte': async (d) => {
    S.soporteClinica = { id: d.id, nombre: d.k };
    const yo = await intento(() => api('GET', '/api/auth/yo'));
    if (!yo || yo.modo !== 'soporte') { S.soporteClinica = null; aviso('Sin acceso vigente para esa clínica: solicítelo y espere la aprobación de su administración', true); return; }
    S.yo = yo; S.d = {}; guardar(); aviso('Modo soporte: sólo lectura'); ir('clinica', 'inicio');
  },
  'salir-soporte': async () => { S.soporteClinica = null; S.yo = await api('GET', '/api/auth/yo'); S.d = {}; guardar(); ir('ocoro', 'soporte'); },
  // servicios (clínica)
  'orden-estado': async (d) => {
    const msj = { en_curso: 'Servicio en curso', finalizada: 'Servicio finalizado', muestra_tomada: 'Muestra registrada', en_proceso: 'Análisis en proceso', preparando: 'Pedido en preparación',
      en_camino: 'Pedido enviado', listo_retiro: 'Listo para retirar: se avisa a la familia', entregado: 'Pedido entregado', confirmada: 'Reserva confirmada', cancelada: 'Reserva rechazada' }[d.k];
    if (await hacer(() => api('PATCH', '/api/ordenes/' + d.id, { estado: d.k }), msj)) { delete S.d.panel; recargar(); }
  },
  'ver-informe': (d) => {
    let o = S.d.ordenes_analisis?.find((x) => x.id === d.id);
    if (!o) { const s = S.d.ficha.servicios.find((x) => x.id === d.id); o = { ...s, items: [{ nombre: s.detalle }], mascota: S.d.ficha.mascota.nombre, clinica: S.yo.clinica?.nombre }; }
    S.cajon = { k: 'informe', titulo: 'Informe de laboratorio', orden: o }; render();
  },
  'mas-filas': () => {
    const f = $('form[data-f="resultados"]'), n = f.querySelector('[name="n"]'), i = Number(n.value);
    n.insertAdjacentHTML('beforebegin', `<div class="fila-param"><label class="campo">Parámetro<input name="p${i}"></label><label class="campo">Valor<input name="v${i}"></label><label class="campo">Unidad<input name="u${i}"></label><label class="campo">Ref. mín.<input name="a${i}" inputmode="decimal"></label><label class="campo">Ref. máx.<input name="b${i}" inputmode="decimal"></label></div>`);
    n.value = i + 1; f.querySelector(`[name="p${i}"]`).focus();
  },
  'item-activo': async (d) => { if (await hacer(() => api('PATCH', '/api/catalogo/' + d.id, { activo: d.k === '1' }), d.k === '1' ? 'Publicado en la app' : 'Oculto en la app')) { S.d.catalogoApp = null; recargar(); } }
});
