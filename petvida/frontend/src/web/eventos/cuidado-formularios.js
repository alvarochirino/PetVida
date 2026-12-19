// Web · Cuidado integral: formularios del portal (ficha pública, unidad, tratamiento, reclamos, consejos).
Object.assign(F, {
  perfil: async (v) => {
    if (await hacer(() => api('PATCH', '/api/clinica/perfil', { departamento: v.departamento, ciudad: v.ciudad, telefono: v.telefono, emergencias_24h: !!v.emergencias_24h, en_directorio: !!v.en_directorio }), 'Ficha pública actualizada')) {
      S.yo = await api('GET', '/api/auth/yo'); recargar();
    }
  },
  unidad: async (v, f) => {
    if (await hacer(() => api('PATCH', '/api/ordenes/' + f.dataset.id, { estado: 'asignada', unidad: v.unidad.trim(), ...(num(v.eta) ? { eta_min: Math.round(num(v.eta)) } : {}) }), 'Ambulancia asignada: la familia recibió el aviso')) { S.cajon = null; recargar(); }
  },
  tratamiento: async (v) => {
    const medicamentos = [];
    for (let i = 0; i < Number(v.n); i++) {
      if (!v['med' + i]?.trim()) continue;
      if (!v['dos' + i]?.trim()) return aviso(`Indique la dosis de ${v['med' + i]}`, true);
      medicamentos.push({ medicamento: v['med' + i].trim(), dosis: v['dos' + i].trim(), ...(v['via' + i]?.trim() ? { via: v['via' + i].trim() } : {}), cada_horas: Number(v['cada' + i]), dias: Number(v['dias' + i]), lugar: v['lugar' + i], desde: leerFecha(v['desde' + i]) });
    }
    if (!medicamentos.length) return aviso('Agregue al menos un medicamento o sesión', true);
    const r = await hacer(() => api('POST', '/api/tratamientos', { mascota_id: v.mascota_id, diagnostico: v.diagnostico, ...(v.indicaciones?.trim() ? { indicaciones: v.indicaciones.trim() } : {}), medicamentos }),
      (x) => `Tratamiento indicado: ${x.dosis} dosis programadas`);
    if (r) { S.cajon = null; if (S.vista === 'ficha') S.fichaTab = 'tratamientos'; recargar(); }
  },
  'rechazar-traspaso': async (v, f) => { if (await hacer(() => api('POST', `/api/traspasos/${f.dataset.id}/resolver`, { aceptar: false, nota: v.nota }), 'Solicitud rechazada; avisamos a la familia')) { S.cajon = null; delete S.d.panel; recargar(); } },
  reclamo: async (v, f) => {
    const r = await hacer(() => api('POST', '/api/reclamos', { poliza_id: f.dataset.id, descripcion: v.descripcion, monto_centavos: Math.round(num(v.monto) * 100) }), 'Reclamo presentado');
    if (r) { S.cajon = null; recargar(); }
  },
  'reclamo-estado': async (v, f) => { if (await hacer(() => api('POST', `/api/reclamos/${f.dataset.id}/estado`, { estado: v.estado, ...(v.autorizacion?.trim() ? { autorizacion: v.autorizacion.trim() } : {}), ...(v.nota?.trim() ? { nota: v.nota.trim() } : {}) }), 'Respuesta registrada')) { S.cajon = null; recargar(); } },
  'enviar-consejo': async (v, f) => {
    const k = S.d.consejos_lib.find((x) => x.id === f.dataset.id);
    const cuerpo = v.destino === 'uno' ? { mascotas: [v.mascota] } : v.destino === 'especie' ? { especie: k.especie } : {};
    if (v.destino === 'uno' && !v.mascota) return aviso('Elija el paciente', true);
    const r = await hacer(() => api('POST', `/api/consejos/${k.id}/enviar`, { ...cuerpo, ...(v.nota?.trim() ? { nota: v.nota.trim() } : {}) }),
      (x) => (x.enviados ? `Enviado a ${x.enviados} familia(s)${x.sms ? ` · ${x.sms} SMS` : ''}` : 'Ya lo recibieron en los últimos 30 días'));
    if (r) { S.cajon = null; recargar(); }
  },
  'nuevo-consejo': async (v) => {
    if (await hacer(() => api('POST', '/api/consejos', { categoria: v.categoria, titulo: v.titulo, texto: v.texto, ...(v.especie ? { especie: v.especie } : {}), ...(v.etapa ? { etapa: v.etapa } : {}) }), 'Consejo guardado en la biblioteca de su clínica')) { S.cajon = null; recargar(); }
  }
});
