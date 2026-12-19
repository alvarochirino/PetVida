// Móvil · Cuidado · Cambiar de veterinaria (traspaso con historial).
Object.assign(CARGAS, {
  traslado_app: async () => { await Promise.all([cargarMascotas(), cargarDirectorio()]); S.d.trasApp = (await api('GET', '/api/app/traspasos')).traspasos; S.d.tras ??= { modo: 'trasladar', depto: 'todos', motivo: '' }; }
});

Object.assign(APP_LISTO, {
  traslado_app: () => S.d.tras && S.d.trasApp && S.d.directorio
});

Object.assign(APP, {
  traslado_app() {
    const T = S.d.tras, ms = S.d.mascotas ?? [], m = mascotaApp(T.mascota) ?? ms[0], mias = clinicasDe(m), origen = T.origen && mias.includes(T.origen) ? T.origen : mias[0];
    const dir = (S.d.directorio ?? []).filter((c) => !mias.includes(c.id) && (T.depto === 'todos' || c.departamento === T.depto));
    const pend = S.d.trasApp.filter((t) => t.estado === 'solicitado');
    return `${S.d.trasApp.length ? `<span class="eyebrow">Mis solicitudes</span>${S.d.trasApp.slice(0, 5).map((t) => `<div class="tarjeta"><div class="row">${ico('cambio')}<div class="grow"><b>${esc(t.mascota)} → ${esc(sinDemo(t.destino))}</b><br><span class="small muted">${t.modo === 'trasladar' ? `Desde ${esc(sinDemo(t.origen ?? ''))}` : 'Como segunda veterinaria'} · ${fecha(t.creado_en)}</span></div>${chip(TRASP, t.estado)}</div>
        ${t.nota_clinica ? `<div class="indicacion">${esc(t.nota_clinica)}</div>` : ''}${t.estado === 'solicitado' ? `<button class="btn chico peligro" data-a="tras-cancelar" data-id="${t.id}">Cancelar solicitud</button>` : ''}</div>`).join('')}` : ''}
      <div class="tarjeta"><b>El historial viaja con su mascota</b><span class="small muted">La nueva veterinaria recibe consultas, vacunas, resultados y tratamientos cuando acepta. Usted puede revocar ese acceso cuando quiera en Perfil.</span></div>
      <span class="eyebrow">Mascota</span><div class="mis-mascotas">${ms.map((x) => `<button data-a="tras-mascota" data-id="${x.id}" style="${x.id === m?.id ? '' : 'opacity:.55'}">${carita(x.especie, x.nombre)}${esc(x.nombre)}</button>`).join('')}</div>
      <div class="segmentos" role="radiogroup" style="width:100%">${[['trasladar', 'Cambiar de veterinaria'], ['agregar', 'Sumar una segunda']].map(([k, t]) => `<button style="flex:1" class="${T.modo === k ? 'on' : ''}" data-a="tras-modo" data-k="${k}">${t}</button>`).join('')}</div>
      ${T.modo === 'trasladar' ? `<label class="campo">Deja de atenderla<select data-cambio="tras-origen">${(m?.clinicas ?? []).map((c) => `<option value="${c.id}" ${c.id === origen ? 'selected' : ''}>${esc(sinDemo(c.nombre))}</option>`).join('')}</select><span class="ayuda">Esa clínica conserva lo que registró, pero ya no agrega registros ni le envía recordatorios.</span></label>` : ''}
      <div class="row-between"><span class="eyebrow">Nueva veterinaria</span><select class="buscar" style="width:auto;min-height:34px" data-cambio="tras-depto" aria-label="Departamento"><option value="todos">Todo el país</option>${DEPARTAMENTOS.map((d) => `<option ${T.depto === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
      <div class="dir-lista">${dir.map((c) => opcionClinica(c, T.destino === c.id, `data-a="tras-destino" data-id="${c.id}"`)).join('') || '<span class="small muted">No hay otras clínicas PetVida en ese departamento.</span>'}</div>
      <label class="campo">Motivo (opcional)<textarea id="tras-motivo" maxlength="500" placeholder="Nos mudamos, queda más cerca…">${esc(T.motivo)}</textarea></label>
      <button class="btn primario ancho" data-a="tras-enviar" ${T.destino && m && !pend.some((t) => t.mascota_id === m.id) ? '' : 'disabled'}>${ico('cambio')}Enviar solicitud</button>
      ${pend.some((t) => t.mascota_id === m?.id) ? '<span class="small muted">Ya tiene una solicitud pendiente para esta mascota.</span>' : ''}`;
  }
});
