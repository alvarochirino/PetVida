// Web · Clínica · Lista y búsqueda de pacientes.
Object.assign(CARGAS, {
  pacientes: async () => { S.d.pacientes = (await api('GET', '/api/pacientes?buscar=' + encodeURIComponent(S.d.buscar ?? ''))).pacientes; }
});

Object.assign(VISTAS, {
  pacientes() {
    const l = S.d.pacientes;
    return cabecera('Pacientes', 'Mascotas atendidas en su clínica. Otras clínicas no ven esta lista.',
        tiene(...STAFF) && !soporte() ? `<button class="btn" data-a="cajon" data-k="vincular">${ico('qr')}Vincular con código</button><button class="btn primario" data-a="cajon" data-k="paciente">${ico('mas')}Registrar paciente</button>` : '') +
      `<section class="panel"><div class="panel-cab"><div class="buscador" style="flex:1 1 280px;max-width:440px">${ico('buscar')}<input class="buscar" type="search" id="buscar" placeholder="Nombre, propietario, microchip o teléfono" value="${esc(S.d.buscar ?? '')}" data-buscar aria-label="Buscar pacientes"></div><span class="small muted">${l.length} resultados</span></div>
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th>Paciente</th><th>Historia</th><th>Especie</th><th>Propietario</th><th>Teléfono</th><th>Microchip</th></tr></thead><tbody>
      ${l.map((p) => `<tr class="click" data-a="ficha" data-id="${p.id}"><td><span class="row">${carita(p.especie, p.nombre, 'chico')}<b>${esc(p.nombre)}</b>${p.estado === 'trasladado' ? chipLibre('Trasladado', 'warn') : ''}</span></td><td class="mono">${esc(p.historia_numero)}</td><td>${esc(ESPECIE[p.especie])}${p.raza ? ` · <span class="muted">${esc(p.raza)}</span>` : ''}</td>
        <td>${esc(p.propietario)}</td><td class="num">${esc(p.telefono)}</td><td class="mono small">${esc(p.microchip ?? '—')}</td></tr>`).join('')}
      </tbody></table>${l.length ? '' : '<div class="vacio">Sin resultados.</div>'}</div></section>`;
  }
});
