// Móvil · Cuidado integral: formulario de póliza externa.
Object.assign(F, {
  'app-poliza': async (v) => {
    const departamentos = DEPARTAMENTOS.filter((d) => v['dep_' + d]);
    const r = await hacer(() => api('POST', '/api/app/polizas', { mascota_id: v.mascota_id, aseguradora: v.aseguradora, numero: v.numero, tipo: v.tipo, vigente_desde: v.vigente_desde, vigente_hasta: v.vigente_hasta,
      tope_centavos: Math.round(num(v.tope) * 100), deducible_centavos: Math.round((num(v.deducible) ?? 0) * 100), departamentos,
      coberturas: (v.coberturas ?? '').split(',').map((x) => x.trim()).filter(Boolean), ...(v.telefono_asistencia?.trim() ? { telefono_asistencia: v.telefono_asistencia.trim() } : {}) }), 'Póliza registrada');
    if (r) { S.d.polForm = false; recargar(); }
  }
});
