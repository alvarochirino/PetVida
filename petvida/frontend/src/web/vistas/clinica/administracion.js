// Web · Clínica · Administración: usuarios, accesos de soporte y exportación de datos.
Object.assign(CARGAS, {
  admin: async () => {
    const [u, a, e] = await Promise.all([api('GET', '/api/usuarios'), api('GET', '/api/accesos-soporte'), api('GET', '/api/auditoria')]);
    S.d.admin = { usuarios: u.usuarios, accesos: a.accesos, eventos: e.eventos };
  }
});

Object.assign(VISTAS, {
  admin() {
    const d = S.d.admin, t = S.adminTab;
    const pend = d.accesos.filter((a) => !a.aprobado_en).length;
    const pest = [['equipo', 'Equipo'], ['soporte', `Acceso de soporte${pend ? ` (${pend})` : ''}`], ['auditoria', 'Auditoría'], ['exportar', 'Exportar datos']]
      .map(([k, x]) => `<button class="${t === k ? 'on' : ''}" data-a="admin-tab" data-k="${k}">${x}</button>`).join('');
    const nombre = (id) => d.usuarios.find((u) => u.id === id)?.nombre;
    let c = '';
    if (t === 'equipo') c = `<div class="cols"><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th></tr></thead><tbody>
        ${d.usuarios.map((u) => `<tr><td><span class="row">${avatar(u.nombre, 'chico')}<span><b>${esc(u.nombre)}</b>${u.matricula ? `<br><span class="small muted mono">${esc(u.matricula)}</span>` : ''}</span></span></td><td class="small">${esc(u.email)}</td><td>${esc(ROL[u.rol])}</td>
          <td>${!u.activo ? chipLibre('Inactivo') : u.debe_cambiar_clave ? chipLibre('Clave temporal', 'warn') : chipLibre('Activo', 'ok')}</td></tr>`).join('')}</tbody></table></div>
      <div class="stack"><h3>Agregar persona</h3>${S.d.claveNueva ? `<div class="aviso ok"><div class="grow stack" style="gap:6px"><strong>Cuenta creada para ${esc(S.d.claveNueva.email)}</strong><span>Entregue esta contraseña temporal en persona. Se pedirá cambiarla al primer ingreso y no se vuelve a mostrar.</span>
          <div class="secreto" id="clave-nueva">${esc(S.d.claveNueva.clave)}</div><div class="row"><button class="btn chico" data-a="copiar" data-k="clave-nueva">Copiar</button><button class="btn chico fantasma" data-a="cerrar-clave">Listo</button></div></div></div>` : ''}
        <form class="stack" data-f="usuario"><label class="campo">Nombre<input name="nombre" required minlength="2"></label><label class="campo">Correo<input name="email" type="email" required></label>
        <div class="form-grid"><label class="campo">Rol<select name="rol"><option value="veterinario">Veterinario/a</option><option value="recepcion">Recepción</option><option value="finanzas">Finanzas</option><option value="admin_clinica">Administración</option></select></label>
        <label class="campo">Matrícula<input name="matricula" placeholder="Obligatoria para veterinarios"></label></div><button class="btn primario">Crear cuenta</button></form></div></div>`;
    else if (t === 'soporte') c = `<p class="muted" style="margin-bottom:14px">OCORO sólo entra a su clínica si usted lo aprueba, por un tiempo limitado y en sólo lectura. Cada consulta queda en la auditoría con el modo «soporte».</p>
      <div class="lista">${d.accesos.length ? d.accesos.map((a) => {
        const vig = a.expira_en && new Date(a.expira_en) > new Date();
        return `<div class="item"><div class="grow"><b class="mono">${esc(a.ticket)}</b> <span class="small muted">· solicitado ${fechaHora(a.creado_en)}</span><br><span class="small">${esc(a.motivo)}</span></div>
          ${!a.aprobado_en ? `${chipLibre('Pendiente', 'warn')}<select class="buscar" style="width:auto" id="horas-${a.id}" aria-label="Duración"><option value="1">1 hora</option><option value="2" selected>2 horas</option><option value="4">4 horas</option><option value="8">8 horas</option></select><button class="btn chico primario" data-a="aprobar" data-id="${a.id}">Aprobar</button>`
            : vig ? chipLibre(`Vigente hasta ${hora(a.expira_en)}`, 'acc') : chipLibre('Vencido')}</div>`;
      }).join('') : '<div class="vacio">No hay solicitudes de soporte.</div>'}</div>`;
    else if (t === 'auditoria') c = `<p class="muted" style="margin-bottom:12px">Registro de sólo agregar: nadie puede editarlo ni borrarlo, ni siquiera la administración.</p><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Cuándo</th><th>Quién</th><th>Acción</th><th>Sobre</th><th>Detalle</th></tr></thead><tbody>
      ${d.eventos.slice(0, 150).map((e) => `<tr><td class="num small">${fechaHora(e.en)}</td><td class="small">${esc(nombre(e.usuario_id) ?? ROL[e.rol] ?? e.rol)}${e.modo === 'soporte' ? ' ' + chipLibre('soporte', 'warn') : ''}</td>
        <td><span class="chip">${esc(e.accion)}</span></td><td class="small">${esc(e.entidad)}</td><td class="small mono muted">${e.detalle && Object.keys(e.detalle).length ? esc(JSON.stringify(e.detalle)).slice(0, 80) : ''}</td></tr>`).join('')}</tbody></table>${d.eventos.length ? '' : '<div class="vacio">Sin eventos.</div>'}</div>`;
    else c = `<div class="stack"><p class="muted">Sus datos son suyos: la exportación completa funciona incluso si la cuenta está suspendida por mora. Incluye pacientes, propietarios, actos, adendas, vacunas, citas y pagos.</p>
      <div class="row"><button class="btn primario" data-a="exportar">Generar exportación</button></div>
      ${S.d.exportacion ? `<div class="aviso ok"><div class="grow stack" style="gap:8px"><strong>Exportación del ${fechaHora(S.d.exportacion.exportado_en)}</strong>
        <span class="num">${['pacientes', 'actos', 'adendas', 'vacunaciones', 'citas', 'pagos'].map((k) => `${S.d.exportacion[k].length} ${k}`).join(' · ')}</span>
        <div class="row"><button class="btn chico" data-a="copiar-export">Copiar JSON</button>${S.modo === 'servidor' ? '<button class="btn chico" data-a="descargar-export">Descargar .json</button>' : ''}</div></div></div>` : ''}</div>`;
    return cabecera('Usuarios y seguridad', esc(sinDemo(S.yo.clinica?.nombre ?? ''))) + `<section class="panel"><div class="pestanas" role="tablist">${pest}</div>${c}</section>`;
  }
});
