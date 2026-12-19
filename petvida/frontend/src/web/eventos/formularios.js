// Web · Formularios del portal: pacientes, actos, vacunas, citas, cobros, usuarios, accesos y catálogo.
Object.assign(F, {
  'buscar-global': (v) => { S.d.buscar = v.q; ir('clinica', 'pacientes'); },
  paciente: async (v) => {
    const mascota = { nombre: v.m_nombre, especie: v.especie };
    for (const [k, c] of [['raza', 'raza'], ['sexo', 'sexo'], ['nacimiento_estimado', 'nacimiento'], ['microchip', 'microchip'], ['alergias', 'alergias']]) if (v[c]) mascota[k] = v[c];
    const r = await hacer(() => api('POST', '/api/pacientes', { propietario: { nombre: v.p_nombre, telefono: v.p_tel.replace(/\s/g, '') }, mascota }), (x) => `Paciente registrado: historia ${x.historia}`);
    if (r) { S.cajon = null; S.fichaTab = 'historia'; ir('clinica', 'ficha', r.mascotaId); }
  },
  vincular: async (v) => {
    const r = await hacer(() => api('POST', '/api/pacientes/vincular', { codigo: v.codigo.trim().toUpperCase() }), 'Paciente vinculado: historial visible 24 h');
    if (r) { S.cajon = null; S.fichaTab = 'historia'; ir('clinica', 'ficha', r.mascotaId); }
  },
  acto: async (v, f) => {
    const contenido = Object.fromEntries(CAMPOS_ACTO.map(([k]) => [k, v[k]?.trim()]).filter(([, x]) => x));
    const id = f.dataset.id;
    const cuerpo = { motivo: v.motivo, contenido, ...(v.indicaciones?.trim() ? { indicaciones_propietario: v.indicaciones.trim() } : {}) };
    const r = id ? await hacer(() => api('PATCH', '/api/actos/' + id, cuerpo), 'Borrador guardado')
      : await hacer(() => api('POST', `/api/pacientes/${S.param}/actos`, { tipo: v.tipo, ...cuerpo }), 'Borrador creado. Fírmelo cuando esté completo.');
    if (r) { S.cajon = null; S.fichaTab = 'historia'; recargar(); }
  },
  adenda: async (v, f) => { if (await hacer(() => api('POST', `/api/actos/${f.dataset.id}/adendas`, { texto: v.texto }), 'Adenda agregada')) { S.cajon = null; recargar(); } },
  vacuna: async (v) => {
    const cuerpo = { vacuna: v.vacuna, lote: v.lote, aplicada_en: v.aplicada_en, ...(v.proxima_en ? { proxima_en: v.proxima_en } : {}), ...(v.recordar && v.proxima_en ? { recordar_dias_antes: Number(v.dias || 0) } : {}) };
    const r = await hacer(() => api('POST', `/api/pacientes/${S.param}/vacunaciones`, cuerpo), (x) => x.recordatorio ? `Vacuna registrada. Recordatorio programado para el ${fechaHora(x.recordatorio.programado_para)}` : 'Vacuna registrada');
    if (r) { S.cajon = null; S.fichaTab = 'vacunas'; recargar(); }
  },
  cita: async (v) => {
    const r = await hacer(() => api('POST', '/api/citas', { mascota_id: v.mascota_id, inicio: enLaPaz(v.dia, v.hora), duracion_min: Number(v.duracion_min), motivo: v.motivo }), `Cita agendada para el ${fecha(v.dia)} a las ${v.hora}`);
    if (r) { S.cajon = null; if (S.vista === 'agenda') { S.d.agFecha = v.dia; ir('clinica', 'agenda'); } else recargar(); }
  },
  cobro: async (v) => {
    const medio = S.d.medio ?? 'qr', monto = Math.round(Number(String(v.monto).replace(',', '.')) * 100);
    const r = await hacer(() => api('POST', '/api/pagos', { concepto: v.concepto, monto_centavos: monto, medio, ...(v.mascota_id ? { mascota_id: v.mascota_id } : {}) }), medio === 'qr' ? null : 'Cobro registrado');
    if (!r) return;
    S.d.cobroPre = null; S.d.cajaFecha = hoy();
    if (medio === 'qr') S.d.qr = { id: r.id, concepto: v.concepto, monto, estado: r.estado, vence: r.vence_en };
    recargar();
  },
  usuario: async (v) => {
    const r = await hacer(() => api('POST', '/api/usuarios', { email: v.email, nombre: v.nombre, rol: v.rol, ...(v.matricula ? { matricula: v.matricula } : {}) }), 'Cuenta creada');
    if (r) { S.d.claveNueva = { email: v.email, clave: r.claveTemporal }; recargar(); }
  },
  clinica: async (v) => {
    const r = await hacer(() => api('POST', '/api/ocoro/clinicas', { nombre: v.nombre, subdominio: v.subdominio, plan: v.plan, fundadora: !!v.fundadora, admin: { nombre: v.a_nombre, email: v.a_email } }), 'Clínica dada de alta');
    if (r) { S.cajon = null; S.d.claveClinica = { email: v.a_email, clave: r.claveTemporalAdmin }; recargar(); }
  },
  acceso: async (v) => { if (await hacer(() => api('POST', '/api/ocoro/accesos-soporte', v), 'Solicitud enviada: la clínica debe aprobarla')) recargar(); },
  resultados: async (v, f, boton) => {
    const res = [];
    for (let i = 0; i < Number(v.n); i++) {
      if (!v['p' + i]?.trim() || !v['v' + i]?.trim()) continue;
      const r = { parametro: v['p' + i].trim(), valor: v['v' + i].trim() };
      if (v['u' + i]?.trim()) r.unidad = v['u' + i].trim();
      if (num(v['a' + i]) != null && num(v['b' + i]) != null) { r.ref_min = num(v['a' + i]); r.ref_max = num(v['b' + i]); }
      res.push(r);
    }
    if (!res.length) return aviso('Cargue al menos un parámetro con su valor', true);
    const validar = boton === 'validar';
    if (await hacer(() => api('PATCH', '/api/ordenes/' + f.dataset.id, { resultados: res, ...(validar ? { estado: 'resultado_listo' } : {}) }), validar ? 'Resultados validados y publicados en la app' : 'Resultados guardados sin publicar')) { S.cajon = null; recargar(); }
  },
  personal: async (v, f) => { if (await hacer(() => api('PATCH', '/api/ordenes/' + f.dataset.id, { personal: v.personal, reporte: v.reporte }), 'Datos guardados; la familia los ve en la app')) { S.cajon = null; recargar(); } },
  item: async (v, f) => {
    const tipo = v.tipo ?? S.cajon?.tipo, id = f.dataset.id;
    const cuerpo = { nombre: v.nombre, precio_centavos: Math.round(num(v.precio) * 100), ...(v.descripcion?.trim() ? { descripcion: v.descripcion.trim() } : {}) };
    if (tipo === 'producto') { cuerpo.categoria = v.categoria; cuerpo.stock = Number(v.stock); }
    if (tipo === 'plan') cuerpo.detalle = { coberturas: (v.coberturas ?? '').split('\n').map((x) => x.trim()).filter(Boolean) };
    if (tipo === 'analisis') cuerpo.detalle = { muestra: v.muestra };
    const r = id ? await hacer(() => api('PATCH', '/api/catalogo/' + id, cuerpo), 'Cambios guardados') : await hacer(() => api('POST', '/api/catalogo', { tipo, ...cuerpo }), 'Publicado en la app');
    if (r) { S.cajon = null; recargar(); }
  },
  stock: async (v, f) => { if (await hacer(() => api('PATCH', '/api/catalogo/' + f.dataset.id, { stock: Number(v.stock) }), 'Stock actualizado')) recargar(); }
});
