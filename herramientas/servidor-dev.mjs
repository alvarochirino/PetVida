#!/usr/bin/env node
// Servidor de DESARROLLO: sirve la interfaz armada en http://localhost:8080 y reenvía /api a la API local,
// igual que Nginx en producción (misma dirección para la página y la API).
//   · Si la API está en marcha (npm run api), la interfaz trabaja con la base de datos real.
//   · Si no responde, la interfaz pasa sola al simulador del navegador con los datos ficticios del prototipo.
// Variables: PUERTO_WEB (8080), API_URL (http://127.0.0.1:3000).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGINA = path.join(RAIZ, 'deploy', 'comun', 'sitio', 'index.html');
const PUERTO = Number(process.env.PUERTO_WEB ?? 8080);
const API = new URL(process.env.API_URL ?? 'http://127.0.0.1:3000');

const servidor = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) {
    const destino = http.request({ hostname: API.hostname, port: API.port, path: req.url, method: req.method,
      headers: { ...req.headers, host: `${API.hostname}:${API.port}`, 'x-forwarded-for': req.socket.remoteAddress } }, (r) => {
      res.writeHead(r.statusCode, r.headers); r.pipe(res);
    });
    destino.on('error', () => { res.writeHead(502, { 'content-type': 'application/json' }); res.end('{"error":"api_no_disponible"}'); });
    req.pipe(destino);
    return;
  }
  if (req.url === '/' || req.url.startsWith('/?') || req.url.startsWith('/index.html')) {
    if (!fs.existsSync(PAGINA)) { res.writeHead(500); res.end('Falta la interfaz armada: ejecute «npm run web:construir»'); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    fs.createReadStream(PAGINA).pipe(res);
    return;
  }
  res.writeHead(404); res.end('No encontrado');
});
servidor.listen(PUERTO, '127.0.0.1', () => {
  console.log(`PetVida en http://localhost:${PUERTO}  (API: ${API.origin}; si no responde se usa el simulador)`);
});
