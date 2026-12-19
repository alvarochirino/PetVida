// Web · Clínica · Ficha del paciente: historia clínica, vacunas, citas, cobros, tratamientos y seguros.
Object.assign(CARGAS, {
  ficha: async () => {
    const [f, t, p] = await Promise.all([api('GET', '/api/pacientes/' + S.param), tiene(...CLINICO) || soporte() ? api('GET', '/api/tratamientos?mascota_id=' + S.param) : null, api('GET', '/api/polizas?mascota_id=' + S.param)]);
    S.d.ficha = { ...f, tratamientos: t?.tratamientos ?? [], polizas: p.polizas, reclamos: p.reclamos };
  }
});

Object.assign(VISTAS, {
  ficha() {
    const { mascota: m, actos, vacunas, citas, servicios = [], tratamientos = [], polizas = [] } = S.d.ficha;
    const tab = S.fichaTab, clin = tiene(...CLINICO) || soporte();
    const pest = [['historia', `Historia clínica${clin ? ` (${actos.length})` : ''}`], ['vacunas', `Vacunas (${vacunas.length})`], ...(clin ? [['tratamientos', `Tratamientos (${tratamientos.length})`]] : []),
      ['servicios', `Servicios (${servicios.length})`], ['seguros', `Seguros (${polizas.length})`], ['citas', `Citas (${citas.length})`]]
      .map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-a="ficha-tab" data-k="${k}">${t}</button>`).join('');
    let cuerpo = '';
    if (tab === 'historia') {
      if (!clin) cuerpo = `<div class="aviso">Su rol ve los datos del paciente, vacunas, servicios y citas. Los diagnósticos y tratamientos los ven sólo veterinarios y administración.</div>`;
      else cuerpo = (tiene(...CLINICO) ? `<div class="row-between" style="margin-bottom:12px"><span class="small muted">Los actos firmados no se modifican: las correcciones quedan como adendas.</span><button class="btn primario" data-a="cajon" data-k="acto">${ico('mas')}Nueva consulta</button></div>` : '') +
        `<div class="stack">${actos.length ? actos.map(vActo).join('') : '<div class="vacio">Sin actos registrados.</div>'}</div>`;
    } else if (tab === 'vacunas') {
      cuerpo = (tiene(...CLINICO) ? `<div class="row-between" style="margin-bottom:12px"><span class="small muted">Con fecha de refuerzo, PetVida avisa al propietario por SMS o WhatsApp.</span><button class="btn primario" data-a="cajon" data-k="vacuna">${ico('jeringa')}Registrar vacuna</button></div>` : '') +
        `<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Vacuna</th><th>Lote</th><th>Aplicada</th><th>Refuerzo</th><th>Estado</th><th></th></tr></thead><tbody>
        ${vacunas.map((v) => `<tr><td><b>${esc(v.vacuna)}</b></td><td class="mono small">${esc(v.lote)}</td><td class="num">${fecha(v.aplicada_en)}</td><td class="num">${fecha(v.proxima_en)}</td><td>${chip(VACUNA, estadoVacuna(v.proxima_en))}</td>
          <td class="small muted">${v.propia ? '' : 'Otra clínica'}</td></tr>`).join('')}</tbody></table>${vacunas.length ? '' : '<div class="vacio">Sin vacunas registradas.</div>'}</div>`;
    } else if (tab === 'tratamientos') {
      cuerpo = fichaTratamientos(m, tratamientos);
    } else if (tab === 'seguros') {
      cuerpo = fichaSeguros(polizas);
    } else if (tab === 'servicios') {
      cuerpo = `<div class="lista">${servicios.length ? servicios.map((o) => `<div class="item">${icoServicio(o.tipo)}<div class="grow"><b>${esc(o.detalle ?? SERVICIO[o.tipo].nombre)}</b><br>
          <span class="small muted">${esc(SERVICIO[o.tipo].nombre)} · ${o.tipo === 'plan' ? `vigente hasta ${fecha(o.fin)}` : o.inicio ? fechaHora(o.inicio) : fecha(o.creado_en)} · ${bs(o.total_centavos)}</span></div>
          ${o.tipo === 'plan' ? chip(PLAN, estadoPlan(o)) : chip(ORDEN, o.estado)}${o.resultados?.length ? `<button class="btn chico" data-a="ver-informe" data-id="${o.id}">Ver resultados</button>` : ''}</div>`).join('') : '<div class="vacio">Sin servicios contratados desde la app.</div>'}</div>`;
    } else {
      cuerpo = (tiene(...AGENDA) && !soporte() ? `<div class="row" style="justify-content:flex-end;margin-bottom:12px"><button class="btn primario" data-a="agendar-desde-ficha">${ico('agenda')}Agendar cita</button></div>` : '') +
        `<div class="lista">${citas.length ? citas.map((c) => `<div class="item"><span class="num"><b>${fecha(c.inicio)}</b> ${hora(c.inicio)}</span><div class="grow">${esc(c.motivo)}</div>${chip(CITA, c.estado)}${accionesCita(c, false)}</div>`).join('') : '<div class="vacio">Sin citas próximas.</div>'}</div>`;
    }
    const plan = servicios.find((o) => o.tipo === 'plan' && ['activa', 'por_vencer'].includes(estadoPlan(o)));
    return `<div class="row"><button class="btn chico fantasma" data-a="nav" data-k="pacientes">${ico('atras')}Pacientes</button></div>
      ${m.estado_paciente === 'trasladado' ? `<div class="aviso warn"><span><b>Paciente trasladado</b> a otra clínica el ${fecha(m.trasladado_en)} por decisión de la familia. Su clínica conserva lo que registró, en sólo lectura.</span></div>` : ''}
      <section class="panel"><div class="ficha-cab">${carita(m.especie, m.nombre, 'grande')}
        <div class="stack" style="gap:4px"><div class="row"><h1>${esc(m.nombre)}</h1><span class="chip mono">${esc(m.historia_numero ?? '')}</span>${plan ? chipLibre(plan.detalle ?? 'Plan activo', 'info') : ''}</div>
          <div class="datos"><span>${esc(ESPECIE[m.especie])}${m.raza ? ' · ' + esc(m.raza) : ''}</span>${m.sexo ? `<span>${m.sexo === 'macho' ? 'Macho' : 'Hembra'}</span>` : ''}${edad(m.nacimiento_estimado) ? `<span>${edad(m.nacimiento_estimado)}</span>` : ''}
            ${m.microchip ? `<span>Microchip <b class="mono">${esc(m.microchip)}</b></span>` : ''}<span>Propietario <b>${esc(m.propietario_nombre)}</b> · <span class="num">${esc(m.propietario_telefono)}</span></span></div></div>
        <div class="row acciones">${tiene(...CAJA) && !soporte() ? `<button class="btn" data-a="cobrar-desde-ficha">${ico('caja')}Cobrar</button>` : ''}${tiene(...CLINICO) ? `<button class="btn primario" data-a="cajon" data-k="acto">${ico('mas')}Nueva consulta</button>` : ''}</div></div>
        ${m.alergias ? `<div class="aviso bad" style="margin-top:14px"><strong>Alergia:</strong>&nbsp;${esc(m.alergias)}</div>` : ''}</section>
      <section class="panel"><div class="pestanas" role="tablist">${pest}</div>${cuerpo}</section>`;
  }
});
