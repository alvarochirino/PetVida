// Web · Cajones: registrar paciente y vincular paciente con código del propietario.
Object.assign(CAJONES, {
  paciente: () => `<form class="stack" data-f="paciente"><span class="eyebrow">Propietario</span><div class="form-grid">
      <label class="campo">Nombre<input name="p_nombre" required minlength="2" autofocus></label><label class="campo">Celular<input name="p_tel" required value="+591" pattern="\\+[0-9]{8,15}"><span class="ayuda">Con este número ingresa a la app. Si ya existe, se reutiliza.</span></label></div>
      <span class="eyebrow">Mascota</span><div class="form-grid"><label class="campo">Nombre<input name="m_nombre" required></label>
      <label class="campo">Especie<select name="especie">${Object.entries(ESPECIE).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label class="campo">Raza<input name="raza"></label><label class="campo">Sexo<select name="sexo"><option value="">—</option><option value="macho">Macho</option><option value="hembra">Hembra</option></select></label>
      <label class="campo">Nacimiento (aprox.)<input type="date" name="nacimiento" max="${hoy()}"></label><label class="campo">Microchip<input name="microchip" inputmode="numeric" pattern="[0-9]{15}" placeholder="15 dígitos"></label>
      <label class="campo ancho">Alergias<input name="alergias" placeholder="Medicamentos o alimentos"></label></div>
      <button class="btn primario">Registrar</button></form>`,
  vincular: () => `<p class="muted">Si la mascota se atendió en otra clínica, el propietario genera un código en su app. Al canjearlo, su clínica la registra y ve su historial durante 24 horas.</p>
    <form class="stack" data-f="vincular"><label class="campo">Código del propietario<input name="codigo" required pattern="[A-Za-z0-9]{8}" maxlength="8" class="mono" style="text-transform:uppercase;letter-spacing:3px;font-size:20px" autofocus></label>
    <button class="btn primario">Canjear código</button><p class="small muted">El código vale 15 minutos y un solo uso.</p></form>`
});
