import { sinContexto } from './db.js';
import { notificar } from './servicios.js';

/** Toma los recordatorios vencidos y los envía. Devuelve cuántos se enviaron y cuántos fallaron. */
export async function procesarRecordatorios(limite = 50) {
  const { rows } = await sinContexto('SELECT * FROM kv.recordatorios_tomar($1)', [limite]);
  let enviados = 0, fallidos = 0;
  for (const r of rows) {
    let ok = true;
    try {
      await notificar({ telefono: r.telefono, mensaje: r.mensaje, tipo: 'recordatorio' });
    } catch (e) {
      ok = false;
      console.error(JSON.stringify({ evento: 'recordatorio_fallido', id: r.id, error: e.message }));
    }
    await sinContexto('SELECT kv.recordatorio_resultado($1, $2)', [r.id, ok]);
    ok ? enviados++ : fallidos++;
  }
  return { tomados: rows.length, enviados, fallidos };
}
