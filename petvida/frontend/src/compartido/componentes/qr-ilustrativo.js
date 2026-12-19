// Compartido · Dibujo del QR ilustrativo de cobro (patrón determinista, no pagable).
// ------------------------------------------------------------------ QR ilustrativo (patrón determinista, no pagable)
function dibujarQR(canvas, texto) {
  const n = 29, ctx = canvas.getContext('2d'); let h = 2166136261;
  for (const ch of texto) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, n, n); ctx.fillStyle = '#4A2E45';
  const ojo = (x, y) => { ctx.fillRect(x, y, 7, 7); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + 1, y + 1, 5, 5); ctx.fillStyle = '#4A2E45'; ctx.fillRect(x + 2, y + 2, 3, 3); };
  const enOjo = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!enOjo(x, y) && rnd() > 0.52) ctx.fillRect(x, y, 1, 1);
  ojo(0, 0); ojo(n - 7, 0); ojo(0, n - 7);
}
