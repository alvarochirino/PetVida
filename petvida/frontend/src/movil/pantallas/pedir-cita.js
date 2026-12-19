// Móvil · Pedir cita.
Object.assign(CARGAS, {
  pedir: async () => { if (!S.d.mascotas) await cargarMascotas(); S.d.pedir = { dia: sumarDias(hoy(), 1), hora: '10:00' }; }
});

Object.assign(APP_LISTO, {
  pedir: () => S.d.pedir && S.d.mascotas
});

Object.assign(APP, {
  pedir() {
    const m = mascotaApp(S.param), p = (S.d.pedir ??= { dia: sumarDias(hoy(), 1), hora: '10:00' }), fv = p.form ?? {};
    const sel = (a, b) => (a === b ? 'selected' : '');
    const dias = Array.from({ length: 8 }, (_, i) => sumarDias(hoy(), i + 1));
    const horas = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'];
    return `<form class="stack" data-f="app-cita"><div class="tarjeta"><div class="row">${carita(m.especie, m.nombre, 'chico')}<b>${esc(m.nombre)}</b></div><label class="campo">Clínica<select name="clinica_id">${m.clinicas.map((c) => `<option value="${c.id}" ${sel(fv.clinica_id, c.id)}>${esc(sinDemo(c.nombre))}</option>`).join('')}</select></label></div>
      <span class="eyebrow">Día</span><div class="horas">${dias.map((d) => `<button type="button" class="${p.dia === d ? 'on' : ''}" data-a="app-dia" data-k="${d}">${esc(diaCorto(d).replace(/ de \w+$/, ''))}</button>`).join('')}</div>
      <span class="eyebrow">Hora</span><div class="horas">${horas.map((h) => `<button type="button" class="${p.hora === h ? 'on' : ''}" data-a="app-hora" data-k="${h}">${h}</button>`).join('')}</div>
      <label class="campo">Motivo<select name="motivo">${['Consulta general', 'Control de vacunas', 'Baño y corte', 'Está decaído o no come', 'Desparasitación'].map((o) => `<option ${sel(fv.motivo, o)}>${o}</option>`).join('')}</select></label>
      <label class="campo">Nota para la clínica (opcional)<textarea name="nota" maxlength="500">${esc(fv.nota ?? '')}</textarea></label>
      <button class="btn primario ancho">Reservar</button><p class="small muted">La clínica confirma su solicitud; le llegará un aviso. La consulta presencial se paga en la clínica.</p></form>`;
  }
});
