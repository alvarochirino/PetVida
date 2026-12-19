// Web · Cuidado · Traspasos de pacientes entre clínicas.
Object.assign(CARGAS, {
  traspasos: async () => { S.d.traspasos = (await api('GET', '/api/traspasos')).traspasos; }
});

Object.assign(VISTAS, {
  traspasos() {
    const l = S.d.traspasos, pend = l.filter((t) => t.entrante && t.estado === 'solicitado'), resueltos = l.filter((t) => t.entrante && t.estado !== 'solicitado'), salientes = l.filter((t) => !t.entrante);
    return cabecera('Traspasos de pacientes', 'La familia decide cambiar de veterinaria o sumar una segunda. Al aceptar, su clínica recibe la historia completa; la mascota y su historial viajan juntos.') +
      `<section class="panel"><div class="panel-cab"><h3>Solicitudes para su clínica</h3><span class="small muted">${pend.length} por revisar</span></div>
        <div class="grid-3">${pend.map((t) => `<div class="acto"><div class="row">${carita(t.especie, t.mascota)}<div class="grow"><b style="font-size:17px">${esc(t.mascota)}</b><br><span class="small muted">${esc(ESPECIE[t.especie] ?? '')}${t.raza ? ' · ' + esc(t.raza) : ''}</span></div>${chip(TRASP, t.estado)}</div>
          <span class="small"><b>${esc(t.propietario)}</b> · <span class="num">${esc(t.telefono)}</span></span>
          <span class="small">${t.modo === 'trasladar' ? `${ico('cambio')} Se traslada desde <b>${esc(sinDemo(t.origen))}</b>` : `${ico('mas')} Su clínica será una veterinaria adicional`}</span>
          ${t.motivo ? `<div class="indicacion">“${esc(t.motivo)}”</div>` : ''}
          <span class="small muted">Recibirá: ${Number(t.actos)} atenciones firmadas y ${Number(t.vacunas)} vacunas · pedido ${fechaHora(t.creado_en)}</span>
          ${!soporte() && tiene('admin_clinica', 'veterinario', 'recepcion') ? `<div class="row"><button class="btn chico primario" data-a="traspaso-aceptar" data-id="${t.id}">${ico('check')}Aceptar y recibir historial</button><button class="btn chico peligro" data-a="cajon" data-k="rechazar-traspaso" data-id="${t.id}">Rechazar</button></div>` : ''}</div>`).join('') || '<div class="vacio">No hay solicitudes pendientes.</div>'}</div></section>
      <div class="cols"><section class="panel"><div class="panel-cab"><h3>Resueltos</h3></div><div class="lista">${resueltos.map((t) => `<div class="item">${carita(t.especie, t.mascota, 'chico')}<div class="grow"><b>${esc(t.mascota)}</b> <span class="small muted">· ${esc(t.propietario)} · ${fecha(t.resuelto_en)}</span>${t.nota_clinica ? `<br><span class="small">${esc(t.nota_clinica)}</span>` : ''}</div>${chip(TRASP, t.estado)}${t.estado === 'aceptado' ? `<button class="btn chico fantasma" data-a="ficha" data-id="${t.mascota_id}">Ficha</button>` : ''}</div>`).join('') || '<div class="vacio">Sin traspasos resueltos.</div>'}</div></section>
        <section class="panel"><div class="panel-cab"><h3>Pacientes que se fueron</h3></div><div class="lista">${salientes.map((t) => `<div class="item">${carita(t.especie, t.mascota, 'chico')}<div class="grow"><b>${esc(t.mascota)}</b><br><span class="small muted">a ${esc(sinDemo(t.destino))} · ${fecha(t.resuelto_en)}</span></div>${chipLibre('Sólo lectura')}</div>`).join('') || '<div class="vacio">Ningún paciente se trasladó.</div>'}</div>
          <p class="small muted">Su clínica conserva lo que registró de cada paciente trasladado, sin poder agregar registros nuevos. Sus recordatorios pendientes se cancelan para no duplicar avisos.</p></section></div>`;
  }
});
