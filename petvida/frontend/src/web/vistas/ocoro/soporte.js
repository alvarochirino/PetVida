// Web · OCORO · Soporte: accesos autorizados por las clínicas (sólo lectura).
Object.assign(CARGAS, {
  soporte: async () => { S.d.clinicas = (await api('GET', '/api/ocoro/clinicas')).clinicas; }
});

Object.assign(VISTAS, {
  soporte() {
    const l = S.d.clinicas;
    return cabecera('Acceso de soporte', 'Para revisar un problema dentro de una clínica: se pide con ticket y motivo, la clínica lo aprueba y el acceso vence solo.') +
      `<div class="cols"><section class="panel"><h2 style="margin-bottom:12px">Clínicas</h2><div class="lista">
        ${l.map((c) => `<div class="item"><div class="grow"><b>${esc(c.nombre)}</b><br>${chip(CLINICA, c.estado)}</div>
          ${tiene('ocoro_soporte') ? `<button class="btn chico" data-a="entrar-soporte" data-id="${c.id}" data-k="${esc(c.nombre)}">Entrar en sólo lectura</button>` : ''}</div>`).join('')}</div>
        ${tiene('ocoro_soporte') ? '' : '<p class="small muted" style="margin-top:10px">Sólo las cuentas de soporte pueden usar un acceso aprobado.</p>'}</section>
      <section class="panel"><h3 style="margin-bottom:12px">Solicitar acceso</h3><form class="stack" data-f="acceso">
        <label class="campo">Clínica<select name="clinica_id" required>${l.map((c) => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select></label>
        <label class="campo">Ticket<input name="ticket" required minlength="3" maxlength="40" value="SOP-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900) + 100)}" class="mono"></label>
        <label class="campo">Motivo<textarea name="motivo" required minlength="10" maxlength="500">La clínica reporta que un pedido pagado desde la app no aparece como pagado.</textarea></label>
        <button class="btn primario">Enviar solicitud</button><p class="small muted">La administración de la clínica la ve en Usuarios y seguridad → Acceso de soporte.</p></form></section></div>`;
  }
});
