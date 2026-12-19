// Web · Clínica · Agenda del día y de la semana.
Object.assign(CARGAS, {
  agenda: async () => {
    S.d.agFecha ??= hoy();
    const [dia, prox, pac] = await Promise.all([api('GET', `/api/citas?desde=${S.d.agFecha}&hasta=${S.d.agFecha}`), api('GET', `/api/citas?desde=${hoy()}&hasta=${sumarDias(hoy(), 30)}`), api('GET', '/api/pacientes')]);
    S.d.agenda = { citas: dia.citas, solicitudes: prox.citas.filter((c) => c.estado === 'solicitada'), pacientes: pac.pacientes };
  }
});

Object.assign(VISTAS, {
  agenda() {
    const d = S.d.agenda, f = S.d.agFecha;
    const opciones = d.pacientes.map((p) => `<option value="${p.id}">${esc(p.nombre)} · ${esc(p.propietario)} (${esc(p.historia_numero)})</option>`).join('');
    const vis = d.citas.filter((c) => c.estado !== 'cancelada' || S.d.agVerCanceladas);
    return cabecera('Agenda de citas', esc(capital(diaLargo(f))),
        `<button class="btn chico" data-a="ag-dia" data-k="-1" aria-label="Día anterior">◀</button><button class="btn chico" data-a="ag-dia" data-k="0">Hoy</button><button class="btn chico" data-a="ag-dia" data-k="1" aria-label="Día siguiente">▶</button>
         <input type="date" class="buscar" style="width:auto" data-cambio="ag-fecha" value="${f}" aria-label="Elegir fecha">`) +
      `<div class="cols"><section class="panel"><div class="panel-cab"><h2>${vis.length} citas</h2><label class="check small"><input type="checkbox" data-cambio="ag-canceladas" ${S.d.agVerCanceladas ? 'checked' : ''}> Mostrar canceladas</label></div>
        <div class="lista">${vis.length ? vis.map((c) => itemCita(c)).join('') : '<div class="vacio">Día sin citas. Agende una con el formulario.</div>'}</div></section>
      <div class="stack">
        ${tiene(...AGENDA) && !soporte() ? `<section class="panel"><h3 style="margin-bottom:12px">Nueva cita</h3><form class="stack" data-f="cita">
          <label class="campo">Paciente<select name="mascota_id" required><option value="">Elija…</option>${opciones}</select></label>
          <div class="form-grid"><label class="campo">Fecha<input type="date" name="dia" value="${f < hoy() ? hoy() : f}" min="${hoy()}" required></label>
          <label class="campo">Hora<input type="time" name="hora" value="09:00" step="900" required></label></div>
          <div class="form-grid"><label class="campo">Duración<select name="duracion_min"><option>15</option><option selected>30</option><option>45</option><option>60</option><option>90</option></select></label>
          <label class="campo">Motivo<input name="motivo" required minlength="2" maxlength="200" placeholder="Control, vacuna, cirugía…"></label></div>
          <button class="btn primario">Agendar</button></form></section>` : ''}
        <section class="panel"><div class="panel-cab"><h3>Pedidas desde la app</h3><span class="small muted">próximos 30 días</span></div>
          <div class="lista">${d.solicitudes.length ? d.solicitudes.map((c) => itemCita(c, true)).join('') : '<div class="vacio">Sin solicitudes pendientes.</div>'}</div></section>
      </div></div>`;
  }
});
