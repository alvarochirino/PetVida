#!/usr/bin/env node
// Recorrido automático de la interfaz: entra con las 10 cuentas de demostración, abre cada pantalla del portal
// (menú lateral) y de la app (todas las pantallas), abre el primer cajón de cada pantalla y guarda una captura.
// Informa los errores de JavaScript. Con --referencia compara las capturas con un recorrido anterior.
//
// Uso:
//   node frontend/pruebas/recorrido.mjs                         simulador (frontend/dist/petvida-web.html)
//   node frontend/pruebas/recorrido.mjs --url http://localhost:8080   servidor real (npm run api + npm run dev)
//   node frontend/pruebas/recorrido.mjs --guardar-referencia    guarda las huellas en frontend/pruebas/referencia.json
//   node frontend/pruebas/recorrido.mjs --referencia            compara con esa referencia (sólo en simulador)
// Requiere: npm install (raíz) y una vez «npx playwright install chromium».
// En el simulador la hora queda fija y el azar es determinista, para que las capturas sean comparables.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const URL_ = arg('--url');
const SAL = path.resolve(arg('--salida') ?? path.join(AQUI, 'capturas'));
const REF = path.join(AQUI, 'referencia.json');
const HORA = Date.parse('2026-12-18T14:30:00-04:00');
const CUENTAS = ['admin@demo.kuravet.bo', 'vet@demo.kuravet.bo', 'recepcion@demo.kuravet.bo', 'caja@demo.kuravet.bo', 'vet@sanmartin.demo.kuravet.bo',
  '+59170000021', '+59170000055', '+59170000077', 'ocoro@demo.kuravet.bo', 'soporte@demo.kuravet.bo'];
const GANCHO = ';window.__KV = { S, A, APP };\n';
const IGNORAR = [/file:.*\/api\/salud/, /ERR_FAILED/, /status of 4\d\d/];

fs.mkdirSync(SAL, { recursive: true });
let html = fs.readFileSync(path.join(AQUI, '..', 'dist', 'petvida-web.html'), 'utf8');
const conGancho = (t) => { const fin = t.lastIndexOf('})();', t.lastIndexOf('</script>')); return t.slice(0, fin) + GANCHO + t.slice(fin); };
html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + conGancho(html) + '</html>';
const archivoLocal = path.join(SAL, '_pagina.html');
if (!URL_) fs.writeFileSync(archivoLocal, html);

function azar() {
  let s = 20261218; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  crypto.getRandomValues = (a) => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 2 ** (8 * (a.BYTES_PER_ELEMENT || 1))); return a; };
  let n = 0; crypto.randomUUID = () => `00000000-0000-4000-8000-${(++n).toString(16).padStart(12, '0')}`;
}

const browser = await chromium.launch();
const huellas = {}, errores = [];
for (const cuenta of CUENTAS) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, reducedMotion: 'reduce', locale: 'es-BO', timezoneId: 'America/La_Paz' });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const page = await ctx.newPage();
  if (URL_) {
    await page.route((u) => u.pathname === '/' || u.pathname === '/index.html', async (r) => { const resp = await r.fetch(); r.fulfill({ response: resp, body: conGancho(await resp.text()) }); });
  } else { await page.clock.setFixedTime(HORA); await page.addInitScript(azar); }
  page.on('pageerror', (e) => errores.push(`${cuenta}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORAR.some((r) => r.test(m.text()))) errores.push(`${cuenta} (consola): ${m.text()}`); });
  const espera = (ms = 900) => page.waitForTimeout(ms);
  const foto = async (nombre) => {
    const b = await page.screenshot({ fullPage: true, animations: 'disabled' });
    huellas[`${cuenta}/${nombre}`] = crypto.createHash('sha256').update(b).digest('hex');
    fs.writeFileSync(path.join(SAL, `${cuenta.replace(/[@+.]/g, '_')}-${nombre}.png`), b);
  };
  await page.goto(URL_ ?? 'file://' + archivoLocal);
  await page.waitForSelector('[data-a="cuenta"]');
  const tab = cuenta.startsWith('+') ? 'app' : /^(ocoro|soporte)@/.test(cuenta) ? 'ocoro' : null;
  if (tab) { await page.click(`[data-a="entrada-tab"][data-k="${tab}"]`); await espera(450); }
  await foto('00-entrada');
  await page.evaluate((c) => [...document.querySelectorAll('[data-a="cuenta"]')].find((x) => x.dataset.id === c)?.click(), cuenta);
  await espera(1800);
  if (await page.$('form[data-f="otp"]')) { await page.click('form[data-f="otp"] button.primario'); await espera(1400); }
  await foto('01-inicio');
  let i = 2;
  const cajon = async (k) => {
    const c = await page.evaluate(() => { const b = document.querySelector('.principal [data-a="cajon"], .tel-cuerpo [data-a="cajon"]'); if (!b) return null; b.click(); return b.dataset.k || 'cajon'; });
    if (c) { await espera(450); await foto(`${String(i++).padStart(2, '0')}-${k}-cajon-${c}`); await page.keyboard.press('Escape'); await espera(450); }
  };
  if (!cuenta.startsWith('+')) {
    const menu = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-a="nav"]')].map((b) => b.dataset.k))]);
    for (const k of menu) {
      await page.evaluate((k) => document.querySelector(`[data-a="nav"][data-k="${k}"]`)?.click(), k);
      await espera(); await foto(`${String(i++).padStart(2, '0')}-${k}`); await cajon(k);
    }
  } else {
    const pantallas = await page.evaluate(() => Object.keys(window.__KV.APP).sort());
    for (const k of pantallas) {
      await page.evaluate((k) => window.__KV.A['app-ir']({ k, id: window.__KV.S.d.mascotas?.[0]?.id }), k).catch((e) => errores.push(`${cuenta} ${k}: ${e.message}`));
      await espera(); await foto(`${String(i++).padStart(2, '0')}-app-${k}`); await cajon(k);
    }
  }
  await ctx.close();
}
await browser.close();

console.log(`Pantallas capturadas: ${Object.keys(huellas).length} (en ${path.relative(process.cwd(), SAL)})`);
console.log(errores.length ? `Errores de la página (${errores.length}):\n  ` + errores.join('\n  ') : 'Sin errores de JavaScript.');
let fallas = errores.length;
if (process.argv.includes('--guardar-referencia')) { fs.writeFileSync(REF, JSON.stringify(huellas, null, 1) + '\n'); console.log('Referencia guardada en frontend/pruebas/referencia.json'); }
if (process.argv.includes('--referencia')) {
  const ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
  const claves = [...new Set([...Object.keys(ref), ...Object.keys(huellas)])];
  const dif = claves.filter((k) => ref[k] !== huellas[k]);
  console.log(dif.length ? `Pantallas que cambiaron respecto de la referencia (${dif.length}):\n  ` + dif.join('\n  ') : `Las ${claves.length} pantallas son idénticas a la referencia.`);
  fallas += dif.length;
}
process.exit(fallas ? 1 : 0);
