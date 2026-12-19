// Web · Componentes de cita: fila de la agenda y botones de acción.
// ---- citas
function accionesCita(c, conFicha = true) {
  const b = (estado, t, cls = '') => `<button class="btn chico ${cls}" data-a="cita-estado" data-id="${c.id}" data-k="${estado}">${t}</button>`;
  const acc = { solicitada: b('confirmada', 'Confirmar', 'primario') + b('cancelada', 'Rechazar'), confirmada: b('en_sala', 'Llegó') + b('no_asistio', 'No asistió'), en_sala: b('atendida', 'Atendida', 'primario') }[c.estado] ?? '';
  return `<div class="row">${tiene(...AGENDA) && !soporte() ? acc : ''}${conFicha && c.mascota_id ? `<button class="btn chico fantasma" data-a="ficha" data-id="${c.mascota_id}">Ficha</button>` : ''}</div>`;
}

function itemCita(c, conDia = false) {
  return `<div class="item"><span class="hora">${hora(c.inicio)}</span>${avatar(c.mascota, 'chico')}
    <div class="grow"><b>${esc(c.mascota)}</b> <span class="muted small">· ${esc(ESPECIE[c.especie] ?? '')} · ${esc(c.propietario)}</span><br>
    <span class="small">${conDia ? `<b>${esc(capital(diaCorto(diaDe(c.inicio))))}</b> · ` : ''}${esc(c.motivo)}${c.origen === 'app' ? ' ' + chipLibre('Pedida desde la app', 'info') : ''}</span>
    ${c.nota_propietario ? `<br><span class="small muted">“${esc(c.nota_propietario)}”</span>` : ''}</div>
    ${chip(CITA, c.estado)}${accionesCita(c)}</div>`;
}
