// Compartido · Acciones comunes: entrada, cuentas, navegación, pestañas, cajones, guía y copiar.
Object.assign(A, {
  'entrada-tab': (d) => { Object.assign(S.entrada, { tab: d.k, error: '', paso: 'telefono' }); render(); },
  cuenta: (d) => entrarDemo(d.id),
  'cuenta-guia': async (d) => { S.cajon = null; if (S.token) { await intento(() => api('POST', '/api/auth/salir')); S.token = null; S.yo = null; S.soporteClinica = null; S.portal = null; S.d = {}; } entrarDemo(d.id); },
  'otro-tel': () => { S.entrada.paso = 'telefono'; S.entrada.sms = null; render(); },
  reenviar: () => pedirCodigo(S.entrada.tel),
  salir: () => salir(),
  guia: () => { S.cajon = { k: 'guia', titulo: 'Guía de la demostración' }; render(); },
  bandeja: async () => { const m = await leerMensajes(); S.cajon = { k: 'bandeja', titulo: 'Mensajes enviados', mensajes: m }; render(); },
  'cerrar-cajon': (d, el, e) => { if (el.classList.contains('velo') && e.target !== el) return; S.cajon = null; render(); },
  nada: () => {},
  nav: (d) => { S.cajon = null; ir(S.portal, d.k); },
  tab: (d) => { S.d[d.clave] = d.k; render(); },
  cajon: (d) => {
    const t = { paciente: 'Registrar paciente', vincular: 'Vincular con código del propietario', acto: d.id ? 'Editar borrador' : 'Nueva consulta', firmar: 'Firmar acto clínico', adenda: 'Agregar adenda',
      vacuna: 'Registrar vacuna', clinica: 'Alta de clínica', resultados: 'Resultados de laboratorio', personal: 'Personal y reporte', item: d.id ? 'Editar' : 'Publicar en la app' }[d.k];
    S.cajon = { k: d.k, id: d.id, tipo: d.tipo, titulo: t }; render();
  },
  copiar: (d) => copiar($('#' + d.k)?.textContent ?? ''),
  // app del propietario
  'app-ir': (d) => { S.cajon = null; irApp(d.k, d.id); }
});
