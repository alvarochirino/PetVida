// Web · Servicios PetVida: pasos permitidos por tipo de orden, botones y filtros.
// ------------------------------------------------------------------ servicios en el portal de la clínica
// Pasos que la clínica puede dar sobre cada orden (la base valida el mismo flujo).
const PASOS = {
  teleconsulta: { confirmada: [['en_curso', 'Iniciar videollamada', 'primario']], en_curso: [['finalizada', 'Finalizar', 'primario']] },
  analisis: { solicitado: [['muestra_tomada', 'Muestra tomada', 'primario']], muestra_tomada: [['en_proceso', 'Pasar a proceso', 'primario']] },
  producto: { pagado: [['preparando', 'Preparar', 'primario']], preparando: [['en_camino', 'Enviar', 'primario', 'delivery'], ['listo_retiro', 'Listo para retirar', 'primario', 'retiro']],
    en_camino: [['entregado', 'Entregado', 'primario']], listo_retiro: [['entregado', 'Entregado', 'primario']] },
  reserva: { por_confirmar: [['confirmada', 'Confirmar', 'primario'], ['cancelada', 'Rechazar', '']], confirmada: [['en_curso', 'Iniciar', 'primario']], en_curso: [['finalizada', 'Finalizar', 'primario']] }
};

const pasosDe = (o) => (PASOS[['hospedaje', 'paseo', 'transporte'].includes(o.tipo) ? 'reserva' : o.tipo]?.[o.estado] ?? []).filter((p) => !p[3] || p[3] === o.entrega);

function botonesOrden(o) {
  if (soporte()) return '';
  const b = pasosDe(o).map(([e, t, c]) => `<button class="btn chico ${c}" data-a="orden-estado" data-id="${o.id}" data-k="${e}">${t}</button>`).join('');
  const sala = o.tipo === 'teleconsulta' && o.datos?.sala && ['confirmada', 'en_curso'].includes(o.estado) ? `<a class="btn chico" href="${esc(o.datos.sala)}" target="_blank" rel="noopener">${ico('video')}Abrir sala</a>` : '';
  const lab = o.tipo === 'analisis' && o.estado === 'en_proceso' && tiene(...CLINICO) ? `<button class="btn chico primario" data-a="cajon" data-k="resultados" data-id="${o.id}">Cargar resultados</button>` : '';
  const inf = o.tipo === 'analisis' && o.estado === 'resultado_listo' && Array.isArray(o.resultados) ? `<button class="btn chico" data-a="ver-informe" data-id="${o.id}">Ver informe</button>` : '';
  const pers = ['hospedaje', 'paseo', 'transporte'].includes(o.tipo) && ['por_confirmar', 'confirmada', 'en_curso'].includes(o.estado) ? `<button class="btn chico fantasma" data-a="cajon" data-k="personal" data-id="${o.id}">Personal y reporte</button>` : '';
  const ficha = o.mascota_id ? `<button class="btn chico fantasma" data-a="ficha" data-id="${o.mascota_id}">Ficha</button>` : '';
  return `<div class="row">${b}${sala}${lab}${inf}${pers}${ficha}</div>`;
}

const cuandoOrden = (o) => (o.tipo === 'hospedaje' ? `${fechaHora(o.inicio)} → ${fechaHora(o.fin)}` : o.inicio ? fechaHora(o.inicio) : fechaHora(o.creado_en));

const pagoOrden = (o) => (o.pago ? `${MEDIO[o.pago.medio] ?? ''}${o.pago.referencia ? ` · <span class="mono">${esc(o.pago.referencia)}</span>` : ''}` : '');

const filtroTabs = (clave, tabs) => `<div class="pestanas" role="tablist">${tabs.map(([k, t, n]) => `<button class="${(S.d[clave] ?? tabs[0][0]) === k ? 'on' : ''}" data-a="tab" data-clave="${clave}" data-k="${k}">${t}${n != null ? ` (${n})` : ''}</button>`).join('')}</div>`;

const tabActiva = (clave, def) => S.d[clave] ?? def;
