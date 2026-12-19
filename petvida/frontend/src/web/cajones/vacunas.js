// Web · Cajón: registrar vacuna.
Object.assign(CAJONES, {
  vacuna: () => {
    const m = S.d.ficha.mascota;
    return `<form class="stack" data-f="vacuna"><div class="form-grid"><label class="campo">Vacuna<input name="vacuna" list="vacunas" required autofocus value="${m.especie === 'felino' ? 'Triple felina' : 'Séxtuple'}"></label>
      <datalist id="vacunas"><option value="Séxtuple"><option value="Antirrábica"><option value="Triple felina"><option value="Leucemia felina"><option value="Bordetella"></datalist>
      <label class="campo">Lote<input name="lote" required value="L-${Math.floor(Math.random() * 9000) + 1000}"></label>
      <label class="campo">Aplicada<input type="date" name="aplicada_en" required value="${hoy()}" max="${hoy()}"></label><label class="campo">Refuerzo<input type="date" name="proxima_en" value="${sumarDias(hoy(), 365)}"></label></div>
      <label class="check"><input type="checkbox" name="recordar" checked> Recordar al propietario por SMS o WhatsApp</label>
      <label class="campo">Días antes del refuerzo<input type="number" name="dias" min="0" max="60" value="7"></label>
      <button class="btn primario">Registrar vacuna</button></form>`;
  }
});
