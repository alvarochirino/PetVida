// Web · Cajón: nueva cita.
Object.assign(CAJONES, {
  cita: () => {
    const m = S.d.ficha.mascota;
    return `<form class="stack" data-f="cita"><input type="hidden" name="mascota_id" value="${m.id}"><p class="muted">${esc(m.nombre)} · ${esc(m.propietario_nombre)}</p>
      <div class="form-grid"><label class="campo">Fecha<input type="date" name="dia" value="${sumarDias(hoy(), 1)}" min="${hoy()}" required></label><label class="campo">Hora<input type="time" name="hora" value="10:00" step="900" required></label></div>
      <div class="form-grid"><label class="campo">Duración<select name="duracion_min"><option>15</option><option selected>30</option><option>45</option><option>60</option></select></label><label class="campo">Motivo<input name="motivo" required minlength="2" autofocus></label></div>
      <button class="btn primario">Agendar</button></form>`;
  }
});
