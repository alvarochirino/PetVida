// Web · Servicios · Laboratorio: solicitudes, muestras y resultados.
Object.assign(CARGAS, {
  laboratorio: async () => { S.d.ordenes_analisis = (await api('GET', '/api/ordenes?tipo=analisis')).ordenes; }
});

Object.assign(VISTAS, {
  laboratorio() {
    const l = S.d.ordenes_analisis, t = tabActiva('tabLab', 'curso');
    const enCurso = l.filter((o) => ['solicitado', 'muestra_tomada', 'en_proceso'].includes(o.estado)), listos = l.filter((o) => o.estado === 'resultado_listo'), otros = l.filter((o) => ['pendiente_pago', 'cancelada'].includes(o.estado));
    const lista = { curso: enCurso, listos, otros }[t];
    return cabecera('Laboratorio', 'Análisis pedidos y pagados desde la app. Los resultados los carga y valida un veterinario; recién entonces los ve la familia.') +
      `<div class="kpis">${[['solicitado', 'Por tomar muestra'], ['muestra_tomada', 'Muestras recibidas'], ['en_proceso', 'En proceso'], ['resultado_listo', 'Resultados entregados']]
        .map(([e, x], i) => `<div class="kpi"><span class="ico ${['c-blue', 'c-orange', 'c-purple', 'c-green'][i]}">${ico(i === 3 ? 'documento' : 'matraz')}</span><div><div class="t">${x}</div><div class="v">${l.filter((o) => o.estado === e).length}</div></div></div>`).join('')}</div>
      <section class="panel">${filtroTabs('tabLab', [['curso', 'En curso', enCurso.length], ['listos', 'Con resultado', listos.length], ['otros', 'Sin pagar o cancelados', otros.length]])}
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th>Pedido</th><th>Paciente</th><th>Análisis</th><th>Estado</th><th></th></tr></thead><tbody>
      ${lista.map((o) => `<tr><td class="num small">${fechaHora(o.creado_en)}</td><td><span class="row">${avatar(o.mascota, 'chico')}<span><b>${esc(o.mascota)}</b><br><span class="small muted">${esc(o.propietario)}</span></span></span></td>
        <td>${esc(o.items.map((i) => i.nombre).join(', '))}${o.resultados === 'reservado' ? '<br><span class="small muted">Resultado visible sólo para veterinarios</span>' : ''}</td><td>${chip(ORDEN, o.estado)}</td><td>${botonesOrden(o)}</td></tr>`).join('')}
      </tbody></table>${lista.length ? '' : '<div class="vacio">No hay análisis en esta lista.</div>'}</div></section>`;
  }
});
