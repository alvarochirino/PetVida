// Web · Cuidado integral: actualización automática del tablero de urgencias (cada 8 s).
// el tablero de urgencias se actualiza solo (cada 8 s, si no hay un formulario abierto)
let ultimoTablero = 0;

TIC_EXTRA.push(() => {
  if (!S.portal || S.portal === 'app' || S.vista !== 'emergencias' || S.cajon || S.cargando || Date.now() - ultimoTablero < 8000) return;
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  ultimoTablero = Date.now();
  Promise.all([api('GET', '/api/ordenes?tipo=emergencia,ambulancia'), api('GET', '/api/panel')]).then(([o, p]) => {
    const antes = JSON.stringify(S.d.ordenes_urg?.map((x) => [x.id, x.estado, x.datos])); S.d.ordenes_urg = o.ordenes; S.d.panel = p;
    if (antes !== JSON.stringify(o.ordenes.map((x) => [x.id, x.estado, x.datos])) && S.vista === 'emergencias') render();
  }).catch(() => {});
});

TIC_EXTRA.push(() => document.querySelectorAll('[data-desde]').forEach((el) => { el.textContent = haceMin(el.dataset.desde); }));
