// Web · Cuidado · Seguros externos y reclamos.
Object.assign(CARGAS, {
  seguros: async () => { S.d.seguros = await api('GET', '/api/polizas'); }
});

Object.assign(VISTAS, {
  seguros() {
    const { polizas, reclamos } = S.d.seguros, caja = tiene(...CAJA) && !soporte();
    const autorizado = reclamos.filter((r) => ['autorizado', 'pagado'].includes(r.estado)).reduce((a, r) => a + Number(r.monto_centavos), 0);
    return cabecera('Seguros externos', 'Pólizas que las familias registran (viaje, salud o accidentes). PetVida verifica vigencia y departamento de cobertura antes de presentar un reclamo; la aseguradora responde fuera de la plataforma.') +
      `<div class="kpis"><div class="kpi"><span class="ico c-blue">${ico('avion')}</span><div><div class="t">Pacientes con seguro</div><div class="v">${new Set(polizas.filter((p) => p.activa).map((p) => p.mascota_id)).size}</div></div></div>
        <div class="kpi"><span class="ico c-orange">${ico('documento')}</span><div><div class="t">Reclamos por responder</div><div class="v">${reclamos.filter((r) => r.estado === 'presentado').length}</div></div></div>
        <div class="kpi"><span class="ico c-green">${ico('caja')}</span><div><div class="t">Autorizado por aseguradoras</div><div class="v">${bsCorto(autorizado)}</div></div></div></div>
      <section class="panel"><div class="panel-cab"><h3>Pólizas de sus pacientes</h3><span class="small muted">Cobertura evaluada para ${esc(S.yo.clinica?.departamento ?? 'su departamento')}, hoy</span></div>
        <div class="tabla-wrap"><table class="tabla"><thead><tr><th>Mascota</th><th>Póliza</th><th>Vigencia</th><th>Cubre en</th><th>Aquí y hoy</th><th class="monto">Disponible</th><th></th></tr></thead><tbody>
        ${polizas.map((p) => `<tr><td><span class="row">${carita(p.especie, p.mascota, 'chico')}<span><b>${esc(p.mascota)}</b><br><span class="small muted">${esc(p.propietario)}</span></span></span></td>
          <td><b>${esc(p.aseguradora)}</b><br><span class="small muted">${TIPO_POLIZA[p.tipo]} · <span class="mono">${esc(p.numero)}</span></span></td><td class="num small">${fecha(p.vigente_desde)} → ${fecha(p.vigente_hasta)}</td>
          <td class="small">${esc(ambito(p.departamentos))}</td><td>${p.cobertura.cubre ? chipLibre('Cubre', 'ok') : `${chipLibre('No cubre', 'bad')}<br><span class="small muted">${esc(p.cobertura.motivos[0])}</span>`}</td>
          <td class="monto num">${bs(p.cobertura.disponible_centavos)}<br><span class="small muted">deducible ${bs(p.cobertura.deducible_centavos)}</span></td>
          <td>${!soporte() && p.cobertura.cubre ? `<button class="btn chico primario" data-a="cajon" data-k="reclamo" data-id="${p.id}">Presentar reclamo</button>` : ''}</td></tr>`).join('')}
        </tbody></table>${polizas.length ? '' : '<div class="vacio">Ningún paciente registró un seguro externo.</div>'}</div></section>
      <section class="panel"><div class="panel-cab"><h3>Reclamos de su clínica</h3></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Fecha</th><th>Mascota</th><th>Atención</th><th>Aseguradora</th><th class="monto">Monto</th><th>Estado</th><th></th></tr></thead><tbody>
        ${reclamos.map((r) => `<tr><td class="num small">${fecha(r.creado_en)}</td><td><b>${esc(r.mascota)}</b></td><td>${esc(r.descripcion)}${r.nota ? `<br><span class="small muted">${esc(r.nota)}</span>` : ''}</td>
          <td>${esc(r.aseguradora)}<br><span class="small mono">${esc(r.numero)}</span></td><td class="monto num">${bs(r.monto_centavos)}</td><td>${chip(RECLAMO, r.estado)}${r.autorizacion ? `<br><span class="small mono">${esc(r.autorizacion)}</span>` : ''}</td>
          <td>${caja && r.estado === 'presentado' ? `<div class="row"><button class="btn chico" data-a="cajon" data-k="reclamo-estado" data-id="${r.id}">Registrar respuesta</button></div>` : caja && r.estado === 'autorizado' ? `<button class="btn chico" data-a="reclamo-pagado" data-id="${r.id}">Marcar pagado</button>` : ''}</td></tr>`).join('')}
        </tbody></table>${reclamos.length ? '' : '<div class="vacio">Sin reclamos presentados.</div>'}</div></section>`;
  }
});
