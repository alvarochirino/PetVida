// Móvil · Cuidado integral: datos, síntomas, primeros auxilios, dosis de hoy y consejos.
// ------------------------------------------------------------------ cuidado integral en la app del propietario
const cargarConsejos = async () => { S.d.consejosApp = await api('GET', '/api/app/consejos'); };

const cargarTratamientos = async () => { S.d.tratApp = (await api('GET', '/api/app/tratamientos')).tratamientos; };

const cargarDirectorio = async () => { S.d.directorio ??= (await api('GET', '/api/app/directorio')).clinicas; };

const cargarPolizas = async () => { S.d.polizasApp = await api('GET', '/api/app/polizas'); };

const SINTOMAS = ['No respira bien', 'Sangrado', 'Convulsiones', 'Atropello o caída', 'Posible intoxicación', 'Golpe de calor', 'Vómitos o diarrea', 'No se levanta', 'Parto complicado', 'Otro'];

const PRIMEROS_AUXILIOS = {
  'No respira bien': 'Manténgalo tranquilo, con el cuello estirado y sin collar ajustado. Evite que se agite o corra.',
  Sangrado: 'Presione la herida con una gasa o un paño limpio. Si se empapa, ponga otro encima sin retirar el primero.',
  Convulsiones: 'No le ponga nada en la boca. Aleje objetos con los que pueda golpearse, baje la luz y anote cuánto dura.',
  'Atropello o caída': 'Muévalo lo menos posible, sobre una superficie firme. Si está asustado puede morder: cúbrale la cabeza con una toalla.',
  'Posible intoxicación': 'No le dé leche, aceite ni sal, y no le provoque el vómito sin indicación veterinaria. Lleve el envase o una foto de lo que comió.',
  'Golpe de calor': 'Llévelo a la sombra y mójelo con agua fresca (no helada), sobre todo cuello, axilas e ingles. Ofrézcale agua si está consciente.'
};

const PASOS_URG = {
  emergencia: [['alerta', 'Alerta enviada', 'sirena'], ['recibida', 'La clínica le espera', 'casa'], ['en_atencion', 'En atención', 'cruz'], ['finalizada', 'Atendido', 'corazon']],
  ambulancia: [['solicitada', 'Pedido enviado', 'sirena'], ['asignada', 'Unidad asignada', 'ambulancia'], ['en_camino', 'En camino', 'pin'], ['en_sitio', 'Llegó a su dirección', 'casa'], ['trasladando', 'Rumbo a la clínica', 'ambulancia'], ['finalizada', 'Atendido', 'corazon']]
};

const polizaVigente = (mid) => (S.d.polizasApp?.polizas ?? []).find((p) => p.mascota_id === mid && p.activa && p.vigente_desde <= hoy() && p.vigente_hasta >= hoy());

const clinicaDir = (id) => (S.d.directorio ?? []).find((c) => c.id === id);

const opcionClinica = (c, sel, extra = '') => `<button type="button" class="clinica-op ${sel ? 'on' : ''}" ${extra}><span class="servicio-ico ${c.emergencias_24h ? 'si-urg' : 'si-agenda'}">${ico(c.emergencias_24h ? 'sirena' : 'casa')}</span>
  <span class="grow"><b>${esc(sinDemo(c.nombre))}</b><span class="small muted">${esc([c.ciudad, c.departamento].filter(Boolean).join(' · ') || 'Sin ubicación registrada')}${c.telefono ? ` · <span class="num">${esc(c.telefono)}</span>` : ''}</span></span>
  ${c.emergencias_24h ? chipLibre('24 h', 'bad') : ''}</button>`;

function bloqueDosisHoy() {
  const fin = Date.parse(enLaPaz(sumarDias(hoy(), 1), '00:00'));
  const d = (S.d.tratApp ?? []).filter((t) => t.estado === 'activo').flatMap((t) => t.dosis.filter((x) => x.lugar === 'casa' && x.estado === 'programada' && Date.parse(x.programada_para) < fin && Date.parse(x.programada_para) > Date.now() - 24 * 3600e3).map((x) => ({ ...x, mascota: t.mascota, especie: t.especie })));
  if (!d.length) return '';
  const x = d.sort((a, b) => a.programada_para.localeCompare(b.programada_para))[0];
  return `<button class="tarjeta click" data-a="app-ir" data-k="tratamiento_app"><div class="row">${carita(x.especie, x.mascota, 'chico')}<div class="grow"><b>Dosis de hoy · ${esc(x.mascota)}</b><br>
    <span class="small muted">${hora(x.programada_para)} · ${esc(x.medicamento)} ${esc(x.dosis)}${d.length > 1 ? ` · y ${d.length - 1} más` : ''}</span></div><span class="servicio-ico si-trat">${ico('pastilla')}</span></div></button>`;
}

function bloqueConsejos() {
  const r = S.d.consejosApp; if (!r) return '';
  const l = [...r.recibidos.filter((x) => !x.leido_en).map((x) => ({ ...x, nuevo: true })), ...r.sugeridos.slice(0, 3)].slice(0, 4);
  if (!l.length) return '';
  return `<div class="row-between"><h3>Consejos para ti</h3><button class="ver-todos" data-a="app-ir" data-k="consejos_app">Ver todos</button></div>
    <div class="carrusel">${l.map((k) => `<button class="consejo cat-${k.categoria} ${k.nuevo ? 'nuevo' : ''}" data-a="app-ir" data-k="consejos_app" style="text-align:left;font:inherit;color:inherit;cursor:pointer">
      <span class="cat">${ico(CATEGORIA[k.categoria][1])}${CATEGORIA[k.categoria][0]} · ${esc(k.mascota)}</span><h3>${esc(k.titulo)}</h3><p class="small">${esc(k.texto.slice(0, 110))}${k.texto.length > 110 ? '…' : ''}</p></button>`).join('')}</div>`;
}
