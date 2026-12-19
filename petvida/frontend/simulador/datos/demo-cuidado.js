  // ---- datos de demostración (los mismos que scripts/demo.js)
  (function sembrarCuidado() {
    const { cl, cl2, vet, toby, pelusa, mishi, canela, extraIds, tels } = SEM;
    Object.assign(clinica(cl), { departamento: 'Santa Cruz', ciudad: 'Santa Cruz de la Sierra', telefono: '+591 70000300', emergencias_24h: true, en_directorio: true });
    Object.assign(clinica(cl2), { departamento: 'Cochabamba', ciudad: 'Cochabamba', telefono: '+591 70000400', emergencias_24h: true, en_directorio: true });
    D.pacientes.forEach((pc) => { pc.estado ??= 'activo'; });
    const item = (clin, tipo, nombre, precio, descripcion = null) => { const c = { id: uid(), clinica_id: clin, tipo, nombre, descripcion, categoria: null, precio_centavos: precio, periodo: 'unico', stock: null, detalle: {}, activo: true, creado_en: iso(Date.now() - 60 * 864e5) }; D.catalogo.push(c); return c.id; };
    item(cl, 'domicilio', 'Consulta veterinaria a domicilio', 25000, 'La Dra. Rivero va a su casa: examen, indicaciones y receta (zona urbana).');
    const domVac = item(cl, 'domicilio', 'Vacunación a domicilio', 18000, 'Aplicación de vacunas en casa, ideal para gatos y mascotas mayores.');
    item(cl, 'ambulancia', 'Ambulancia veterinaria (zona urbana)', 20000, 'Recojo con camilla y oxígeno; tarifa base, se cobra en la clínica.');
    item(cl, 'emergencia', 'Atención de emergencia 24 h (tarifa base)', 30000, 'Triaje y estabilización. Estudios y medicamentos se cobran aparte.');
    item(cl2, 'emergencia', 'Emergencias 24 h (tarifa base)', 28000, 'Atención inmediata, también a pacientes de otras ciudades.');
    item(cl2, 'ambulancia', 'Ambulancia (Cercado)', 18000);
    const propDe = (tel) => D.propietarios.find((x) => x.telefono === tel).id;
    const pctx = (tel) => ({ propietarioId: propDe(tel), rol: 'propietario', modo: 'normal', clinicaId: null, usuarioId: null });
    const recep = D.usuarios.find((u) => u.email === 'recepcion@demo.kuravet.bo').id;
    const caja = D.usuarios.find((u) => u.email === 'caja@demo.kuravet.bo').id;
    const vctx = { clinicaId: cl, usuarioId: vet, rol: 'veterinario', modo: 'normal' };
    const enDias = (d, h = 10) => { let t = inicioDiaLP(diaLP()) + d * 864e5 + h * 3600e3; if (t < Date.now() + 2 * 3600e3) t += 864e5; return iso(t); };
    const { o: dom, pg } = crearOrden(pctx('+59170000055'), { clinica_id: cl, tipo: 'domicilio', mascota_id: mishi, items: [{ catalogo_id: domVac }], medio: 'qr', inicio: enDias(1, 16),
      direccion: 'Av. Busch 1450, edificio Torre Azul, piso 3', nota: 'Mishi se esconde: mejor que vengan dos personas.' });
    confirmarPago(pg, 'DEMO-TRX-0901'); void dom;
    solicitarUrgencia(pctx(tels[0]), { clinica_id: cl, tipo: 'emergencia', mascota_id: extraIds[0], sintomas: 'Comió una barra de chocolate amargo hace unos 30 minutos. Está inquieto.' });
    const { o: amb } = solicitarUrgencia(pctx(tels[11]), { clinica_id: cl, tipo: 'ambulancia', mascota_id: extraIds[11], sintomas: 'Lo atropelló una moto; no apoya la pata trasera derecha.', direccion: 'Av. Cristo Redentor, 4.º anillo, frente al surtidor' });
    cambiarOrden(amb, 'asignada'); cambiarOrden(amb, 'en_camino'); Object.assign(amb.datos, { unidad: 'Unidad 2 · chofer Marco Rojas', eta_min: 12 });
    void recep;
    const hoy8 = iso(inicioDiaLP(diaLP()) + 8 * 3600e3);
    const { t } = crearTratamiento(vctx, { mascota_id: canela, diagnostico: 'Distensión leve de ligamento de rodilla izquierda',
      indicaciones: 'Reposo relativo: paseos cortos con correa, sin saltos ni escaleras durante 10 días. Si deja de apoyar la pata, llame a la clínica.',
      medicamentos: [{ medicamento: 'Meloxicam suspensión 1,5 mg/ml', dosis: '0,7 ml', via: 'oral, con comida', cada_horas: 24, dias: 5, lugar: 'casa', desde: hoy8 },
        { medicamento: 'Láser terapéutico y fisioterapia', dosis: '1 sesión de 20 min', via: 'en la clínica', cada_horas: 48, dias: 6, lugar: 'clinica', desde: enDias(0, 11) }] });
    const primera = D.dosis.filter((d) => d.tratamiento_id === t.id && d.lugar === 'casa').sort((a, b) => a.programada_para.localeCompare(b.programada_para))[0];
    if (Date.parse(primera.programada_para) < Date.now() + 2 * 3600e3) registrarDosis(pctx('+59170000077'), primera.id, { estado: 'aplicada', nota: 'Se la di con el desayuno.' });
    const rocky = D.mascotas.find((m) => m.nombre === 'Rocky').id;
    solicitarTraspaso(pctx('+59170000077'), { mascota_id: rocky, destino_id: cl, origen_id: cl2, modo: 'trasladar', motivo: 'Nos mudamos a Santa Cruz; queremos que lo atiendan en Los Pinos con su historial.' });
    const fecha = (d) => sumarDias(diaLP(), d);
    const polToby = registrarPoliza(pctx('+59170000021'), { mascota_id: toby, aseguradora: 'Aseguradora Andina (ficticia)', numero: 'MSV-2026-004512', tipo: 'viaje',
      coberturas: ['Emergencias', 'Ambulancia', 'Hospitalización hasta 3 días', 'Medicamentos'], tope_centavos: 300000, deducible_centavos: 10000, vigente_desde: fecha(-30), vigente_hasta: fecha(150),
      departamentos: ['Santa Cruz', 'Cochabamba', 'La Paz'], telefono_asistencia: '+591 800100000' });
    registrarPoliza(pctx('+59170000077'), { mascota_id: canela, aseguradora: 'Seguros del Oriente (ficticia)', numero: 'SO-SALUD-88231', tipo: 'salud', coberturas: ['Consultas', 'Cirugías', 'Laboratorio'],
      tope_centavos: 500000, deducible_centavos: 15000, vigente_desde: fecha(-90), vigente_hasta: fecha(275), departamentos: ['Santa Cruz'], telefono_asistencia: '+591 800100200' });
    const cctx = { clinicaId: cl, usuarioId: caja, rol: 'finanzas', modo: 'normal' };
    const rec = { id: uid(), poliza_id: polToby.id, clinica_id: cl, mascota_id: toby, orden_id: null, descripcion: 'Consulta y gotas óticas por otitis externa', monto_centavos: 23500, estado: 'presentado', autorizacion: null, nota: null, creado_por: caja, creado_en: iso(Date.now() - 2 * 864e5), actualizado_en: iso(Date.now() - 2 * 864e5) };
    D.reclamos.push(rec); estadoReclamo(cctx, rec.id, { estado: 'autorizado', autorizacion: 'AUT-55821', nota: 'Autorizado por teléfono; reembolso en 5 días hábiles.' });
    const C = [['alimentacion', 'canino', null, 'Alimentos que su perro nunca debe comer', 'Chocolate, uvas y pasas, cebolla, ajo, xilitol (chicles y dulces sin azúcar), alcohol y huesos cocidos pueden intoxicarlo o lastimarlo. Si come alguno, llame a su veterinaria aunque todavía no tenga síntomas.'],
      ['alimentacion', 'felino', null, 'La leche no es para gatos adultos', 'La mayoría de los gatos adultos no digiere bien la lactosa: la leche de vaca suele causarles diarrea. Ofrézcale agua fresca todos los días, mejor en un bebedero alejado de su comida y de su arenero.'],
      ['alimentacion', null, null, 'Agua fresca, siempre', 'Cambie el agua al menos dos veces al día y lave el recipiente. En días de calor ponga un segundo bebedero a la sombra y, si sale de paseo o de viaje, lleve agua para su mascota.'],
      ['alimentacion', 'canino', 'cachorro', 'Las comidas del cachorro', 'Los cachorros comen porciones pequeñas de alimento para cachorros, tres o cuatro veces al día. Cuándo pasar a dos comidas depende del tamaño de la raza: consúltelo en su control. Cambie de alimento de a poco, mezclándolo durante unos siete días.'],
      ['alimentacion', null, 'senior', 'Mascotas mayores, dieta a medida', 'Con la edad cambian sus necesidades: suelen moverse menos y subir de peso, o al contrario perder masa muscular. Pida en su control que le indiquen el alimento y la porción adecuados, y pésela cada mes.'],
      ['alimentacion', 'conejo', null, 'Heno sin límite para su conejo', 'El heno de buena calidad debe ser la base de su dieta y estar siempre disponible: desgasta sus dientes, que crecen toda la vida, y cuida su digestión. Complemente con hojas verdes y poca cantidad de alimento balanceado.'],
      ['salud', 'felino', null, 'Lirios y azucenas: peligro para gatos', 'Todas las partes del lirio y la azucena —incluso el polen o el agua del florero— pueden causar una falla renal grave en los gatos. Si su gato tuvo contacto con ellos, llévelo a la veterinaria de inmediato.'],
      ['salud', null, null, 'Señales de golpe de calor', 'Jadeo intenso, babeo, encías muy rojas, tambaleo o decaimiento. Llévelo a la sombra, mójelo con agua fresca (no helada) y vaya a la veterinaria. Nunca lo deje dentro de un auto cerrado, ni por unos minutos.'],
      ['cuidado', 'canino', null, 'Paseos sin quemarse las patitas', 'Si el asfalto le quema el dorso de la mano en siete segundos, también quema sus almohadillas. En temporada de calor pasee temprano en la mañana o al atardecer, y prefiera el pasto o la tierra.'],
      ['cuidado', null, null, 'Sonrisa sana: cepillado dental', 'Cepíllele los dientes varias veces por semana con un cepillo suave y pasta para mascotas (nunca pasta para personas). El sarro causa mal aliento, dolor e infecciones; en cada control pida que revisen su boca.'],
      ['cuidado', 'felino', null, 'Arenero limpio, gato feliz', 'Retire los desechos todos los días y lave el arenero cada semana con agua y jabón suave. Lo ideal es un arenero por gato y uno adicional, en un lugar tranquilo y lejos de su comida.'],
      ['cuidado', null, null, 'Antiparasitarios al día', 'Las pulgas, garrapatas y parásitos internos transmiten enfermedades a su mascota y a su familia. Siga el calendario de desparasitación que le indique su veterinaria y anótelo en PetVida.'],
      ['cuidado', null, null, 'Placa y microchip: para que siempre vuelva a casa', 'Use un collar con placa y su número de celular, y pida en la clínica que lean o coloquen un microchip. Si se pierde, la veterinaria que lo encuentre podrá contactarle.'],
      ['cuidado', null, null, 'Antes de viajar con su mascota', 'Lleve su carnet de vacunas, una transportadora ventilada, agua y su alimento habitual. Registre su seguro de viaje en PetVida y revise en la app qué clínicas atienden emergencias 24 horas en el departamento al que viaja.'],
      ['recreacion', 'canino', null, 'Juegos de olfato en casa', 'Esconda premios en distintos rincones o use una alfombra olfativa. Diez minutos olfateando cansan tanto como un paseo y ayudan a bajar la ansiedad, sobre todo en días de lluvia.'],
      ['recreacion', 'felino', null, 'Jugar a cazar', 'Dos o tres sesiones cortas al día con una caña o una pelotita imitan la caza. Termine dejándole "atrapar" el juguete y ofrézcale su comida: así se relaja y duerme mejor.'],
      ['recreacion', 'felino', null, 'Rascadores y alturas', 'Los gatos necesitan rascar y mirar desde lo alto. Un rascador estable cerca de donde duerme y una repisa junto a la ventana protegen sus muebles y le dan seguridad.'],
      ['recreacion', 'canino', 'senior', 'Ejercicio suave para perros mayores', 'Prefiera paseos más cortos y frecuentes, sobre superficies blandas, y evite saltos y escaleras. Si nota rigidez o que se cansa antes, coménteselo a su veterinaria.']];
    C.forEach(([categoria, especie, etapa, titulo, texto]) => D.consejos.push({ id: uid(), clinica_id: null, categoria, especie, etapa, titulo, texto, activo: true, creado_en: iso(Date.now() - 400 * 864e5) }));
    const kId = (t2) => D.consejos.find((k) => k.titulo === t2).id;
    enviarConsejo(vctx, kId('Paseos sin quemarse las patitas'), { mascotas: [toby, canela], nota: 'Esta semana se esperan 38 °C en Santa Cruz.' });
    enviarConsejo(vctx, kId('Lirios y azucenas: peligro para gatos'), { mascotas: [pelusa, mishi] });
    enviarConsejo(vctx, kId('Juegos de olfato en casa'), { mascotas: [toby], nota: 'Ideal mientras se recupera de la otitis.' });
    const leido = D.enviados.find((e) => e.mascota_id === toby && D.consejos.find((k) => k.id === e.consejo_id).titulo.startsWith('Paseos'));
    Object.assign(leido, { leido_en: iso(ahora()), util: true });
    void soloAdmin;
    D.auditoria.length = 0; D.mensajes.length = 0;
  })();

