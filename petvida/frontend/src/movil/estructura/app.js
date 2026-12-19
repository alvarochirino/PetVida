// Móvil · Estructura de la app del propietario: datos comunes, marco de teléfono, navegación inferior y total del carrito.
// ------------------------------------------------------------------ app del propietario (teléfono)
const cargarCatalogo = async () => { S.d.catalogoApp ??= (await api('GET', '/api/app/catalogo')).catalogo; };

const cargarMascotas = async () => { S.d.mascotas = (await api('GET', '/api/app/mascotas')).mascotas; };

const cargarOrdenes = async () => { S.d.misOrdenes = (await api('GET', '/api/app/ordenes')).ordenes; };

const mascotaApp = (id) => S.d.mascotas?.find((m) => m.id === id);

const clinicasDe = (m) => (m?.clinicas ?? []).map((c) => c.id);

const catalogoPara = (tipo, mascota) => (S.d.catalogoApp ?? []).filter((c) => c.tipo === tipo && (!mascota || clinicasDe(mascota).includes(c.clinica_id)));

const mascotaSel = () => mascotaApp(S.d.mascotaSel) ?? S.d.mascotas?.[0];

const selectorMascota = (filtro = () => true) => {
  const l = (S.d.mascotas ?? []).filter(filtro);
  return `<div class="mis-mascotas" role="radiogroup" aria-label="Mascota">${l.map((m) => `<button role="radio" aria-checked="${mascotaSel()?.id === m.id}" data-a="mascota-sel" data-id="${m.id}" style="${mascotaSel()?.id === m.id ? '' : 'opacity:.55'}">${carita(m.especie, m.nombre)}${esc(m.nombre)}</button>`).join('')}</div>`;
};

function vApp() {
  const v = S.vista;
  const nav = [['inicio', 'Inicio', 'inicio'], ['mascotas', 'Mis mascotas', 'huella'], ['actividad', 'Actividad', 'campana'], ['perfil', 'Perfil', 'persona']];
  const titulos = { urgencia: 'Emergencia', domicilio_app: 'Veterinaria a domicilio', tratamiento_app: 'Tratamientos', consejos_app: 'Consejos para mi mascota',
    traslado_app: 'Cambiar de veterinaria', polizas_app: 'Seguro externo y de viaje', inicio: '', mascotas: 'Mis mascotas', historial: 'Historial de salud', pedir: 'Pedir cita', teleconsulta: 'Teleconsulta', tienda_app: 'Tienda para tu mascota', carrito: 'Carrito',
    seguro: 'Planes y seguro', laboratorio_app: 'Laboratorio', servicios_app: 'Hospedaje, paseos y transporte', pago: 'Pago seguro', compartir: 'Compartir historial', actividad: 'Actividad', perfil: 'Mi perfil' };
  const raiz = { historial: 'mascotas', pedir: 'historial', carrito: 'tienda_app', pago: S.d.checkout?.volver ?? 'inicio', traslado_app: 'mascotas', polizas_app: 'seguro' };
  const atras = !['inicio', 'mascotas', 'actividad', 'perfil'].includes(v);
  const cuerpo = (S.cargando && !vistaLista()) || (APP_LISTO[v] && !APP_LISTO[v]()) ? '<p class="cargando">Cargando…</p>' : (APP[v]?.() ?? '');
  const ahora = new Intl.DateTimeFormat('es-BO', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  const pendientes = (S.d.misOrdenes ?? []).filter((o) => ['confirmada', 'en_curso', 'por_confirmar', 'pagado', 'preparando', 'en_camino', 'listo_retiro', 'solicitado', 'muestra_tomada', 'en_proceso', ...URGENCIA_ABIERTA].includes(o.estado)).length;
  const carrito = Object.values(S.d.carrito?.items ?? {}).reduce((a, b) => a + b, 0);
  return `<div class="app-escena"><div class="telefono">
      ${S.notif ? `<div class="notif" role="status"><span class="de">${esc(S.notif.de)}</span><span>${esc(S.notif.texto)}</span></div>` : ''}
      <div class="tel-estado"><span class="num">${ahora}</span><span>PetVida</span></div>
      ${v === 'inicio' ? '' : `<div class="tel-cab">${atras ? `<button class="btn chico fantasma" data-a="app-ir" data-k="${raiz[v] ?? 'inicio'}" data-id="${esc(raiz[v] === 'historial' ? S.param : '')}" aria-label="Volver">${ico('atras')}</button>` : ''}<h2>${esc(titulos[v] ?? '')}</h2>
        ${['tienda_app', 'carrito'].includes(v) ? `<button class="btn chico ${carrito ? 'primario' : ''}" data-a="app-ir" data-k="carrito" aria-label="Carrito">${ico('carrito')}${carrito || ''}</button>` : ''}</div>`}
      <div class="tel-cuerpo">${cuerpo}</div>
      <nav class="tel-nav" aria-label="Secciones">${nav.map(([k, t, i]) => `<button class="${v === k || (k === 'mascotas' && ['historial', 'pedir', 'compartir', 'traslado_app'].includes(v)) ? 'on' : ''}" data-a="app-ir" data-k="${k}">${ico(i)}${t}${k === 'actividad' && pendientes ? `<span class="badge">${pendientes}</span>` : ''}</button>`).join('')}</nav>
    </div>
    <aside class="app-lado"><div class="ilu-lado">${KAWAII.duo()}</div><span class="eyebrow">App para dueños de mascotas</span><h2>${esc(S.yo.nombre)}</h2>
      <p class="muted">Pide ayuda en una emergencia, agenda citas, teleconsultas y visitas a domicilio, sigue tratamientos, compra en la tienda, contrata planes y registra su seguro de viaje. Todo queda en la ficha de su veterinaria.</p>
      <div class="aviso"><span>Los diagnósticos internos y los borradores no se muestran aquí. Los resultados de laboratorio aparecen cuando el veterinario los valida.</span></div>
      <div class="aviso"><span>PetVida nunca pide ni guarda datos de tarjeta: el pago se hace en la página segura de la pasarela, y sólo su aviso firmado confirma la compra.</span></div>
      ${S.salud?.demo ? `<div class="aviso demo"><span>En la demostración la app se muestra en un marco de teléfono. En producción es una app para iOS y Android sobre la misma API.</span></div>` : ''}</aside></div>`;
}

function totalCarrito() {
  const c = S.d.carrito; if (!c) return 0;
  return Object.entries(c.items).reduce((a, [id, n]) => a + (S.d.catalogoApp.find((x) => x.id === id)?.precio_centavos ?? 0) * n, 0);
}
