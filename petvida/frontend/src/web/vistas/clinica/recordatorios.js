// Web · Clínica · Recordatorios programados y enviados.
Object.assign(CARGAS, {
  recordatorios: async () => { S.d.recs = (await api('GET', '/api/recordatorios')).recordatorios; }
});

Object.assign(VISTAS, {
  recordatorios() {
    const l = S.d.recs;
    return cabecera('Recordatorios', 'Avisos de vacuna que PetVida envía al propietario a las 09:00 del día programado.') +
      `<section class="panel"><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Paciente</th><th>Tipo</th><th>Programado</th><th>Estado</th><th>Enviado</th></tr></thead><tbody>
      ${l.map((r) => `<tr><td><span class="row">${avatar(r.mascota, 'chico')}<b>${esc(r.mascota)}</b></span></td><td>Vacuna</td><td class="num">${fechaHora(r.programado_para)}</td><td>${chip({ programado: ['Programado', 'info'], enviado: ['Enviado', 'ok'], fallido: ['Falló', 'bad'], cancelado: ['Cancelado', ''] }, r.estado)}</td><td class="num">${fechaHora(r.enviado_en)}</td></tr>`).join('')}
      </tbody></table>${l.length ? '' : '<div class="vacio">Aún no hay recordatorios. Se crean al registrar una vacuna con fecha de refuerzo.</div>'}</div></section>`;
  }
});
