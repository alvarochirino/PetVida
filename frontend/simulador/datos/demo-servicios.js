  // catálogo y servicios de demostración (los mismos que scripts/demo.js)
  (function sembrarServicios() {
    const { cl, cl2, vet, toby, pelusa, mishi, canela, extraIds, tels } = SEM;
    const item = (clin, tipo, nombre, precio, x = {}) => { const c = { id: uid(), clinica_id: clin, tipo, nombre, descripcion: x.descripcion ?? null, categoria: x.categoria ?? null, precio_centavos: precio,
      periodo: tipo === 'plan' ? 'mensual' : tipo === 'hospedaje' ? 'noche' : 'unico', stock: tipo === 'producto' ? (x.stock ?? 20) : null, detalle: x.detalle ?? {}, activo: true, creado_en: iso(Date.now() - 60 * 864e5) }; D.catalogo.push(c); return c.id; };
    const K = {
      tele: item(cl, 'teleconsulta', 'Teleconsulta veterinaria (30 min)', 12000, { descripcion: 'Videollamada con la Dra. Paola Rivero. Incluye indicaciones y receta digital.' }),
      planCan: item(cl, 'plan', 'Plan Bienestar Canino', 9900, { detalle: { coberturas: ['Consultas ilimitadas', 'Vacunas anuales', 'Desparasitación trimestral', '10 % de descuento en tienda'] } }),
      planFel: item(cl, 'plan', 'Plan Bienestar Felino', 8900, { detalle: { coberturas: ['Consultas ilimitadas', 'Vacunas anuales', 'Desparasitación trimestral'] } }),
      planPrem: item(cl, 'plan', 'Seguro Premium', 15900, { detalle: { coberturas: ['Todo el Plan Bienestar', 'Emergencias y ambulancia', 'Cirugías y hospitalización hasta Bs 5.000', 'Exámenes de laboratorio'] } }),
      hemo: item(cl, 'analisis', 'Hemograma completo', 12000, { detalle: { muestra: 'Sangre (ayuno de 8 h)', entrega: '24 h' } }),
      bioq: item(cl, 'analisis', 'Perfil bioquímico', 18000, { detalle: { muestra: 'Sangre (ayuno de 8 h)', entrega: '48 h' } }),
      copro: item(cl, 'analisis', 'Coprológico', 7000, { detalle: { muestra: 'Heces frescas', entrega: '24 h' } }),
      alimento: item(cl, 'producto', 'Alimento Premium 15 kg', 25000, { categoria: 'Alimentos', stock: 25 }), antipulgas: item(cl, 'producto', 'Antipulgas pipeta', 7000, { categoria: 'Medicamentos', stock: 12 }),
      juguete: item(cl, 'producto', 'Juguete interactivo', 8000, { categoria: 'Juguetes', stock: 18 }), shampoo: item(cl, 'producto', 'Shampoo medicado', 6500, { categoria: 'Higiene', stock: 10 }),
      snack: item(cl, 'producto', 'Snack saludable', 3500, { categoria: 'Alimentos', stock: 40 }), collar: item(cl, 'producto', 'Collar con placa QR', 9000, { categoria: 'Accesorios', stock: 3 }),
      hotel: item(cl, 'hospedaje', 'Hospedaje con patio', 12000, { descripcion: 'Habitación individual, dos paseos diarios y reporte con fotos.' }),
      paseo: item(cl, 'paseo', 'Paseo de 1 hora', 5000, { descripcion: 'Paseador capacitado, con seguimiento.' }), transp: item(cl, 'transporte', 'Transporte ida y vuelta', 6000, { descripcion: 'Recojo y entrega en domicilio (zona urbana).' })
    };
    item(cl2, 'analisis', 'Hemograma', 11000, { detalle: { muestra: 'Sangre' } }); item(cl2, 'producto', 'Alimento senior 10 kg', 21000, { categoria: 'Alimentos', stock: 8 });
    const propDe = (tel) => D.propietarios.find((x) => x.telefono === tel).id;
    const vetCtx = { clinicaId: cl, usuarioId: vet, rol: 'veterinario', modo: 'normal' };
    let ref = 1;
    const enDias = (d, h = 10) => { let t = inicioDiaLP(diaLP()) + d * 864e5 + h * 3600e3; if (t < Date.now() + 2 * 3600e3) t += 864e5; return iso(t); };
    const contratar = (tel, tipo, mid, items, x = {}, pasos = [], extra = {}) => {
      const { o, pg } = crearOrden({ propietarioId: propDe(tel), rol: 'propietario', modo: 'normal', clinicaId: null, usuarioId: null },
        { clinica_id: cl, tipo, mascota_id: mid, items, medio: x.medio ?? 'tarjeta', ...x });
      if (x.sinPagar) return o;
      confirmarPago(pg, 'DEMO-TRX-' + String(ref++).padStart(4, '0'));
      for (const e of pasos) { if (e === 'resultado_listo') { o.resultados = extra.resultados; o.validado_por = vet; o.validado_en = iso(ahora()); } cambiarOrden(o, e); }
      Object.assign(o.datos, extra.datos ?? {});
      return o;
    };
    const plan = contratar('+59170000021', 'plan', toby, [{ catalogo_id: K.planCan }]);
    plan.inicio = iso(Date.now() - 24 * 864e5); plan.fin = iso(Date.now() + 6 * 864e5);
    contratar('+59170000021', 'analisis', toby, [{ catalogo_id: K.hemo }], {}, ['muestra_tomada', 'en_proceso', 'resultado_listo'], { resultados: [
      { parametro: 'Eritrocitos', valor: '6.9', unidad: 'x10⁶/µL', ref_min: 5.5, ref_max: 8.5 }, { parametro: 'Hemoglobina', valor: '15.8', unidad: 'g/dL', ref_min: 12, ref_max: 18 },
      { parametro: 'Leucocitos', valor: '18.4', unidad: 'x10³/µL', ref_min: 6, ref_max: 17 }, { parametro: 'Plaquetas', valor: '310', unidad: 'x10³/µL', ref_min: 200, ref_max: 500 }] });
    contratar('+59170000021', 'teleconsulta', pelusa, [{ catalogo_id: K.tele }], { inicio: enDias(0, 18), nota: 'Estornuda desde hace dos días.' });
    contratar('+59170000021', 'producto', null, [{ catalogo_id: K.alimento }, { catalogo_id: K.juguete }], { entrega: 'delivery', direccion: 'Calle Los Tajibos 245, Equipetrol' }, ['preparando', 'en_camino', 'entregado']);
    contratar('+59170000021', 'producto', null, [{ catalogo_id: K.antipulgas, cantidad: 2 }], { entrega: 'retiro', medio: 'qr' });
    contratar('+59170000077', 'hospedaje', canela, [{ catalogo_id: K.hotel }], { inicio: enDias(3, 9), fin: enDias(5, 18), nota: 'Come dos veces al día; trae su cama.' });
    contratar('+59170000077', 'paseo', canela, [{ catalogo_id: K.paseo }], { inicio: enDias(1, 8) }, ['confirmada'], { datos: { personal: 'Luis Gutiérrez (paseador)' } });
    contratar('+59170000055', 'analisis', mishi, [{ catalogo_id: K.copro }], { medio: 'billetera' });
    const compras = [[K.alimento, 2], [K.antipulgas, 1], [K.juguete, 1], [K.alimento, 1], [K.shampoo, 1], [K.snack, 3], [K.alimento, 1], [K.antipulgas, 2], [K.snack, 2], [K.juguete, 2]];
    compras.forEach(([c, n], i) => contratar(tels[i % tels.length], 'producto', null, [{ catalogo_id: c, cantidad: n }], { entrega: i % 2 ? 'retiro' : 'delivery', direccion: 'Barrio Equipetrol, calle ' + (10 + i) }, i % 3 ? ['preparando', 'listo_retiro', 'entregado'] : ['preparando', 'en_camino', 'entregado']));
    [[0, K.planCan], [1, K.planFel], [2, K.planPrem], [5, K.planCan]].forEach(([i, p]) => contratar(tels[i], 'plan', extraIds[i], [{ catalogo_id: p }]));
    D.auditoria.length = 0; D.mensajes.length = 0;
    void vetCtx;
  })();

