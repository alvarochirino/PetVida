// Web · Estructura del portal (clínica y OCORO): menú lateral por rol, marco, cabecera de pantalla.
// ------------------------------------------------------------------ portal de la veterinaria y de OCORO
function navsPortal() {
  if (S.portal === 'ocoro') return [[null, [['clinicas', 'Clínicas', 'inicio'], ['soporte', 'Acceso de soporte', 'candado'], ...(tiene('ocoro_admin') ? [['auditoria', 'Auditoría', 'documento']] : [])]]];
  const sop = soporte();
  return [
    [null, [['inicio', 'Inicio', 'inicio']]],
    ['Atención', [...(sop ? [] : [['emergencias', 'Emergencias', 'sirena']]), ...(tiene(...AGENDA) || sop ? [['agenda', 'Agenda', 'agenda']] : []), ['pacientes', 'Pacientes', 'huella'],
      ...(sop ? [] : [['traspasos', 'Traspasos', 'cambio']]), ...(tiene(...CLINICO) || sop ? [['tratamientos', 'Tratamientos', 'pastilla']] : []),
      ...(sop ? [] : [['domicilio', 'A domicilio', 'maletin'], ['teleconsultas', 'Teleconsultas', 'video'], ['laboratorio', 'Laboratorio', 'matraz']])]],
    ...(sop ? [] : [['Servicios', [['planes', 'Planes y seguros', 'escudo'], ['seguros', 'Seguros externos', 'avion'], ['tienda', 'Tienda', 'carrito'], ['reservas', 'Hospedaje y paseos', 'casa']]]]),
    ...(sop ? [] : [['Gestión', [...(tiene(...CAJA) ? [['caja', 'Ventas y caja', 'caja']] : []), ['recordatorios', 'Recordatorios', 'campana'], ['consejos', 'Consejos', 'bombilla'],
      ...(tiene('admin_clinica') ? [['catalogo', 'Servicios y precios', 'ajustes'], ['admin', 'Usuarios y seguridad', 'usuarios']] : [])]]])
  ];
}

function vPortal() {
  const ocoro = S.portal === 'ocoro', cl = S.yo.clinica;
  const activa = S.vista === 'ficha' ? 'pacientes' : S.vista;
  const pend = S.d.panel?.pendientes ?? {};
  const cnt = { teleconsultas: pend.teleconsultas, laboratorio: pend.laboratorio, tienda: pend.pedidos, reservas: pend.reservas, emergencias: pend.emergencias, domicilio: pend.domicilio, traspasos: pend.traspasos, tratamientos: pend.tratamientos };
  const menu = navsPortal().map(([g, items]) => (g ? `<div class="grupo">${g}</div>` : '') + items.map(([k, t, i]) =>
    `<button class="nav ${activa === k ? 'on' : ''}" data-a="nav" data-k="${k}" ${activa === k ? 'aria-current="page"' : ''}>${ico(i)}<span>${t}</span>${cnt[k] ? `<span class="cnt ${k === 'emergencias' ? 'urg' : ''}">${cnt[k]}</span>` : ''}</button>`).join('')).join('');
  const totalPend = Object.values(pend).reduce((a, b) => a + (b || 0), 0);
  return `<div class="portal"><nav class="lateral" aria-label="Menú principal">
      <div class="marca sobre-oscuro">${LOGO(ocoro ? "Portal OCORO" : "Sistema veterinario", 36)}</div>
      ${menu}
      <div class="pie">${KAWAII.dormido()}<span>${ocoro ? 'OCORO Software S.R.L.' : `${esc(sinDemo(cl?.nombre ?? ''))}<br>${cl?.departamento ? esc(cl.departamento) + ' · ' : ''}Plan ${esc(cl?.plan ?? '')} · ${esc(CLINICA[cl?.estado]?.[0] ?? '')}`}</span></div></nav>
    <div class="area"><header class="superior">
        ${ocoro ? '<b>Portal OCORO</b>' : `<form class="buscador" data-f="buscar-global" role="search">${ico('buscar')}<input class="buscar" name="q" placeholder="Buscar paciente, propietario, microchip o teléfono" aria-label="Buscar paciente"></form>`}
        <span class="sp"></span>
        ${ocoro ? '' : `<button class="campana" data-a="nav" data-k="inicio" aria-label="${totalPend} pendientes">${ico('campana')}${totalPend ? `<span class="badge">${totalPend}</span>` : ''}</button>`}
        <span class="quien">${avatar(S.yo.nombre, 'chico')}<span class="txt"><b>${esc(S.yo.nombre)}</b>${esc(soporte() ? 'Soporte OCORO · sólo lectura' : ROL[S.yo.rol])}</span></span>
        <button class="btn chico fantasma" data-a="salir" title="Salir">${ico('salir')}<span class="txt">Salir</span></button></header>
      <main class="principal" id="principal">
        ${soporte() ? `<div class="banda-soporte"><span><b>Modo soporte de OCORO</b> en ${esc(cl?.nombre)} · sólo lectura, aprobado por la clínica y registrado en su auditoría.</span><button class="btn chico" data-a="salir-soporte">Salir del modo soporte</button></div>` : ''}
        ${cl && ['suspendida', 'solo_lectura'].includes(cl.estado) && !soporte() ? `<div class="aviso warn"><strong>Cuenta ${esc(CLINICA[cl.estado][0].toLowerCase())}.</strong>&nbsp;Puede consultar y exportar sus datos; no se pueden registrar cambios.</div>` : ''}
        ${S.cargando && !vistaLista() ? '<p class="cargando">Cargando…</p>' : (VISTAS[S.vista]?.() ?? '')}
      </main></div></div>`;
}

const LISTAS = { inicio: 'panel', agenda: 'agenda', pacientes: 'pacientes', caja: 'caja', recordatorios: 'recs', admin: 'admin', clinicas: 'clinicas', soporte: 'clinicas', auditoria: 'auditoria',
  teleconsultas: 'ordenes_teleconsulta', laboratorio: 'ordenes_analisis', planes: 'ordenes_plan', tienda: 'ordenes_producto', reservas: 'ordenes_reservas', catalogo: 'catalogo',
  emergencias: 'ordenes_urg', domicilio: 'ordenes_domicilio', tratamientos: 'tratamientos', traspasos: 'traspasos', seguros: 'seguros', consejos: 'consejos_lib',
  inicio_app: 'mascotas', mascotas: 'mascotas', compartir: 'mascotas', actividad: 'actividad', perfil: 'consentimientos' };

const vistaLista = () => {
  if (S.vista === 'ficha') return S.d.ficha?.mascota?.id === S.param;
  if (S.vista === 'historial') return S.d.historial?.mascota?.id === S.param;
  if (S.portal === 'app' && S.vista === 'inicio') return S.d.mascotas;
  return S.d[LISTAS[S.vista]] ?? (APP_LISTO[S.vista]?.() ?? null);
};

const APP_LISTO = {};

function cabecera(titulo, sub, acciones = '') {
  return `<header class="cabecera"><div><h1>${titulo}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${acciones ? `<div class="row">${acciones}</div>` : ''}</header>`;
}
