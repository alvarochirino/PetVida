// Web · Cuidado integral: pasos de domicilio, emergencia y ambulancia, etiquetas, triaje y ficha pública de la clínica.
// ------------------------------------------------------------------ cuidado integral en el portal de la clínica
// Emergencias y ambulancia (tablero en vivo), visitas a domicilio, tratamientos ambulatorios, traspasos de pacientes,
// seguros externos con reclamos y consejos para las familias.
Object.assign(PASOS, {
  domicilio: { por_confirmar: [['confirmada', 'Confirmar', 'primario'], ['cancelada', 'Rechazar', '']], confirmada: [['en_camino', 'Salir hacia el domicilio', 'primario']],
    en_camino: [['en_curso', 'Llegamos: iniciar', 'primario']], en_curso: [['finalizada', 'Finalizar', 'primario']] },
  emergencia: { alerta: [['recibida', 'Recibir y esperar', 'primario']], recibida: [['en_atencion', 'Iniciar atención', 'primario'], ['derivada', 'Derivar', '']],
    en_atencion: [['finalizada', 'Dar de alta', 'primario'], ['derivada', 'Derivar', '']] },
  ambulancia: { asignada: [['en_camino', 'Salió la ambulancia', 'primario']], en_camino: [['en_sitio', 'Llegó al lugar', 'primario']],
    en_sitio: [['trasladando', 'Trasladar a la clínica', 'primario'], ['finalizada', 'Atendido en el lugar', '']], trasladando: [['finalizada', 'Llegó a la clínica', 'primario']] }
});

const haceMin = (t) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 6e4)); return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h ${m % 60} min` : `hace ${Math.floor(m / 1440)} d`; };

const mapa = (dir) => `<a class="btn chico fantasma" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir)}" target="_blank" rel="noopener">${ico('pin')}Ver en el mapa</a>`;

const TRIAJE = { rojo: 'Inmediato', naranja: 'Muy urgente', amarillo: 'Urgente', verde: 'Puede esperar' };

const LUGAR = { casa: ['En casa', 'casa'], clinica: ['En la clínica', 'cruz'], domicilio: ['A domicilio', 'maletin'] };

const estadoDosis = (d) => (d.estado === 'programada' && Date.parse(d.programada_para) < Date.now() - 2 * 3600e3 ? 'vencida' : d.estado);

const DOSIS = { programada: ['Programada', 'info'], aplicada: ['Aplicada', 'ok'], omitida: ['Omitida', 'warn'], cancelada: ['Cancelada', ''], vencida: ['Sin registrar', 'bad'] };

const TRAT = { activo: ['Activo', 'ok'], finalizado: ['Finalizado', 'acc'], suspendido: ['Suspendido', 'warn'] };

const TRASP = { solicitado: ['Por revisar', 'warn'], aceptado: ['Aceptado', 'ok'], rechazado: ['Rechazado', 'bad'], cancelado: ['Cancelado por la familia', ''] };

const RECLAMO = { presentado: ['Presentado', 'warn'], autorizado: ['Autorizado', 'ok'], rechazado: ['Rechazado', 'bad'], pagado: ['Pagado', 'acc'] };

const TIPO_POLIZA = { viaje: 'Seguro de viaje', salud: 'Seguro de salud', accidentes: 'Accidentes' };

const ambito = (deps) => (deps?.length ? deps.join(' · ') : 'Todo el país');

function progresoTrat(t) {
  const total = t.dosis.filter((d) => d.estado !== 'cancelada').length || 1, ap = t.dosis.filter((d) => d.estado === 'aplicada').length, om = t.dosis.filter((d) => d.estado === 'omitida').length;
  return { total, ap, om, html: `<div class="progreso" title="${ap} aplicadas, ${om} omitidas de ${total}"><span style="width:${(ap / total) * 100}%"></span><span class="omit" style="width:${(om / total) * 100}%"></span></div>` };
}

const proximaDosis = (t) => t.dosis.filter((d) => d.estado === 'programada').sort((a, b) => a.programada_para.localeCompare(b.programada_para))[0];

// ficha pública de la clínica (directorio de PetVida para traspasos y emergencias en viaje)
function perfilClinica() {
  const p = S.d.perfil; if (!p) return '';
  return `<section class="panel"><div class="panel-cab"><h3>Su clínica en el directorio de PetVida</h3><span class="small muted">Lo ven las familias al buscar clínica para un traspaso o una emergencia en viaje</span></div>
    <form class="form-grid" data-f="perfil"><label class="campo">Departamento<select name="departamento" required>${DEPARTAMENTOS.map((d) => `<option ${p.departamento === d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      <label class="campo">Ciudad<input name="ciudad" value="${esc(p.ciudad ?? '')}" maxlength="80"></label><label class="campo">Teléfono para urgencias<input name="telefono" value="${esc(p.telefono ?? '')}" maxlength="30"></label>
      <div class="stack" style="gap:6px"><label class="check"><input type="checkbox" name="emergencias_24h" ${p.emergencias_24h ? 'checked' : ''}> Atendemos emergencias 24 h (también a mascotas de otras ciudades)</label>
        <label class="check"><input type="checkbox" name="en_directorio" ${p.en_directorio ? 'checked' : ''}> Aparecer en el directorio</label></div>
      <div class="ancho"><button class="btn primario">Guardar ficha pública</button></div></form></section>`;
}
