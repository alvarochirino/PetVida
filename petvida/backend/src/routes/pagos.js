// Aviso del banco o agregador de pagos QR. Un pago sólo se confirma aquí, con firma HMAC válida;
// una captura de pantalla del cliente nunca confirma un pago.
import { sinContexto } from '../db.js';
import { falla } from '../app.js';
import { firmaValida } from '../seguridad.js';
import { dentroDeLimite } from '../servicios.js';

export default async function rutasPagos(app) {
  app.post('/api/pagos/aviso', {
    schema: { body: { type: 'object', required: ['pago_id', 'referencia', 'monto_centavos'], properties: {
      pago_id: { type: 'string', format: 'uuid' }, referencia: { type: 'string', minLength: 3, maxLength: 80 },
      monto_centavos: { type: 'integer', minimum: 1 } } } }
  }, async (req) => {
    if (!(await dentroDeLimite(`aviso:ip:${req.ip}`, 300, 60))) falla(429, 'demasiados_avisos', 'Demasiados avisos');
    if (!firmaValida(req.cuerpoCrudo ?? '', req.headers['x-firma'])) falla(401, 'firma_invalida', 'Firma del aviso inválida');
    const { rows } = await sinContexto('SELECT * FROM kv.webhook_confirmar_pago($1, $2, $3)',
      [req.body.pago_id, req.body.referencia, req.body.monto_centavos]);
    const r = rows[0].resultado;
    // 'repetido' es idempotente: el proveedor puede reenviar el mismo aviso.
    if (r === 'confirmado' || r === 'repetido') return { ok: true, resultado: r };
    falla(409, r, `El aviso no se aplicó: ${r}`);
  });
}
