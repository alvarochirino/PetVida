// Compartido · Marca PetVida: huella con almohadilla en forma de corazón.
// Marca PetVida: huella con almohadilla en forma de corazón.
const MARCA_SVG = (t = 40, dedos = '#B79CF0') => `<svg width="${t}" height="${t}" viewBox="0 0 64 64" aria-hidden="true">
  <ellipse cx="13" cy="25" rx="6" ry="7.5" transform="rotate(-22 13 25)" fill="${dedos}"/><ellipse cx="24.5" cy="12.5" rx="6" ry="8" transform="rotate(-8 24.5 12.5)" fill="${dedos}"/>
  <ellipse cx="39.5" cy="12.5" rx="6" ry="8" transform="rotate(8 39.5 12.5)" fill="${dedos}"/><ellipse cx="51" cy="25" rx="6" ry="7.5" transform="rotate(22 51 25)" fill="${dedos}"/>
  <path d="M32 58C19 49 15 43 15 37.5c0-5.4 4.2-9 8.8-9 3.6 0 6.3 2 8.2 4.8 1.9-2.8 4.6-4.8 8.2-4.8 4.6 0 8.8 3.6 8.8 9C49 43 45 49 32 58z" fill="#F0508A"/>
  <ellipse cx="24.5" cy="37" rx="3.2" ry="2.2" transform="rotate(-30 24.5 37)" fill="#FFFFFF" opacity=".7"/></svg>`;

const LOGO = (lema = '', t = 40) => `<span class="logo">${MARCA_SVG(t)}<span><span class="pal"><span>Pet</span><b>Vida</b></span>${lema ? `<span class="lema">${esc(lema)}</span>` : ''}</span></span>`;
