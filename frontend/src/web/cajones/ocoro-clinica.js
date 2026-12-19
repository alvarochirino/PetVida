// Web · Cajón: alta de clínica (OCORO).
Object.assign(CAJONES, {
  clinica: () => `<form class="stack" data-f="clinica"><label class="campo">Nombre de la clínica<input name="nombre" required minlength="2" autofocus value="Veterinaria Equipetrol"></label>
      <div class="form-grid"><label class="campo">Subdominio<input name="subdominio" required pattern="[a-z0-9][a-z0-9\\-]{1,40}" value="equipetrol"><span class="ayuda">equipetrol.petvida.bo</span></label>
      <label class="campo">Plan<select name="plan"><option value="esencial">Esencial</option><option value="profesional" selected>Profesional</option><option value="integral">Integral</option></select></label></div>
      <label class="check"><input type="checkbox" name="fundadora"> Clínica fundadora (precio preferencial)</label>
      <span class="eyebrow">Administrador de la clínica</span><div class="form-grid"><label class="campo">Nombre<input name="a_nombre" required value="Dr. Mario Suárez"></label><label class="campo">Correo<input name="a_email" type="email" required value="admin@equipetrol.vet"></label></div>
      <button class="btn primario">Dar de alta</button><p class="small muted">La clínica empieza en estado «piloto». El administrador recibe una contraseña temporal.</p></form>`
});
