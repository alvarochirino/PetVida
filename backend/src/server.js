import { construirApp } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { prepararAlmacenamiento } from './servicios.js';

await prepararAlmacenamiento();
const app = await construirApp();
await app.listen({ port: config.puerto, host: config.host });
console.log(JSON.stringify({ evento: 'api_iniciada', puerto: config.puerto, version: config.version }));

const cerrar = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);
