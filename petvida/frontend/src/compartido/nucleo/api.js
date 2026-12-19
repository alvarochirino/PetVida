// Compartido · Cliente de la API: usa el servidor real (/api) o el simulador KVSim; avisos y manejo de errores.
// ------------------------------------------------------------------ API
class ErrorApi extends Error { constructor(status, codigo, m) { super(m); this.status = status; this.codigo = codigo; } }

async function api(metodo, ruta, cuerpo) {
  const h = {};
  if (cuerpo !== undefined) h['content-type'] = 'application/json';
  if (S.token) h.authorization = 'Bearer ' + S.token;
  if (S.soporteClinica) h['x-soporte-clinica'] = S.soporteClinica.id;
  let r;
  if (S.modo === 'simulacion') r = await KVSim.solicitar(metodo, ruta, cuerpo, h);
  else {
    const res = await fetch(ruta, { method: metodo, headers: h, body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined });
    let data = null; try { data = await res.json(); } catch { /* sin cuerpo */ }
    r = { status: res.status, data };
  }
  if (r.status === 401 && S.token && !/\/(ingresar|clave)$/.test(ruta)) { finSesion('Su sesión venció; vuelva a ingresar'); throw new ErrorApi(401, 'no_autenticado', 'Sesión vencida'); }
  if (r.status === 429 && !r.data?.mensaje) r.data = { error: 'demasiados_intentos', mensaje: 'Demasiados ingresos seguidos desde esta red. Espere un minuto y vuelva a intentar.' };
  if (r.status >= 400) throw new ErrorApi(r.status, r.data?.error, r.data?.mensaje || `Error ${r.status}`);
  return r.data;
}

const intento = async (fn) => { try { return await fn(); } catch (e) { if ([401, 403, 404].includes(e.status)) return null; throw e; } };

async function hacer(fn, ok) {
  try { const r = await fn(); if (ok) aviso(typeof ok === 'function' ? ok(r) : ok); return r ?? true; }
  catch (e) { aviso(e.message, true); return null; }
}

function aviso(texto, error = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (error ? ' error' : ''); t.setAttribute('role', error ? 'alert' : 'status'); t.textContent = texto;
  $('#toasts').append(t); setTimeout(() => t.remove(), error ? 6500 : 4000);
}
