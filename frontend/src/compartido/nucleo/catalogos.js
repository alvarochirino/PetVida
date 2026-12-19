// Compartido · Catálogos de etiquetas y estados: especies, roles, actos, citas, pagos, vacunas, servicios, órdenes, departamentos y consejos.
const ESPECIE = { canino: 'Perro', felino: 'Gato', ave: 'Ave', conejo: 'Conejo', otro: 'Otra especie' };

const ROL = { admin_clinica: 'Administración', veterinario: 'Veterinaria', recepcion: 'Recepción', finanzas: 'Finanzas', propietario: 'Propietario',
  ocoro_admin: 'OCORO · administración', ocoro_soporte: 'OCORO · soporte', proveedor_pagos: 'Banco o pasarela' };

const TIPO_ACTO = { consulta: 'Consulta', vacunacion: 'Vacunación', cirugia: 'Cirugía', laboratorio: 'Laboratorio', control: 'Control', hospitalizacion: 'Hospitalización' };

const CAMPOS_ACTO = [['anamnesis', 'Anamnesis'], ['examen', 'Examen físico'], ['diagnostico', 'Diagnóstico'], ['tratamiento', 'Tratamiento']];

const CITA = { solicitada: ['Por confirmar', 'warn'], confirmada: ['Confirmada', 'ok'], en_sala: ['En atención', 'info'], atendida: ['Atendida', 'acc'], cancelada: ['Cancelada', ''], no_asistio: ['No asistió', 'bad'] };

const PAGO = { pendiente: ['Esperando confirmación', 'warn'], confirmado: ['Confirmado', 'ok'], conciliado: ['Conciliado', 'acc'], vencido: ['Vencido', 'bad'], rechazado: ['Anulado', ''], reembolsado: ['Reembolsado', ''] };

const MEDIO = { qr: 'QR', efectivo: 'Efectivo', tarjeta: 'Tarjeta', billetera: 'Billetera móvil', transferencia: 'Transferencia' };

const CLINICA = { piloto: ['Piloto', 'info'], activa: ['Activa', 'ok'], solo_lectura: ['Sólo lectura', 'warn'], suspendida: ['Suspendida', 'bad'], baja: ['Baja', ''] };

const VACUNA = { al_dia: ['Al día', 'ok'], por_vencer: ['Por vencer', 'warn'], vencida: ['Vencida', 'bad'], sin_refuerzo: ['Sin refuerzo', ''] };

const SERVICIO = {
  teleconsulta: { nombre: 'Teleconsulta', plural: 'Teleconsultas', clase: 'si-tele', ico: 'video' },
  plan: { nombre: 'Plan de bienestar', plural: 'Planes y seguros', clase: 'si-plan', ico: 'escudo' },
  analisis: { nombre: 'Laboratorio', plural: 'Laboratorio', clase: 'si-lab', ico: 'matraz' },
  producto: { nombre: 'Tienda', plural: 'Tienda', clase: 'si-tienda', ico: 'carrito' },
  hospedaje: { nombre: 'Hospedaje', plural: 'Hospedaje', clase: 'si-hotel', ico: 'casa' },
  paseo: { nombre: 'Paseo', plural: 'Paseos', clase: 'si-hotel', ico: 'paseo' },
  transporte: { nombre: 'Transporte', plural: 'Transporte', clase: 'si-hotel', ico: 'camion' },
  domicilio: { nombre: 'Visita a domicilio', plural: 'Visitas a domicilio', clase: 'si-dom', ico: 'maletin' },
  ambulancia: { nombre: 'Ambulancia', plural: 'Ambulancias', clase: 'si-urg', ico: 'ambulancia' },
  emergencia: { nombre: 'Emergencia', plural: 'Emergencias', clase: 'si-urg', ico: 'sirena' }
};

// estados de las órdenes, comunes a los servicios
const ORDEN = { pendiente_pago: ['Esperando pago', 'warn'], confirmada: ['Confirmada', 'ok'], en_curso: ['En curso', 'info'], finalizada: ['Finalizada', 'acc'],
  cancelada: ['Cancelada', ''], activa: ['Activo', 'ok'], solicitado: ['Solicitado', 'info'], muestra_tomada: ['Muestra tomada', 'info'], en_proceso: ['En proceso', 'warn'],
  resultado_listo: ['Resultado listo', 'acc'], pagado: ['Pagado', 'info'], preparando: ['Preparando', 'warn'], en_camino: ['En camino', 'info'],
  listo_retiro: ['Listo para retirar', 'acc'], entregado: ['Entregado', 'acc'], por_confirmar: ['Por confirmar', 'warn'],
  alerta: ['¡Alerta nueva!', 'bad'], recibida: ['Les esperan', 'warn'], en_atencion: ['En atención', 'info'], derivada: ['Derivada', 'acc'],
  solicitada: ['Pedida', 'bad'], asignada: ['Unidad asignada', 'warn'], en_sitio: ['En el lugar', 'info'], trasladando: ['Trasladando', 'info'] };

const URGENCIA_ABIERTA = ['alerta', 'recibida', 'en_atencion', 'solicitada', 'asignada', 'en_camino', 'en_sitio', 'trasladando'];

const DEPARTAMENTOS = ['La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosí', 'Chuquisaca', 'Tarija', 'Beni', 'Pando'];

const CATEGORIA = { alimentacion: ['Alimentación', 'bolsa'], cuidado: ['Cuidado', 'corazon'], recreacion: ['Recreación', 'pelota'], salud: ['Salud', 'cruz'] };

const ETAPA = { cachorro: 'Cachorros', adulto: 'Adultos', senior: 'Mayores' };
