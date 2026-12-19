// Web · Cuidado · Emergencias y ambulancia: tablero en vivo con triaje.
Object.assign(CARGAS, {
  emergencias: async () => { S.d.ordenes_urg = (await api('GET', '/api/ordenes?tipo=emergencia,ambulancia')).ordenes; }
});

Object.assign(VISTAS, {
  emergencias() {
    const l = S.d.ordenes_urg, abiertas = l.filter((o) => URGENCIA_ABIERTA.includes(o.estado)), cerradas = l.filter((o) => !abiertas.includes(o)).slice(0, 15);
    const orden = { rojo: 0, naranja: 1, amarillo: 2, verde: 3 };
    abiertas.sort((a, b) => (orden[a.datos?.triage] ?? -1) - (orden[b.datos?.triage] ?? -1) || a.creado_en.localeCompare(b.creado_en));
    const tarjeta = (o) => {
      const tri = o.datos?.triage, clin = tiene(...CLINICO) && !soporte();
      return `<article class="urg-card ${tri ? 't-' + tri : ''} ${['alerta', 'solicitada'].includes(o.estado) ? 'nueva' : ''}">
        <div class="row-between"><span class="row">${icoServicio(o.tipo)}<b>${o.tipo === 'ambulancia' ? 'Ambulancia' : 'Emergencia'}</b>${chip(ORDEN, o.estado)}</span><span class="tiempo" title="${fechaHora(o.creado_en)}" data-desde="${o.creado_en}">${haceMin(o.creado_en)}</span></div>
        <div class="row">${carita(o.especie, o.mascota)}<div class="grow"><b style="font-size:17px">${esc(o.mascota)}</b> <span class="small muted">· ${esc(ESPECIE[o.especie] ?? '')}</span><br>
          <span class="small">${esc(o.propietario)} · <b class="num">${esc(o.telefono ?? '')}</b></span></div></div>
        <div class="sintomas">“${esc(o.nota ?? '')}”</div>
        ${o.direccion ? `<div class="row"><span class="small">${ico('pin')} ${esc(o.direccion)}</span>${mapa(o.direccion)}</div>` : ''}
        ${o.datos?.en_viaje ? `<div class="aviso"><span><b>Paciente en viaje.</b> La familia autorizó a su clínica a atenderle y a ver su historial durante 72 h. Revise en la ficha si tiene seguro de viaje.</span></div>` : ''}
        ${o.datos?.unidad ? `<span class="small">${ico('ambulancia')} <b>${esc(o.datos.unidad)}</b>${o.datos.eta_min ? ` · llega en unos ${o.datos.eta_min} min` : ''}</span>` : ''}
        <div class="row-between"><span class="small muted">Triaje${tri ? `: <b>${TRIAJE[tri]}</b>` : ' pendiente'}</span>
          ${clin ? `<div class="triaje" role="group" aria-label="Triaje">${Object.entries(TRIAJE).map(([k, t]) => `<button class="${tri === k ? 'on' : ''}" data-a="triaje" data-id="${o.id}" data-k="${k}" title="${t}">${capital(k)}</button>`).join('')}</div>` : ''}</div>
        <span class="small muted">Tarifa base ${bs(o.total_centavos)} · se cobra en caja después de atender</span>
        <div class="row">${o.tipo === 'ambulancia' && o.estado === 'solicitada' && !soporte() ? `<button class="btn chico primario" data-a="cajon" data-k="unidad" data-id="${o.id}">${ico('ambulancia')}Asignar unidad</button>` : ''}
          ${botonesOrden(o).replace(/^<div class="row">|<\/div>$/g, '')}
          ${!soporte() ? `<button class="btn chico fantasma" data-a="cajon" data-k="personal" data-id="${o.id}">Reporte para la familia</button>` : ''}</div></article>`;
    };
    return cabecera('Emergencias y ambulancia', 'Llegan desde la app en el momento, sin esperar ningún pago: primero se atiende y después se cobra en caja. El tablero se actualiza solo.') +
      (abiertas.length ? `<div class="urg-tablero">${abiertas.map(tarjeta).join('')}</div>`
        : `<section class="panel"><div class="row" style="justify-content:center;gap:18px;padding:10px"><span style="width:110px">${KAWAII.curita()}</span><div><h2>Todo tranquilo por ahora</h2><p class="muted">Cuando una familia pida ayuda desde la app, la alerta aparece aquí con sonido visual y en el menú.</p></div></div></section>`) +
      `<section class="panel"><div class="panel-cab"><h3>Atendidas recientemente</h3></div><div class="lista">${cerradas.map((o) => `<div class="item">${icoServicio(o.tipo)}${carita(o.especie, o.mascota, 'chico')}
        <div class="grow"><b>${esc(o.mascota)}</b> <span class="small muted">· ${esc(o.propietario)} · ${fechaHora(o.creado_en)}</span><br><span class="small">${esc(o.nota ?? '')}</span>${o.datos?.reporte ? `<br><span class="small muted">Reporte: ${esc(o.datos.reporte)}</span>` : ''}</div>
        ${chip(ORDEN, o.estado)}${o.mascota_id ? `<button class="btn chico fantasma" data-a="ficha" data-id="${o.mascota_id}">Ficha</button>` : ''}</div>`).join('') || '<div class="vacio">Sin urgencias cerradas.</div>'}</div></section>`;
  }
});
