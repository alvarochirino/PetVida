import { pool } from '../db.js';
import { config } from '../config.js';
import { obtenerRedis, almacenamientoOk } from '../servicios.js';

export default async function rutasSalud(app) {
  // Usado por Nginx, Docker y el monitoreo. No expone datos de clínicas.
  app.get('/api/salud', async (req, reply) => {
    const r = { estado: 'ok', version: config.version, demo: config.demo, componentes: {} };
    const probar = async (nombre, fn) => {
      try { r.componentes[nombre] = { ok: true, ...(await fn()) }; }
      catch (e) { r.componentes[nombre] = { ok: false, error: e.message.slice(0, 120) }; r.estado = 'degradado'; }
    };
    await probar('base_datos', async () => {
      const q = await pool.query(`SELECT max(nombre) AS ultima FROM public.kuravet_migraciones`);
      return { migracion: q.rows[0].ultima };
    });
    await probar('redis', async () => {
      const red = obtenerRedis();
      if (!red) return { configurado: false };
      await red.ping();
      return { configurado: true };
    });
    await probar('almacenamiento', async () => ({ tipo: config.almacenamiento, disponible: await almacenamientoOk() }));
    await probar('notificador', async () => ({ tipo: config.notificador, aviso: config.notificador === 'log' ? 'mensajes sólo en el registro' : undefined }));
    return reply.code(r.estado === 'ok' ? 200 : 503).send(r);
  });
}
