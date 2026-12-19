#!/usr/bin/env node
// Genera docs/interfaces-catalogo.md: cada archivo de la interfaz con las pantallas, cajones y eventos que define
// y las rutas de la API que llama. Se basa en frontend/manifiesto.json, así que refleja siempre el código real.
// Uso: node herramientas/documentar-interfaces.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FE = path.join(RAIZ, 'frontend');
const m = JSON.parse(fs.readFileSync(path.join(FE, 'manifiesto.json'), 'utf8'));
const NOMBRE = { CARGAS: 'carga', VISTAS: 'vista', APP: 'pantalla', CAJONES: 'cajón', APP_LISTO: 'lista', A: 'acción', F: 'formulario', C: 'cambio' };

function clavesCompletas(texto) {
  const res = {};
  const re = /Object\.assign\((CARGAS|VISTAS|APP|CAJONES|APP_LISTO|A|F|C), \{\n([\s\S]*?)\n\}\);/g;
  for (const [, reg, cuerpo] of texto.matchAll(re))
    for (const x of cuerpo.matchAll(/^ {2}(?:async )?(?:'([^']+)'|([A-Za-z_$][\w$]*))\s*(?::|\()/gm)) (res[reg] ??= new Set()).add(x[1] ?? x[2]);
  return Object.fromEntries(Object.entries(res).map(([k, v]) => [k, [...v]]));
}
const rutas = (t) => [...new Set([...t.matchAll(/api\('(GET|POST|PATCH|PUT|DELETE)', `?'?([^'`,)]+)/g)].map(([, mt, r]) => `${mt} ${r.replace(/\$\{[^}]+\}/g, ':id').replace(/\?.*$/, '')}`))];
const desc = (t) => (t.match(/^\/\/ (.*)$/m)?.[1] ?? '').replace(/^(Compartido|Web|Móvil) · /, '');

const grupos = { 'src/web/': 'Web · portal de la clínica y de OCORO', 'src/movil/': 'Móvil · app del propietario', 'src/compartido/': 'Compartido · base común de web y móvil' };
let md = `# Catálogo de interfaces (generado)\n\n> Generado por \`node herramientas/documentar-interfaces.mjs\` desde \`frontend/manifiesto.json\`. Vuelva a generarlo cuando agregue o mueva archivos.\n\n`;
md += `Columnas: **Define** = claves que el archivo registra (vista/pantalla = qué se dibuja, carga = qué datos pide antes, cajón = panel lateral, acción/formulario/cambio = eventos \`data-a\`, \`data-f\`, \`data-cambio\`). **API** = rutas que llama.\n\n`;
for (const [pref, titulo] of Object.entries(grupos)) {
  md += `## ${titulo}\n\n| Archivo | Qué es | Define | API |\n| --- | --- | --- | --- |\n`;
  for (const f of m.app.archivos.filter((a) => a.startsWith(pref))) {
    const t = fs.readFileSync(path.join(FE, f), 'utf8');
    const k = clavesCompletas(t);
    const def = Object.entries(k).map(([reg, ks]) => `${NOMBRE[reg]}: ${ks.map((x) => '`' + x + '`').join(' ')}`).join('<br>');
    md += `| \`${f.replace('src/', '')}\` | ${desc(t)} | ${def} | ${rutas(t).map((r) => '`' + r + '`').join('<br>')} |\n`;
  }
  md += '\n';
}
md += `## Estilos (\`frontend/estilos/\`, en este orden)\n\n${m.estilos.map((e) => '- `' + e.replace('estilos/', '') + '`').join('\n')}\n\n`;
md += `## Simulador (\`frontend/simulador/\`, en este orden)\n\n${[m.simulador.encabezado, ...m.simulador.archivos].map((e) => '- `' + e.replace('simulador/', '') + '`').join('\n')}\n`;
fs.writeFileSync(path.join(RAIZ, 'docs', 'interfaces-catalogo.md'), md);
console.log('docs/interfaces-catalogo.md generado');
