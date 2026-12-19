// Compartido · Cuidado integral: títulos de cajones nuevos, mensajes al avanzar órdenes y acceso directo a la urgencia.
// ------------------------------------------------------------------ acciones y formularios del cuidado integral
const cajonBase = A.cajon;

A.cajon = (d) => {
  const t = { unidad: 'Asignar ambulancia', tratamiento: 'Calendario de dosis', 'nuevo-tratamiento': 'Nuevo tratamiento ambulatorio', 'rechazar-traspaso': 'Rechazar traspaso',
    reclamo: 'Presentar reclamo a la aseguradora', 'reclamo-estado': 'Respuesta de la aseguradora', 'enviar-consejo': 'Enviar consejo', 'nuevo-consejo': 'Nuevo consejo de la clínica',
    personal: ['emergencia', 'ambulancia'].includes((S.d.ordenes_urg ?? []).find((o) => o.id === d.id)?.tipo) ? 'Reporte para la familia' : null }[d.k];
  if (!t) return cajonBase(d);
  S.cajon = { k: d.k, id: d.id, tipo: d.tipo, titulo: t }; render();
};

A['orden-estado'] = async (d) => {
  const msj = { en_curso: 'Servicio en curso', finalizada: 'Servicio finalizado', muestra_tomada: 'Muestra registrada', en_proceso: 'Análisis en proceso', preparando: 'Pedido en preparación',
    en_camino: 'En camino: avisamos a la familia', listo_retiro: 'Listo para retirar: se avisa a la familia', entregado: 'Pedido entregado', confirmada: 'Confirmado: avisamos a la familia', cancelada: 'Solicitud rechazada',
    recibida: 'Alerta recibida: la familia sabe que les esperan', en_atencion: 'Atención iniciada', derivada: 'Paciente derivado', en_sitio: 'La ambulancia llegó', trasladando: 'Trasladando a la clínica' }[d.k];
  if (await hacer(() => api('PATCH', '/api/ordenes/' + d.id, { estado: d.k }), msj)) { delete S.d.panel; recargar(); }
};

const appIrBase = A['app-ir'];

A['app-ir'] = (d) => {
  if (d.k === 'urgencia-amb') { S.d.urg = { tipo: 'emergencia', sintomas: [], detalle: '', direccion: '', depto: 'todos', ...S.d.urg }; S.d.urg.tipo = 'ambulancia'; return appIrBase({ ...d, k: 'urgencia' }); }
  if (d.k === 'traslado_app' && d.id) S.d.tras = { modo: 'trasladar', depto: 'todos', motivo: '', ...S.d.tras, mascota: d.id, destino: null };
  if (d.k === 'polizas_app') S.d.polForm = false;
  return appIrBase(d);
};

const leerFecha = (v) => new Date(v + ':00-04:00').toISOString();
