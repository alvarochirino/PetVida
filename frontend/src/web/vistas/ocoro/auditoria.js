// Web · OCORO · Auditoría de la plataforma.
Object.assign(CARGAS, {
  auditoria: async () => { S.d.auditoria = (await api('GET', '/api/ocoro/auditoria')).eventos; }
});

Object.assign(VISTAS, {
  auditoria() {
    const l = S.d.auditoria;
    return cabecera('Auditoría OCORO', 'Todas las acciones de la plataforma, de sólo agregar.') +
      `<section class="panel"><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Cuándo</th><th>Rol</th><th>Acción</th><th>Sobre</th><th>Detalle</th></tr></thead><tbody>
      ${l.slice(0, 200).map((e) => `<tr><td class="num small">${fechaHora(e.en)}</td><td class="small">${esc(ROL[e.rol] ?? e.rol)}${e.modo === 'soporte' ? ' ' + chipLibre('soporte', 'warn') : ''}</td><td><span class="chip">${esc(e.accion)}</span></td><td class="small">${esc(e.entidad)}</td><td class="small mono muted">${e.detalle && Object.keys(e.detalle).length ? esc(JSON.stringify(e.detalle)).slice(0, 80) : ''}</td></tr>`).join('')}
      </tbody></table>${l.length ? '' : '<div class="vacio">Sin eventos.</div>'}</div></section>`;
  }
});
