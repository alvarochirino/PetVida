  // ---- urgencias
  function solicitarUrgencia(ctx, b) {
    if (!['emergencia', 'ambulancia'].includes(b.tipo)) falla(400, 'datos_invalidos', 'body/tipo must be equal to one of the allowed values');
    if (!b.mascota_id || !misMascotas(ctx).includes(b.mascota_id)) falla(409, 'KV010', 'mascota ajena');
    const cl = clinica(b.clinica_id);
    if (!cl || !['piloto', 'activa'].includes(cl.estado)) falla(409, 'KV033', 'la clínica no está recibiendo pedidos');
    const c = D.catalogo.filter((k) => k.clinica_id === cl.id && k.tipo === b.tipo && k.activo).sort((x, y) => x.precio_centavos - y.precio_centavos)[0];
    if (!c) falla(409, 'KV040', `esa clínica no ofrece ${b.tipo === 'ambulancia' ? 'ambulancia' : 'atención de emergencia'} por PetVida`);
    const at = D.consentimientos.some((x) => x.mascota_id === b.mascota_id && x.clinica_id === cl.id && x.alcance === 'atencion' && !x.revocado_en);
    if (!at && !cl.emergencias_24h) falla(409, 'KV040', 'esa clínica no atiende a su mascota; elija una con emergencias 24 h');
    if (String(b.sintomas ?? '').trim().length < 3) falla(409, 'KV042', 'cuéntenos brevemente qué le pasa');
    if (b.tipo === 'ambulancia' && String(b.direccion ?? '').trim().length < 5) falla(409, 'KV037', 'indique dónde recoger a su mascota');
    if (D.ordenes.some((o) => o.mascota_id === b.mascota_id && ['emergencia', 'ambulancia'].includes(o.tipo) && URGENCIA_ABIERTA.includes(o.estado))) falla(409, 'KV041', 'ya hay una urgencia abierta para esta mascota');
    let nuevo = false;
    if (!at) { nuevo = vincularPaciente(cl.id, b.mascota_id); consentir(b.mascota_id, cl.id, 'atencion'); consentir(b.mascota_id, cl.id, 'historial', 72); }
    const o = { id: uid(), clinica_id: cl.id, propietario_id: ctx.propietarioId, mascota_id: b.mascota_id, tipo: b.tipo, estado: b.tipo === 'emergencia' ? 'alerta' : 'solicitada', inicio: iso(ahora()), fin: null,
      entrega: null, direccion: String(b.direccion ?? '').trim() || null, nota: String(b.sintomas).trim().slice(0, 500), total_centavos: c.precio_centavos,
      datos: { pago: 'en_clinica', en_viaje: !at, nuevo_paciente: nuevo }, resultados: null, validado_por: null, validado_en: null, creado_en: iso(ahora()), actualizado_en: iso(ahora()),
      items: [{ catalogo_id: c.id, nombre: c.nombre, cantidad: 1, precio_centavos: c.precio_centavos }] };
    D.ordenes.push(o);
    auditar({ ...ctx, clinicaId: cl.id }, 'urgencia', 'orden', o.id, { tipo: b.tipo, en_viaje: !at });
    return { o, nuevo, cl };
  }
  ruta('POST', '/api/app/urgencias', ['propietario'], ({ ctx, body }) => {
    req(body, ['clinica_id', 'tipo', 'mascota_id', 'sintomas']);
    const { o, nuevo, cl } = solicitarUrgencia(ctx, body);
    const pr = D.propietarios.find((x) => x.id === ctx.propietarioId);
    notificar(pr.telefono, 'urgencia', `PetVida: avisamos a ${sinDemoS(cl.nombre)} de la urgencia de ${mascota(o.mascota_id).nombre}.${cl.telefono ? ` Si empeora, llame al ${cl.telefono}.` : ''}`);
    return [201, { ordenId: o.id, nuevoPaciente: nuevo, telefonoClinica: cl.telefono ?? null }];
  });

