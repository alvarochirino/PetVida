// Móvil · Formularios de la app: pedir cita.
Object.assign(F, {
  'app-cita': async (v) => {
    const p = S.d.pedir;
    const r = await hacer(() => api('POST', '/api/app/citas', { mascota_id: S.param, clinica_id: v.clinica_id, inicio: enLaPaz(p.dia, p.hora), motivo: v.motivo, ...(v.nota ? { nota: v.nota } : {}) }));
    if (r) { notificar('PetVida', `Solicitud enviada para el ${diaCorto(p.dia)} a las ${p.hora}. La clínica la confirmará.`); ir('app', 'historial', S.param); }
  }
});
