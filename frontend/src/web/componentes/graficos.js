// Web · Gráficos SVG del panel (barras y dona) y variación porcentual.
// ---- gráficos (SVG con una sola escala)
function graficoBarras(serie) {
  const W = 360, H = 180, iz = 30, ab = 22, ar = 14, max = Math.max(4, ...serie.map((s) => s.n));
  const paso = Math.ceil(max / 4 / 5) * 5 || 1, tope = paso * 4, an = (W - iz - 6) / serie.length;
  const y = (v) => H - ab - (v / tope) * (H - ab - ar);
  let g = '';
  for (let i = 0; i <= 4; i++) g += `<line class="rejilla" x1="${iz}" x2="${W - 4}" y1="${y(i * paso)}" y2="${y(i * paso)}"/><text x="${iz - 6}" y="${y(i * paso) + 4}" text-anchor="end">${i * paso}</text>`;
  serie.forEach((s, i) => {
    const x = iz + i * an + an * 0.18, w = an * 0.64, ult = i === serie.length - 1;
    g += `<rect class="barra ${ult ? 'ultima' : ''}" x="${x}" y="${y(s.n)}" width="${w}" height="${Math.max(0, H - ab - y(s.n))}" rx="4"><title>${capital(mesCorto(s.mes))}: ${s.n}</title></rect>`;
    g += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${capital(mesCorto(s.mes))}</text>`;
    if (ult || s.n === max) g += `<text class="valor" x="${x + w / 2}" y="${y(s.n) - 5}" text-anchor="middle">${s.n}</text>`;
  });
  return `<div class="grafico"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pacientes atendidos por mes">${g}</svg></div>`;
}

const COLORES_DONA = ['#F27BA5', '#9E73E8', '#3FB98E', '#5A9BEA', '#F2944A', '#E0B23A', '#E0465F', '#2BB7B3', '#B58A6A'];

function graficoDona(obj) {
  const items = Object.entries(obj).filter(([, v]) => v > 0);
  const total = items.reduce((a, [, v]) => a + v, 0);
  if (!total) return '<div class="vacio">Aún no hay servicios en los últimos 90 días.</div>';
  const R = 52, C = 2 * Math.PI * R; let acum = 0;
  const arcos = items.map(([k, v], i) => { const l = (v / total) * C; const s = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${COLORES_DONA[i % COLORES_DONA.length]}" stroke-width="20" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-acum}" transform="rotate(-90 70 70)"><title>${esc(k)}: ${v}</title></circle>`; acum += l; return s; }).join('');
  return `<div class="dona grafico"><svg viewBox="0 0 140 140" role="img" aria-label="Distribución de servicios">${arcos}<text class="total" x="70" y="72" text-anchor="middle">${total}</text><text class="lbl" x="70" y="89" text-anchor="middle">servicios</text></svg>
    <div class="leyenda grow">${items.map(([k, v], i) => `<div class="fila"><span><span class="c" style="background:${COLORES_DONA[i % COLORES_DONA.length]}"></span>${esc(k)}</span><b>${Math.round((v / total) * 100)} %</b></div>`).join('')}</div></div>`;
}

const variacion = (a, b) => { if (b == null || !b) return a ? '' : ''; const p = Math.round(((a - b) / b) * 100); return `<span class="d ${p >= 0 ? 'sube' : 'baja'}">${p >= 0 ? '+' : ''}${p} % vs. mes anterior</span>`; };
