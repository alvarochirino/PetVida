// Compartido · Reloj de la interfaz y sondeos periódicos (cobro QR en caja, pagos en la app y TIC_EXTRA).
// ------------------------------------------------------------------ reloj y sondeos (cobro QR en caja, pago en la app)
let ultimoSondeo = 0;

const TIC_EXTRA = [];

   // sondeos de otras pantallas (tablero de urgencias, seguimiento en la app)
function tic() {
  TIC_EXTRA.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  document.querySelectorAll('[data-cuenta]').forEach((el) => {
    const s = Math.max(0, Math.round((new Date(el.dataset.cuenta) - Date.now()) / 1000));
    el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  });
  if (Date.now() - ultimoSondeo < 2500) return;
  if (S.vista === 'caja' && S.d.qr?.estado === 'pendiente') {
    ultimoSondeo = Date.now();
    api('GET', '/api/pagos?fecha=' + hoy()).then((p) => {
      const q = p.pagos.find((x) => x.id === S.d.qr?.id);
      if (q && q.estado !== S.d.qr.estado) { Object.assign(S.d.qr, { estado: q.estado, referencia: q.referencia_proveedor }); if (S.d.cajaFecha === hoy()) S.d.caja = p; render(); if (q.estado === 'confirmado') aviso('El banco confirmó el pago'); }
    }).catch(() => {});
  }
  if (S.portal === 'app' && S.vista === 'pago' && S.d.pago?.estado === 'pendiente_pago') {
    ultimoSondeo = Date.now();
    api('GET', '/api/app/ordenes').then((r) => {
      const o = r.ordenes.find((x) => x.id === S.d.pago?.ordenId);
      if (o && o.estado !== 'pendiente_pago') { S.d.pago.estado = o.estado; S.d.pago.orden = o; render(); }
    }).catch(() => {});
  }
}
