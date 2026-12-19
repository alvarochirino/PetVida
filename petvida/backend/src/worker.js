// Proceso de tareas programadas: envío de recordatorios y vencimiento de cobros QR.
// Con Redis usa BullMQ (una sola ejecución por minuto aunque haya varios procesos);
// sin Redis, un temporizador simple (instalaciones de un solo servidor).
import { Queue, Worker } from 'bullmq';
import { config } from './config.js';
import { pool } from './db.js';
import { procesarRecordatorios } from './recordatorios.js';

const COLA = 'kuravet-tareas';

async function vencerCobros() {
  // Los cobros QR sin aviso del banco vencen a los 15 minutos (función de confianza, sin contexto de clínica).
  const { rows } = await pool.query('SELECT kv.pagos_vencer() AS n');
  return rows[0].n;
}

async function ciclo() {
  const r = await procesarRecordatorios();
  const vencidos = await vencerCobros();
  if (r.tomados || vencidos) console.log(JSON.stringify({ evento: 'ciclo', ...r, cobros_vencidos: vencidos }));
}

if (config.redisUrl) {
  const conexion = { url: config.redisUrl };
  const cola = new Queue(COLA, { connection: conexion });
  await cola.upsertJobScheduler('cada-minuto', { every: 60_000 }, { name: 'ciclo', opts: { removeOnComplete: 100, removeOnFail: 500 } });
  const w = new Worker(COLA, async () => ciclo(), { connection: conexion, concurrency: 1 });
  w.on('failed', (job, err) => console.error(JSON.stringify({ evento: 'tarea_fallida', error: err.message })));
  console.log(JSON.stringify({ evento: 'worker_iniciado', modo: 'bullmq' }));
  const cerrar = async () => { await w.close(); await cola.close(); await pool.end(); process.exit(0); };
  process.on('SIGTERM', cerrar); process.on('SIGINT', cerrar);
} else {
  console.log(JSON.stringify({ evento: 'worker_iniciado', modo: 'temporizador' }));
  const t = setInterval(() => ciclo().catch((e) => console.error(e)), 60_000);
  ciclo().catch((e) => console.error(e));
  const cerrar = async () => { clearInterval(t); await pool.end(); process.exit(0); };
  process.on('SIGTERM', cerrar); process.on('SIGINT', cerrar);
}
