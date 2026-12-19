// Compartido · Registros de pantallas (CARGAS, VISTAS, APP, CAJONES), navegación y dibujo general (render).
// ------------------------------------------------------------------ navegación
const CARGAS = {};

 const VISTAS = {};

 const APP = {};

 const CAJONES = {};

let irSeq = 0;

   // sólo la última navegación termina la carga (evita dibujar una pantalla sin sus datos)
async function ir(portal, vista, param = null) {
  const n = ++irSeq;
  S.portal = portal; S.vista = vista; S.param = param; S.cargando = true;
  render(); window.scrollTo(0, 0); const t = $('.tel-cuerpo'); if (t) t.scrollTop = 0;
  try { await (CARGAS[vista]?.() ?? null); } catch (e) { if (e.status !== 401) aviso(e.message, true); }
  if (n !== irSeq) return;
  S.cargando = false; render();
}

const recargar = async () => { try { await (CARGAS[S.vista]?.() ?? null); } catch (e) { aviso(e.message, true); } render(); };

function render() {
  const app = $('#app');
  let html = barraDemo();
  try {
    if (!S.portal) html += vEntrada();
    else if (S.portal === 'clave') html += vClave();
    else if (S.portal === 'app') html += vApp();
    else html += vPortal();
  } catch (e) {
    console.error(e);
    html += `<div class="principal"><div class="aviso bad"><span class="grow">No se pudo mostrar esta pantalla. Vuelva al inicio e intente de nuevo.</span><button class="btn chico" data-a="${S.portal === 'app' ? 'app-ir' : 'nav'}" data-k="inicio">Ir al inicio</button></div></div>`;
  }
  app.innerHTML = html;
  $('#capa').innerHTML = S.cajon ? `<div class="velo" data-a="cerrar-cajon"><aside class="cajon" role="dialog" aria-modal="true" aria-label="${esc(S.cajon.titulo)}">${vCajon()}</aside></div>` : '';
  document.querySelectorAll('canvas[data-qr]').forEach((c) => dibujarQR(c, c.dataset.qr));
  const foco = $('#capa [autofocus]') || (S.enfocar && $(S.enfocar)); if (foco) foco.focus(); S.enfocar = null;
  tic();
}

function vCajon() {
  const c = S.cajon;
  const cab = `<div class="row-between"><h2>${esc(c.titulo)}</h2><button class="btn chico fantasma" data-a="cerrar-cajon" aria-label="Cerrar">✕</button></div>`;
  return cab + (CAJONES[c.k]?.(c) ?? '');
}

function barraDemo() {
  if (!S.salud?.demo || NATIVO) return '';
  const modo = S.modo === 'servidor'
    ? `<span class="modo"><span class="punto"></span>Conectado al servidor ${esc(S.salud.version)} · base de datos real con aislamiento por clínica</span>`
    : `<span class="modo"><span class="punto"></span>Simulación en el navegador · mismas reglas que la API · se reinicia al recargar</span>`;
  return `<div class="demo-bar"><strong>Demostración con datos ficticios</strong>${modo}<span class="sp"></span>
    <button data-a="guia">Guía de la demostración</button>
    <button data-a="bandeja">Mensajes enviados${S.mensajes ? ` (${S.mensajes})` : ''}</button>
    ${S.token ? '<button data-a="salir">Cambiar de usuario</button>' : ''}</div>`;
}
