// Móvil · Cuidado integral: acciones de la app (urgencia, domicilio, dosis, consejos, traspaso, seguros).
Object.assign(A, {
  // app: urgencias
  'urg-tipo': (d) => { S.d.urg.tipo = d.k; render(); },
  'urg-sintoma': (d) => { const l = S.d.urg.sintomas; S.d.urg.sintomas = l.includes(d.k) ? l.filter((x) => x !== d.k) : [...l, d.k]; render(); },
  'urg-clinica': (d) => { S.d.urg.clinica = d.id; render(); },
  'urg-pedir': async () => {
    const u = S.d.urg, m = mascotaSel(), mias = clinicasDe(m);
    const dir = (S.d.directorio ?? []).filter((c) => c.servicios.includes(u.tipo));
    const clinica = u.clinica && dir.some((c) => c.id === u.clinica) ? u.clinica : dir.find((c) => mias.includes(c.id))?.id;
    const sintomas = [...u.sintomas, u.detalle.trim()].filter(Boolean).join('. ');
    if (!clinica) return aviso('Elija una clínica', true);
    if (sintomas.length < 3) return aviso('Marque qué le pasa o escríbalo en pocas palabras', true);
    if (u.tipo === 'ambulancia' && u.direccion.trim().length < 5) { aviso('Escriba la dirección donde recoger a su mascota', true); S.enfocar = '#urg-dir'; return render(); }
    const r = await hacer(() => api('POST', '/api/app/urgencias', { clinica_id: clinica, tipo: u.tipo, mascota_id: m.id, sintomas, ...(u.tipo === 'ambulancia' ? { direccion: u.direccion.trim() } : {}) }));
    if (!r) return;
    S.d.urg = { tipo: 'emergencia', sintomas: [], detalle: '', direccion: '', depto: u.depto };
    await cargarOrdenes();
    notificar('PetVida · Urgencia', `Avisamos a la clínica.${r.telefonoClinica ? ` Teléfono: ${r.telefonoClinica}` : ''}`);
  },
  // app: domicilio
  'dom-item': (d) => { S.d.dom.item = d.id; render(); },
  'dom-dia': (d) => { S.d.dom.dia = d.k; render(); },
  'dom-hora': (d) => { S.d.dom.hora = d.k; render(); },
  'dom-pagar': (d) => {
    const m = mascotaSel(), x = S.d.dom, p = S.d.catalogoApp.find((c) => c.id === d.id);
    if (x.direccion.trim().length < 5) { aviso('Escriba la dirección de la visita', true); S.enfocar = '#dom-dir'; return render(); }
    abrirPago({ tipo: 'domicilio', clinica_id: p.clinica_id, mascota_id: m.id, items: [{ catalogo_id: p.id, cantidad: 1, nombre: p.nombre, precio: p.precio_centavos }], inicio: enLaPaz(x.dia, x.hora),
      direccion: x.direccion.trim(), nota: x.nota, titulo: `${p.nombre} · ${m.nombre}`, detalle: `${capital(diaCorto(x.dia))} a las ${x.hora} · ${x.direccion.trim()}`, volver: 'domicilio_app' });
  },
  // app: tratamientos
  'app-dosis': async (d) => {
    if (await hacer(() => api('POST', '/api/app/dosis/' + d.id, { estado: d.k }), d.k === 'aplicada' ? '¡Muy bien! Dosis registrada' : 'Anotado. Si falta más de una dosis, avise a su clínica')) { await cargarTratamientos(); render(); }
  },
  // app: consejos
  'cons-util': async (d) => { if (await hacer(() => api('POST', `/api/app/consejos/${d.id}/leido`, { util: true }), '¡Gracias! Se lo contamos a su veterinaria')) { await cargarConsejos(); render(); } },
  'cons-leido': async (d) => { if (await hacer(() => api('POST', `/api/app/consejos/${d.id}/leido`, {}))) { await cargarConsejos(); render(); } },
  // app: traspasos
  'tras-mascota': (d) => { S.d.tras.mascota = d.id; S.d.tras.destino = null; render(); },
  'tras-modo': (d) => { S.d.tras.modo = d.k; render(); },
  'tras-destino': (d) => { S.d.tras.destino = d.id; render(); },
  'tras-enviar': async () => {
    const T = S.d.tras, m = mascotaApp(T.mascota) ?? S.d.mascotas[0], origen = T.origen && clinicasDe(m).includes(T.origen) ? T.origen : clinicasDe(m)[0];
    const r = await hacer(() => api('POST', '/api/app/traspasos', { mascota_id: m.id, destino_id: T.destino, modo: T.modo, ...(T.modo === 'trasladar' ? { origen_id: origen } : {}), ...(T.motivo.trim() ? { motivo: T.motivo.trim() } : {}) }),
      'Solicitud enviada: la clínica la revisará');
    if (r) { S.d.tras = { modo: 'trasladar', depto: T.depto, motivo: '', mascota: m.id }; recargar(); }
  },
  'tras-cancelar': async (d) => { if (await hacer(() => api('POST', `/api/app/traspasos/${d.id}/cancelar`), 'Solicitud cancelada')) recargar(); },
  // app: seguros externos
  'pol-form': (d) => { S.d.polForm = d.k === '1'; render(); },
  'pol-baja': async (d) => { if (await hacer(() => api('POST', `/api/app/polizas/${d.id}/baja`), 'Póliza dada de baja')) recargar(); }
});
