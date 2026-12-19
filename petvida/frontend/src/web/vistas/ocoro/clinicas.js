// Web · OCORO · Clínicas afiliadas: alta, estado y planes.
Object.assign(CARGAS, {
  clinicas: async () => { S.d.clinicas = (await api('GET', '/api/ocoro/clinicas')).clinicas; }
});

Object.assign(VISTAS, {
  clinicas() {
    const l = S.d.clinicas, adm = tiene('ocoro_admin');
    const suma = (k) => l.reduce((s, c) => s + Number(c[k] || 0), 0);
    const kpi = (c, i, t, v) => `<div class="kpi"><span class="ico ${c}">${ico(i)}</span><div><div class="t">${t}</div><div class="v">${v}</div></div></div>`;
    return cabecera('Clínicas', 'OCORO ve conteos de uso y el estado del contrato. Nunca historias clínicas ni caja.', adm ? `<button class="btn primario" data-a="cajon" data-k="clinica">${ico('mas')}Alta de clínica</button>` : '') +
      `<div class="kpis">${kpi('c-blue', 'inicio', 'Clínicas operando', l.filter((c) => ['piloto', 'activa'].includes(c.estado)).length)}${kpi('c-green', 'huella', 'Pacientes registrados', suma('pacientes'))}
        ${kpi('c-purple', 'historial', 'Actos clínicos en 30 días', suma('actos_30d'))}${kpi('c-orange', 'movil', 'Propietarios con la app', suma('propietarios_app'))}</div>
      ${S.d.claveClinica ? `<div class="aviso ok"><div class="grow stack" style="gap:6px"><strong>Clínica creada. Administrador: ${esc(S.d.claveClinica.email)}</strong><span>Contraseña temporal (se muestra una sola vez; se pide cambiarla al primer ingreso):</span>
        <div class="secreto" id="clave-clinica">${esc(S.d.claveClinica.clave)}</div><div class="row"><button class="btn chico" data-a="copiar" data-k="clave-clinica">Copiar</button><button class="btn chico fantasma" data-a="cerrar-clave-clinica">Listo</button></div></div></div>` : ''}
      <section class="panel"><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Clínica</th><th>Plan</th><th>Estado</th><th class="monto">Pacientes</th><th class="monto">Equipo</th><th class="monto">Actos 30 d</th><th class="monto">Con app</th><th>Último uso</th></tr></thead><tbody>
      ${l.map((c) => `<tr><td><b>${esc(c.nombre)}</b><br><span class="small muted mono">${esc(c.subdominio)}.petvida.bo</span>${c.fundadora ? ' ' + chipLibre('Fundadora', 'acc') : ''}</td><td>${esc(c.plan)}</td>
        <td>${adm ? `<select class="buscar" style="width:auto;min-height:32px;padding:4px 8px" data-cambio="estado-clinica" data-id="${c.id}" aria-label="Estado de ${esc(c.nombre)}">${Object.entries(CLINICA).map(([k, [t]]) => `<option value="${k}" ${c.estado === k ? 'selected' : ''}>${t}</option>`).join('')}</select>` : chip(CLINICA, c.estado)}</td>
        <td class="monto num">${c.pacientes ?? 0}</td><td class="monto num">${c.usuarios ?? 0}</td><td class="monto num">${c.actos_30d ?? 0}</td><td class="monto num">${c.propietarios_app ?? 0}</td><td class="small num">${c.ultimo_uso ? fechaHora(c.ultimo_uso) : '—'}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  }
});
