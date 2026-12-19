// Móvil · Cuidado · Emergencia y ambulancia: pedido y seguimiento.
Object.assign(CARGAS, {
  urgencia: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarOrdenes(), cargarDirectorio(), cargarPolizas()]); S.d.urg ??= { tipo: 'emergencia', sintomas: [], detalle: '', direccion: '', depto: 'todos' }; }
});

Object.assign(APP_LISTO, {
  urgencia: () => S.d.urg && S.d.directorio && S.d.misOrdenes && S.d.polizasApp && S.d.mascotas
});

Object.assign(APP, {
  urgencia() {
    const abierta = (S.d.misOrdenes ?? []).filter((o) => ['emergencia', 'ambulancia'].includes(o.tipo) && URGENCIA_ABIERTA.includes(o.estado)).sort((a, b) => b.creado_en.localeCompare(a.creado_en))[0];
    if (abierta) {
      const pasos = PASOS_URG[abierta.tipo], i = pasos.findIndex(([e]) => e === abierta.estado), cl = clinicaDir(abierta.clinica_id), pol = polizaVigente(abierta.mascota_id);
      const dep = cl?.departamento, cubre = pol && (!pol.departamentos.length || pol.departamentos.includes(dep));
      const tips = [...new Set((abierta.nota ?? '').split(/[.;,]\s*/).map((t) => PRIMEROS_AUXILIOS[t.trim()]).filter(Boolean))];
      return `<div class="tarjeta" style="align-items:center;text-align:center;border-color:var(--s-urg)"><span style="width:96px">${KAWAII.curita()}</span>
          <h2>${abierta.tipo === 'ambulancia' ? 'La ambulancia está en marcha' : `${esc(sinDemo(abierta.clinica))} ya sabe que van`}</h2>
          <span class="small muted">${esc(abierta.mascota)} · pedido ${hora(abierta.creado_en)} · ${esc(sinDemo(abierta.clinica))}</span></div>
        <div class="tarjeta"><div class="seguimiento">${pasos.map(([e, t, ic], n) => `<div class="p ${n < i ? 'hecho' : n === i ? 'actual' : ''}"><span class="c">${ico(ic)}</span><div><b>${t}</b>${n === i && abierta.datos?.unidad ? `<span>${esc(abierta.datos.unidad)}${abierta.datos.eta_min ? ` · unos ${abierta.datos.eta_min} min` : ''}</span>` : n === i && abierta.datos?.eta_min ? `<span>Llegada estimada en ${abierta.datos.eta_min} min</span>` : ''}</div></div>`).join('')}</div></div>
        ${cl?.telefono ? `<div class="tarjeta"><div class="row">${ico('telefono')}<div class="grow"><b>Si empeora, llame a la clínica</b><br><span class="num" style="font-size:18px;font-weight:800;user-select:all">${esc(cl.telefono)}</span></div><a class="btn chico" href="tel:${esc(cl.telefono.replace(/\s/g, ''))}">Llamar</a></div></div>` : ''}
        <div class="primeros-aux"><b>Mientras tanto</b>${(tips.length ? tips : ['Mantenga la calma, abríguelo y háblele suave.']).map((t) => `<span>• ${esc(t)}</span>`).join('')}<span>• No le dé medicamentos de uso humano.</span></div>
        ${pol ? `<div class="poliza-card"><span class="eyebrow" style="color:#5E4A66">Su seguro · ${esc(TIPO_POLIZA[pol.tipo])}</span><b>${esc(pol.aseguradora)}</b><span class="numero">${esc(pol.numero)}</span>
          <span class="small">${cubre ? `Cubre en ${esc(dep ?? 'este departamento')}: muestre este número en la clínica.` : `Atención: su póliza cubre en ${esc(ambito(pol.departamentos))}${dep ? `, no en ${esc(dep)}` : ''}.`}</span>${pol.telefono_asistencia ? `<span class="small">Asistencia: <b class="num">${esc(pol.telefono_asistencia)}</b></span>` : ''}</div>` : ''}
        <span class="small muted">Tarifa base de referencia ${bs(abierta.total_centavos)}. No pagó nada: la clínica le cobrará después de atender a ${esc(abierta.mascota)}.</span>
        ${['alerta', 'solicitada'].includes(abierta.estado) ? `<button class="btn ancho peligro" data-a="cancelar-orden" data-id="${abierta.id}">Ya no es necesario, cancelar</button>` : ''}`;
    }
    const u = S.d.urg, m = mascotaSel(), mias = clinicasDe(m), dir = (S.d.directorio ?? []).filter((c) => c.servicios.includes(u.tipo));
    const propias = dir.filter((c) => mias.includes(c.id)), otras = dir.filter((c) => !mias.includes(c.id) && c.emergencias_24h && (u.depto === 'todos' || c.departamento === u.depto));
    const sel = u.clinica && dir.some((c) => c.id === u.clinica) ? u.clinica : propias[0]?.id ?? null;
    const ultima = (S.d.misOrdenes ?? []).filter((o) => ['emergencia', 'ambulancia'].includes(o.tipo) && Date.now() - Date.parse(o.creado_en) < 48 * 3600e3)[0];
    return `<div class="segmentos" role="radiogroup" style="width:100%">${[['emergencia', 'Voy a la clínica', 'sirena'], ['ambulancia', 'Necesito ambulancia', 'ambulancia']].map(([k, t, i]) => `<button style="flex:1" class="${u.tipo === k ? 'on' : ''}" data-a="urg-tipo" data-k="${k}">${ico(i)}${t}</button>`).join('')}</div>
      <span class="eyebrow">¿Quién necesita ayuda?</span>${selectorMascota()}
      <span class="eyebrow">¿Qué le pasa?</span><div class="sintomas-chips">${SINTOMAS.map((t) => `<button class="${u.sintomas.includes(t) ? 'on' : ''}" data-a="urg-sintoma" data-k="${esc(t)}">${t}</button>`).join('')}</div>
      <label class="campo">Cuéntenos un poco más (opcional)<textarea id="urg-detalle" maxlength="300" placeholder="Desde cuándo, qué comió, cómo respira…">${esc(u.detalle)}</textarea></label>
      ${u.tipo === 'ambulancia' ? `<label class="campo">¿Dónde la recogemos?<input id="urg-dir" value="${esc(u.direccion)}" placeholder="Calle, número y una referencia"></label>` : ''}
      <span class="eyebrow">Sus clínicas</span><div class="dir-lista">${propias.map((c) => opcionClinica(c, sel === c.id, `data-a="urg-clinica" data-id="${c.id}"`)).join('') || `<span class="small muted">Sus clínicas no ofrecen ${u.tipo === 'ambulancia' ? 'ambulancia' : 'emergencias'} por PetVida. Elija una clínica 24 h.</span>`}</div>
      <div class="row-between"><span class="eyebrow">Clínicas 24 h (también si está de viaje)</span><select class="buscar" style="width:auto;min-height:34px" data-cambio="urg-depto" aria-label="Departamento"><option value="todos">Todo el país</option>${DEPARTAMENTOS.map((d) => `<option ${u.depto === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
      <div class="dir-lista">${otras.map((c) => opcionClinica(c, sel === c.id, `data-a="urg-clinica" data-id="${c.id}"`)).join('') || '<span class="small muted">No hay clínicas 24 h en ese departamento todavía.</span>'}</div>
      ${sel && !mias.includes(sel) ? `<div class="aviso"><span>Al pedir ayuda autoriza a esta clínica a atender a ${esc(m?.nombre ?? '')} y a ver su historial durante 72 horas.</span></div>` : ''}
      <button class="btn sos ancho" data-a="urg-pedir" ${sel && m ? '' : 'disabled'}>${ico('sirena')}Pedir ayuda ahora</button>
      <span class="small muted" style="text-align:center">No necesita pagar ahora: la clínica atiende primero y cobra después. Si la vida de su mascota corre peligro, también llame por teléfono.</span>
      ${ultima ? `<div class="tarjeta"><div class="row">${icoServicio(ultima.tipo)}<div class="grow"><b>Última urgencia · ${esc(ultima.mascota)}</b><br><span class="small muted">${fechaHora(ultima.creado_en)} · ${esc(sinDemo(ultima.clinica))}</span></div>${chip(ORDEN, ultima.estado)}</div>${ultima.datos?.reporte ? `<div class="indicacion">${esc(ultima.datos.reporte)}</div>` : ''}</div>` : ''}`;
  }
});
