// Móvil · Cuidado integral: seguimiento de la urgencia (cada 6 s) y aviso al cambiar de estado.
// seguimiento de la urgencia en la app (cada 6 s) y aviso cuando cambia de estado
let ultimoSeguimiento = 0;

TIC_EXTRA.push(() => {
  if (S.portal !== 'app' || !['urgencia', 'inicio'].includes(S.vista) || S.cargando || Date.now() - ultimoSeguimiento < 6000) return;
  const abierta = (S.d.misOrdenes ?? []).find((o) => ['emergencia', 'ambulancia'].includes(o.tipo) && URGENCIA_ABIERTA.includes(o.estado));
  if (!abierta) return;
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  ultimoSeguimiento = Date.now();
  api('GET', '/api/app/ordenes').then((r) => {
    const n = r.ordenes.find((x) => x.id === abierta.id);
    S.d.misOrdenes = r.ordenes;
    if (n && (n.estado !== abierta.estado || JSON.stringify(n.datos) !== JSON.stringify(abierta.datos))) {
      if (n.estado !== abierta.estado) notificar(`PetVida · ${n.tipo === 'ambulancia' ? 'Ambulancia' : 'Emergencia'}`, `${n.mascota}: ${ORDEN[n.estado]?.[0] ?? n.estado}${n.datos?.eta_min ? ` · unos ${n.datos.eta_min} min` : ''}`);
      else render();
    }
  }).catch(() => {});
});
