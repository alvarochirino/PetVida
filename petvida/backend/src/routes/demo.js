// Herramientas del MODO DEMOSTRACIÓN (KV_DEMO=1). Se registran sólo con esa variable.
// - Bandeja: muestra los SMS/WhatsApp que el notificador en modo 'log' habría enviado (códigos y recordatorios).
// - Aviso del banco: firma con el secreto del webhook y confirma un cobro QR pendiente, como lo haría el banco.
// No eluden ninguna regla: el aviso pasa por la misma función que el webhook real y sólo el personal de caja
// de la clínica dueña del cobro, o el propietario que pagó desde la app, puede pedirlo (RLS).
import { conContexto, sinContexto } from '../db.js';
import { falla } from '../app.js';
import { config } from '../config.js';
import { enviados } from '../servicios.js';

export default async function rutasDemo(app) {
  app.log.warn('MODO DEMOSTRACIÓN activo: no use KV_DEMO=1 con clínicas reales');

  // Pública a propósito: hace las veces de los teléfonos de los propietarios de prueba.
  app.get('/api/demo/mensajes', async () => ({
    notificador: config.notificador,
    mensajes: enviados.slice(-30).reverse()
  }));

  app.post('/api/demo/aviso-banco', {
    preHandler: app.requiere('admin_clinica', 'recepcion', 'finanzas', 'propietario'),
    schema: { body: { type: 'object', required: ['pago_id'], properties: { pago_id: { type: 'string', format: 'uuid' } } } }
  }, async (req) => {
    const pago = await conContexto(req.ctx, async (c) =>
      (await c.query('SELECT id, monto_centavos FROM kv.pagos WHERE id = $1', [req.body.pago_id])).rows[0]);
    if (!pago) falla(404, 'no_encontrado', 'Pago no encontrado');
    const referencia = 'BNB-DEMO-' + Date.now().toString(36).toUpperCase();
    const { rows } = await sinContexto('SELECT * FROM kv.webhook_confirmar_pago($1, $2, $3)', [pago.id, referencia, pago.monto_centavos]);
    const r = rows[0].resultado;
    if (r !== 'confirmado' && r !== 'repetido') falla(409, r, `El banco no pudo confirmar: ${r}`);
    return { ok: true, resultado: r, referencia };
  });

}
