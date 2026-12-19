// Compartido · Ilustraciones kawaii dibujadas en SVG: caritas de mascotas por especie, escenas y decoraciones.
// ------------------------------------------------------------------ ilustraciones kawaii (dibujo propio, sin imágenes externas)
const PALETA_MASCOTA = [['#F7C99B', '#E3A16C'], ['#FFFFFF', '#D9DEE8'], ['#FFD9E4', '#F4A6BE'], ['#CDEEDD', '#97D3B5'], ['#E4D6FF', '#BFA6EE'], ['#FFEBA6', '#F2CC5E'], ['#CFE7FF', '#9CC8F2'], ['#E9C8B0', '#C99D7E']];

const hashTxt = (t) => { let h = 0; for (const ch of String(t)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

const OJOS = (y = 52, dx = 13) => `<circle cx="${50 - dx}" cy="${y}" r="4.6" fill="#4A2E45"/><circle cx="${50 + dx}" cy="${y}" r="4.6" fill="#4A2E45"/><circle cx="${51.6 - dx}" cy="${y - 1.7}" r="1.6" fill="#fff"/><circle cx="${51.6 + dx}" cy="${y - 1.7}" r="1.6" fill="#fff"/>`;

const RUBOR = (y = 62, dx = 21) => `<ellipse cx="${50 - dx}" cy="${y}" rx="5.5" ry="3.4" fill="#FF9EBB" opacity=".8"/><ellipse cx="${50 + dx}" cy="${y}" rx="5.5" ry="3.4" fill="#FF9EBB" opacity=".8"/>`;

const BOCA = (y) => `<path d="M50 ${y}q-3 4.5-6.5 2.6M50 ${y}q3 4.5 6.5 2.6" stroke="#4A2E45" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;

const CARAS = {
  canino: (c, o) => `<path d="M20 28c-10 3-13 26-5 36 5 6 12-2 14-14z" fill="${o}"/><path d="M80 28c10 3 13 26 5 36-5 6-12-2-14-14z" fill="${o}"/><ellipse cx="50" cy="56" rx="33" ry="30" fill="${c}"/>
    <ellipse cx="50" cy="69" rx="15" ry="11" fill="#FFF7EE"/>${OJOS(53)}<ellipse cx="50" cy="63.5" rx="5" ry="3.6" fill="#4A2E45"/>${BOCA(67)}${RUBOR(64, 22)}`,
  felino: (c, o) => `<path d="M19 42l6-30 20 18z" fill="${c}" stroke="${o}" stroke-width="1.5"/><path d="M81 42l-6-30-20 18z" fill="${c}" stroke="${o}" stroke-width="1.5"/><path d="M24 34l3-15 10 10z" fill="#FFB3C9"/><path d="M76 34l-3-15-10 10z" fill="#FFB3C9"/>
    <ellipse cx="50" cy="58" rx="34" ry="29" fill="${c}" stroke="${o}" stroke-width="1.5"/>${OJOS(55, 14)}<path d="M46.5 63h7l-3.5 3.5z" fill="#F27BA5"/>${BOCA(66.5)}
    <path d="M13 60l12 2M13 67l12-1M87 60l-12 2M87 67l-12-1" stroke="${o}" stroke-width="2" stroke-linecap="round"/>${RUBOR(66, 22)}`,
  conejo: (c, o) => `<ellipse cx="38" cy="24" rx="8" ry="21" fill="${c}" stroke="${o}" stroke-width="1.5" transform="rotate(-10 38 24)"/><ellipse cx="62" cy="24" rx="8" ry="21" fill="${c}" stroke="${o}" stroke-width="1.5" transform="rotate(10 62 24)"/>
    <ellipse cx="38" cy="25" rx="3.6" ry="14" fill="#FFB3C9" transform="rotate(-10 38 25)"/><ellipse cx="62" cy="25" rx="3.6" ry="14" fill="#FFB3C9" transform="rotate(10 62 25)"/>
    <ellipse cx="50" cy="63" rx="30" ry="26" fill="${c}" stroke="${o}" stroke-width="1.5"/>${OJOS(60, 12)}<ellipse cx="50" cy="68" rx="3" ry="2.2" fill="#F27BA5"/>${BOCA(70)}${RUBOR(70, 20)}`,
  ave: (c, o) => `<path d="M46 24q3-13 10-7-6 1-6 8z" fill="${o}"/><circle cx="50" cy="57" r="31" fill="${c}"/><path d="M22 60q-8 6-4 14 8-2 10-10z" fill="${o}"/><path d="M78 60q8 6 4 14-8-2-10-10z" fill="${o}"/>
    ${OJOS(52, 12)}<path d="M44 59l6 7 6-7z" fill="#FFB24A"/>${RUBOR(63, 21)}`,
  otro: (c, o) => `<circle cx="24" cy="30" r="11" fill="${o}"/><circle cx="76" cy="30" r="11" fill="${o}"/><circle cx="24" cy="30" r="5" fill="#FFB3C9"/><circle cx="76" cy="30" r="5" fill="#FFB3C9"/>
    <ellipse cx="50" cy="57" rx="33" ry="29" fill="${c}"/><ellipse cx="50" cy="67" rx="12" ry="9" fill="#FFF7EE"/>${OJOS(52)}<ellipse cx="50" cy="63" rx="4" ry="3" fill="#4A2E45"/>${BOCA(66)}${RUBOR(63, 22)}`
};

const colorMascota = (nombre) => PALETA_MASCOTA[hashTxt(nombre) % PALETA_MASCOTA.length];

const caraSVG = (especie, nombre) => { const [c, o] = colorMascota(nombre); return `<svg viewBox="0 0 100 100" aria-hidden="true">${(CARAS[especie] ?? CARAS.otro)(c, o)}</svg>`; };

const carita = (especie, nombre, tam = '') => `<span class="carita ${tam} cf-${hashTxt(nombre) % 8}" aria-hidden="true">${caraSVG(especie, nombre)}</span>`;

const cara = (especie, nombre, x, y, t) => { const [c, o] = colorMascota(nombre); return `<svg x="${x}" y="${y}" width="${t}" height="${t}" viewBox="0 0 100 100">${(CARAS[especie] ?? CARAS.otro)(c, o)}</svg>`; };

const corazonSVG = (x, y, t, color) => `<path transform="translate(${x} ${y}) scale(${t / 24})" d="M12 21s-8-5-8-11a4.4 4.4 0 0 1 8-2.6A4.4 4.4 0 0 1 20 10c0 6-8 11-8 11z" fill="${color}"/>`;

const huellaSVG = (x, y, t, color, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${t / 24})" fill="${color}"><ellipse cx="6" cy="9" rx="2.3" ry="2.9"/><ellipse cx="10" cy="5" rx="2.3" ry="2.9"/><ellipse cx="14" cy="5" rx="2.3" ry="2.9"/><ellipse cx="18" cy="9" rx="2.3" ry="2.9"/><path d="M12 11c-4 0-6.5 4-6.5 6.3 0 2 1.8 2.9 3.4 2.3 1.2-.4 2-.8 3.1-.8s1.9.4 3.1.8c1.6.6 3.4-.3 3.4-2.3 0-2.3-2.5-6.3-6.5-6.3z"/></g>`;

const destello = (x, y, t, color) => `<path transform="translate(${x} ${y}) scale(${t / 10})" d="M5 0l1.3 3.7L10 5 6.3 6.3 5 10 3.7 6.3 0 5l3.7-1.3z" fill="${color}"/>`;

const KAWAII = {
  // perrito, gatito y conejito juntos, con corazones y huellitas (portada)
  escena: () => `<svg viewBox="0 0 440 300" role="img" aria-label="Ilustración: un perrito, un gatito y un conejito felices">
    <ellipse cx="220" cy="276" rx="196" ry="20" fill="#FFFFFF" opacity=".75"/>
    <circle cx="220" cy="160" r="128" fill="#FFFFFF" opacity=".4"/>${corazonSVG(60, 70, 34, '#FFD3E2')}${corazonSVG(340, 28, 30, '#FFD3E2')}${huellaSVG(26, 40, 34, '#F7B6CC', -20)}${huellaSVG(378, 64, 30, '#C9B6F5', 18)}${huellaSVG(400, 196, 22, '#9EDBC2', 30)}
    ${destello(80, 22, 16, '#FFD45E')}${destello(352, 20, 12, '#FFB2C8')}${destello(30, 182, 12, '#B9A2F2')}${corazonSVG(330, 118, 22, '#FF9EBB')}${corazonSVG(64, 120, 18, '#C9B6F5')}
    <g><circle cx="370" cy="130" r="17" fill="#FFFFFF"/><path d="M366 120h8v6h6v8h-6v6h-8v-6h-6v-8h6z" fill="#F0508A"/></g>
    <ellipse cx="98" cy="236" rx="52" ry="40" fill="#E4D6FF"/><path d="M146 246c22 0 26-30 6-30" stroke="#BFA6EE" stroke-width="12" fill="none" stroke-linecap="round"/>
    <ellipse cx="78" cy="270" rx="15" ry="9" fill="#F1E8FF"/><ellipse cx="118" cy="270" rx="15" ry="9" fill="#F1E8FF"/>
    ${cara('felino', 'Mia', 38, 128, 120)}<path d="M100 214l-12-8v16zM100 214l12-8v16z" fill="#F27BA5"/><circle cx="100" cy="214" r="3.5" fill="#E0507A"/>
    <ellipse cx="222" cy="226" rx="74" ry="56" fill="#F7C99B"/><ellipse cx="222" cy="240" rx="40" ry="30" fill="#FFF7EE"/>
    <ellipse cx="190" cy="276" rx="20" ry="11" fill="#FFF7EE"/><ellipse cx="254" cy="276" rx="20" ry="11" fill="#FFF7EE"/>
    <path d="M292 214c26-6 30-34 14-40" stroke="#E3A16C" stroke-width="13" fill="none" stroke-linecap="round"/>
    ${cara('canino', 'Toby', 142, 56, 160)}<path d="M180 196q42 16 84 0" stroke="#F0508A" stroke-width="7" fill="none" stroke-linecap="round"/>${corazonSVG(212, 198, 20, '#FFD45E')}
    <ellipse cx="350" cy="244" rx="42" ry="34" fill="#FFD9E4"/><ellipse cx="333" cy="274" rx="13" ry="8" fill="#FFE9F0"/><ellipse cx="367" cy="274" rx="13" ry="8" fill="#FFE9F0"/><circle cx="392" cy="252" r="10" fill="#FFFFFF"/>
    ${cara('conejo', 'Copito', 298, 132, 104)}</svg>`,
  // dúo pequeño para tarjetas y banners
  duo: () => `<svg viewBox="0 0 120 100" aria-hidden="true">${corazonSVG(46, 2, 30, '#FFFFFF')}${cara('felino', 'Mia', 0, 30, 64)}${cara('canino', 'Toby', 50, 22, 72)}</svg>`,
  // gatito durmiendo (pie de la barra lateral)
  dormido: () => `<svg viewBox="0 0 92 70" aria-hidden="true"><ellipse cx="46" cy="62" rx="40" ry="6" fill="#F6DCE7"/><path d="M12 56c0-16 15-27 34-27 18 0 32 9 32 22 0 4-3 6-8 6H18c-4 0-6-1-6-1z" fill="#FFD9E4"/>
    <path d="M72 54c8 0 12-6 10-11" stroke="#F4A6BE" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M18 38l3-13 10 9z" fill="#FFD9E4"/><path d="M37 33l7-11 4 13z" fill="#FFD9E4"/>
    <path d="M23 45q3 3 6 0M34 45q3 3 6 0" stroke="#4A2E45" stroke-width="1.8" fill="none" stroke-linecap="round"/><ellipse cx="23" cy="50" rx="3.4" ry="2" fill="#FF9EBB"/><ellipse cx="41" cy="50" rx="3.4" ry="2" fill="#FF9EBB"/>
    <text x="54" y="22" font-family="Arial" font-weight="700" font-size="12" fill="#B79CF0">z</text><text x="63" y="12" font-family="Arial" font-weight="700" font-size="9" fill="#B79CF0">z</text></svg>`,
  // perrito con curita (urgencias)
  curita: () => `<svg viewBox="0 0 100 100" aria-hidden="true">${cara('canino', 'Toby', 0, 0, 100)}<g transform="rotate(-25 70 30)"><rect x="56" y="24" width="30" height="12" rx="6" fill="#FFE3C7" stroke="#F2B79A" stroke-width="1.5"/><circle cx="68" cy="30" r="1.2" fill="#F2B79A"/><circle cx="74" cy="30" r="1.2" fill="#F2B79A"/></g></svg>`
};
