  // ------------------------------------------------------------------ cuidado integral (equivalente a 004_cuidado_integral.sql)
  const DEPTOS = ['La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosí', 'Chuquisaca', 'Tarija', 'Beni', 'Pando'];
  const AVISOS = {
    emergencia: { recibida: (o) => `La clínica ${o.clinica} recibió la alerta de ${o.mascota} y les espera${o.eta ? ` (llegada estimada en ${o.eta} min)` : ''}.`,
      en_atencion: (o) => `${o.mascota} ya está siendo atendido en ${o.clinica}.`, derivada: (o) => `${o.clinica} derivó a ${o.mascota} a otro centro. Le llamarán con los detalles.` },
    ambulancia: { asignada: (o) => `Ambulancia asignada para ${o.mascota}${o.unidad ? `: ${o.unidad}` : ''}.`, en_camino: (o) => `La ambulancia va en camino a recoger a ${o.mascota}${o.eta ? ` (unos ${o.eta} min)` : ''}.`,
      en_sitio: () => 'La ambulancia llegó a su dirección.', trasladando: (o) => `${o.mascota} va camino a ${o.clinica}.` },
    domicilio: { confirmada: (o) => `Visita a domicilio para ${o.mascota} confirmada.`, en_camino: (o) => `El equipo de ${o.clinica} va camino a su domicilio.` }
  };
  const sinDemoS = (t) => String(t ?? '').replace(' (demostración)', '');
  const consiente = (cid, mid, alcance = 'atencion') => D.consentimientos.some((c) => c.clinica_id === cid && c.mascota_id === mid && c.alcance === alcance && vigente(c));
  function vincularPaciente(cid, mid) {
    const pc = D.pacientes.find((y) => y.clinica_id === cid && y.mascota_id === mid);
    if (pc) { Object.assign(pc, { estado: 'activo', trasladado_en: null, trasladado_a: null }); return false; }
    let n = D.pacientes.filter((y) => y.clinica_id === cid).length + 1;
    while (D.pacientes.some((y) => y.clinica_id === cid && y.historia_numero === 'H-' + String(n).padStart(5, '0'))) n++;
    D.pacientes.push({ clinica_id: cid, mascota_id: mid, historia_numero: 'H-' + String(n).padStart(5, '0'), estado: 'activo', creado_en: iso(ahora()) });
    return true;
  }
  const consentir = (mid, cid, alcance, horas = null) => D.consentimientos.push({ id: uid(), mascota_id: mid, clinica_id: cid, alcance, vigente_hasta: horas ? iso(Date.now() + horas * 3600e3) : null, otorgado_en: iso(ahora()), revocado_en: null });
  const soloAdmin = (ctx) => { if (ctx.modo === 'soporte') falla(403, 'soporte_solo_lectura', 'El acceso de soporte es de sólo lectura'); };

