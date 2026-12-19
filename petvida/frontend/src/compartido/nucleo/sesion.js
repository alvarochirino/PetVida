// Compartido · Arranque, detección de servidor o simulación, inicio y fin de sesión.
// ------------------------------------------------------------------ arranque y sesión
async function iniciar() {
  S.modo = 'simulacion';
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
    const res = await fetch('/api/salud', { cache: 'no-store', signal: ctl.signal }); clearTimeout(t);
    const j = await res.json();
    if (j && j.version && j.componentes) { S.modo = 'servidor'; S.salud = j; }
  } catch { /* sin servidor: simulación */ }
  if (S.modo === 'simulacion') S.salud = (await KVSim.solicitar('GET', '/api/salud')).data;
  setInterval(tic, 1000);
  const g = S.modo === 'servidor' ? recuperar() : null;
  if (g?.token) { S.token = g.token; S.soporteClinica = g.soporte; try { await entrarConSesion(); return; } catch { S.token = null; S.soporteClinica = null; } }
  S.portal = null; render();
}

async function entrarConSesion() {
  S.yo = await api('GET', '/api/auth/yo');
  S.d = {}; S.cajon = null;
  if (S.soporteClinica && S.yo.modo !== 'soporte') { S.soporteClinica = null; S.yo = await api('GET', '/api/auth/yo'); }
  guardar();
  if (S.yo.debeCambiarClave) return ir('clave', 'clave');
  if (S.yo.rol === 'propietario') return ir('app', 'inicio');
  if (S.yo.rol.startsWith('ocoro_') && !soporte()) return ir('ocoro', 'clinicas');
  return ir('clinica', 'inicio');
}

function finSesion(msg) {
  S.token = null; S.yo = null; S.soporteClinica = null; S.portal = null; S.d = {}; S.cajon = null; guardar();
  S.entrada.paso = 'telefono'; S.entrada.error = '';
  render(); if (msg) aviso(msg);
}

async function salir() { if (S.token) await intento(() => api('POST', '/api/auth/salir')); finSesion(); }

// Botón «Atrás» de Android dentro del APK: cierra el panel abierto o vuelve a la pantalla anterior.
window.petvidaAtras = () => {
  if (S.cajon) { S.cajon = null; render(); return true; }
  const volver = document.querySelector('.tel-cab [aria-label="Volver"]');
  if (volver) { volver.click(); return true; }
  if (S.portal === 'app' && S.vista !== 'inicio') { irApp('inicio'); return true; }
  if (!S.portal && S.entrada.paso !== 'telefono') { S.entrada.paso = 'telefono'; S.entrada.error = ''; render(); return true; }
  return false;
};
