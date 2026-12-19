// Compartido · Modo demostración: lectura de los SMS/WhatsApp simulados, notificaciones en pantalla y copiar.
// ------------------------------------------------------------------ mensajes de prueba (SMS/WhatsApp)
async function leerMensajes() {
  if (!S.salud?.demo) return [];
  try { const r = await api('GET', '/api/demo/mensajes'); S.mensajes = r.mensajes.length; return r.mensajes; } catch { return []; }
}

function notificar(de, texto) { S.notif = { de, texto }; render(); clearTimeout(notificar.t); notificar.t = setTimeout(() => { S.notif = null; if (S.portal === 'app') render(); }, 8000); }

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); aviso('Copiado'); } catch { aviso('Seleccione el texto y cópielo manualmente'); }
}
