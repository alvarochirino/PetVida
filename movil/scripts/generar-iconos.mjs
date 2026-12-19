// Genera los íconos y la pantalla de inicio del APK a partir de la marca de PetVida
// (huella con corazón, frontend/src/compartido/componentes/marca.js). Usa Playwright de la raíz del proyecto.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const FONDO = '#FFF6F9';
const huella = (t) => `<svg width="${t}" height="${t}" viewBox="0 0 64 64">
  <ellipse cx="13" cy="25" rx="6" ry="7.5" transform="rotate(-22 13 25)" fill="#B79CF0"/><ellipse cx="24.5" cy="12.5" rx="6" ry="8" transform="rotate(-8 24.5 12.5)" fill="#B79CF0"/>
  <ellipse cx="39.5" cy="12.5" rx="6" ry="8" transform="rotate(8 39.5 12.5)" fill="#B79CF0"/><ellipse cx="51" cy="25" rx="6" ry="7.5" transform="rotate(22 51 25)" fill="#B79CF0"/>
  <path d="M32 58C19 49 15 43 15 37.5c0-5.4 4.2-9 8.8-9 3.6 0 6.3 2 8.2 4.8 1.9-2.8 4.6-4.8 8.2-4.8 4.6 0 8.8 3.6 8.8 9C49 43 45 49 32 58z" fill="#F0508A"/>
  <ellipse cx="24.5" cy="37" rx="3.2" ry="2.2" transform="rotate(-30 24.5 37)" fill="#FFFFFF" opacity=".7"/></svg>`;
const marca = `<div style="font:700 150px Fredoka,Nunito,system-ui,sans-serif;color:#4A2E45;margin-top:10px">Pet<span style="color:#C9306F">Vida</span></div>`;

const piezas = [
  ['icon.png', 1024, FONDO, huella(760)],
  ['adaptive-icon.png', 1024, 'transparent', huella(560)],          // Android recorta el borde: zona segura al centro
  ['splash.png', 1024, 'transparent', huella(460) + marca],
  ['favicon.png', 48, FONDO, huella(40)]
];

const nav = await chromium.launch();
const p = await nav.newPage();
await p.goto('about:blank');
for (const [archivo, t, fondo, contenido] of piezas) {
  await p.setViewportSize({ width: t, height: t });
  await p.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@700&display=block">
    <body style="margin:0;width:${t}px;height:${t}px;background:${fondo};display:flex;flex-direction:column;align-items:center;justify-content:center">${contenido}</body>`);
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.screenshot({ path: path.join(ASSETS, archivo), omitBackground: fondo === 'transparent' });
  console.log('assets/' + archivo);
}
await nav.close();
