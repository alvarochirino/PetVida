// Móvil · Navegación de la app y apertura del pago.
// ------------------------------------------------------------------ acciones, formularios y eventos
function abrirPago(k) {
  const total = k.items.reduce((a, i) => a + i.precio * i.cantidad, 0);
  S.d.checkout = { medio: 'tarjeta', ...k, total }; S.d.pago = null;
  ir('app', 'pago');
}

async function irApp(k, id) {
  const primera = () => mascotaSel()?.id ?? S.d.mascotas?.[0]?.id;
  if (k === 'pedir-rapido') { if (!S.d.mascotas) await cargarMascotas(); return ir('app', 'pedir', primera()); }
  if (k === 'historial-rapido' || k === 'vacunas-rapido') { if (!S.d.mascotas) await cargarMascotas(); S.d.tabHist = k === 'vacunas-rapido' ? 'vacunas' : 'resumen'; return ir('app', 'historial', primera()); }
  if (k === 'historial' && id) S.d.mascotaSel = id;
  if (k === 'compartir') S.d.codigo = null;
  if (k === 'historial' && !id) return ir('app', 'historial', primera());
  return ir('app', k, id || null);
}
