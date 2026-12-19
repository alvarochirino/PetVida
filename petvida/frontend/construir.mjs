#!/usr/bin/env node
// Arma la interfaz de PetVida en una sola página, uniendo los archivos en el orden de manifiesto.json:
//   dist/petvida-web.html               fragmento (vista previa / publicación como página)
//   ../deploy/comun/sitio/index.html     documento completo que sirve Nginx en /
// Uso: node construir.mjs            arma una vez
//      node construir.mjs --vigilar  vuelve a armar cada vez que cambia un archivo de frontend/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (f) => fs.readFileSync(path.join(AQUI, f), 'utf8');
const unir = (texto, marca, valor) => texto.split(marca).join(valor.split('</script').join('<\\/script'));

export function construir() {
  const m = JSON.parse(leer('manifiesto.json'));
  const estilos = m.estilos.map(leer).join('');
  const simulador = leer(m.simulador.encabezado) + m.simulador.apertura + m.simulador.archivos.map(leer).join('') + m.simulador.cierre;
  const app = m.app.apertura + m.app.archivos.map(leer).join('\n') + '\n' + m.app.cierre;
  let t = leer('plantilla.html');
  t = unir(t, '/*ESTILOS*/', estilos);
  t = unir(t, '/*SIMULADOR*/', simulador);
  t = unir(t, '/*APP*/', app);
  fs.mkdirSync(path.join(AQUI, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(AQUI, 'dist', 'petvida-web.html'), t);
  const completo = '<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    + t.replace('<div id="app"', '</head>\n<body>\n<div id="app"') + '</body>\n</html>\n';
  const sitio = path.join(AQUI, '..', 'deploy', 'comun', 'sitio');
  fs.mkdirSync(sitio, { recursive: true });
  fs.writeFileSync(path.join(sitio, 'index.html'), completo);
  return t.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const armar = () => {
    try { console.log(`web: ${construir()} bytes → frontend/dist/petvida-web.html y deploy/comun/sitio/index.html`); }
    catch (e) { console.error('No se pudo armar la interfaz:', e.message); if (!process.argv.includes('--vigilar')) process.exit(1); }
  };
  armar();
  if (process.argv.includes('--vigilar')) {
    let t;
    console.log('Vigilando frontend/ (Ctrl+C para salir)…');
    fs.watch(AQUI, { recursive: true }, (_, archivo) => {
      if (!archivo || archivo.startsWith('dist')) return;
      clearTimeout(t); t = setTimeout(armar, 150);
    });
  }
}
