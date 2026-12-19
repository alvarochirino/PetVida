// Compartido · Escuchas del documento (clic, envío, cambio, búsqueda y Escape) que despachan a A, F y C.
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const fn = A[el.dataset.a]; if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  Promise.resolve().then(() => fn(el.dataset, el, e)).catch(fallo);
});

document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-f]'); if (!f) return;
  e.preventDefault();
  const boton = e.submitter?.value;
  const b = f.querySelector('button:not([type="button"])'); if (b) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 1200); }
  Promise.resolve().then(() => F[f.dataset.f]?.(Object.fromEntries(new FormData(f)), f, boton)).catch(fallo);
});

document.addEventListener('change', (e) => { const el = e.target.closest('[data-cambio]'); if (el) Promise.resolve().then(() => C[el.dataset.cambio]?.(el)).catch(fallo); });

function fallo(e) { if (e?.status !== 401) aviso(e?.message || 'Ocurrió un error inesperado', true); console.error(e); }

let tBuscar;

document.addEventListener('input', (e) => {
  const ent = { 'ent-email': 'email', 'ent-clave': 'clave', 'ent-tel': 'tel', 'ent-otp': 'otp' }[e.target.id];
  if (ent) { S.entrada[ent] = e.target.value; return; }
  if (e.target.id === 'tele-nota') { S.d.tele.nota = e.target.value; return; }
  if (e.target.id === 'reserva-nota') { S.d.reserva.nota = e.target.value; return; }
  if (e.target.id === 'carrito-dir') { S.d.carrito.direccion = e.target.value; return; }
  if (e.target.matches('[data-buscar-tienda]')) {
    S.d.buscarTienda = e.target.value; clearTimeout(tBuscar);
    tBuscar = setTimeout(() => { S.enfocar = '#buscar-tienda'; render(); const i = $('#buscar-tienda'); if (i) i.setSelectionRange(i.value.length, i.value.length); }, 200);
    return;
  }
  if (!e.target.matches('[data-buscar]')) return;
  S.d.buscar = e.target.value; clearTimeout(tBuscar);
  tBuscar = setTimeout(async () => { try { await CARGAS.pacientes(); } catch (x) { aviso(x.message, true); } S.enfocar = '#buscar'; render(); const i = $('#buscar'); if (i) i.setSelectionRange(i.value.length, i.value.length); }, 250);
});

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.cajon) { S.cajon = null; render(); } });
