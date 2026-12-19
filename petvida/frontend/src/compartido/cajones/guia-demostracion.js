// Compartido · Cajón de la guía de demostración (recorrido paso a paso por las cuentas).
Object.assign(CAJONES, {
  guia: () => `<p class="muted">Cada paso abre la cuenta indicada. Puede volver aquí desde la barra superior.</p><div class="stack">
    ${[['Carla pide ayuda: emergencia en viaje', 'Inicio → botón rojo «¿Emergencia?» → Toby → elija «Veterinaria San Martín · Cochabamba (24 h)», marque síntomas y pida ayuda. No paga nada: verá el seguimiento y su seguro de viaje.', '+59170000021'],
      ['San Martín atiende la urgencia y verifica el seguro', 'Emergencias → asigne triaje, «Recibir» e «Iniciar atención». En la ficha de Toby verá su historial (72 h) y, en Seguros, que la póliza cubre en Cochabamba: presente el reclamo.', 'vet@sanmartin.demo.kuravet.bo'],
      ['Recepción acepta el traspaso de Rocky', 'Traspasos → Rocky (de San Martín): «Aceptar». Los Pinos recibe su historia completa y San Martín deja de atenderlo, en sólo lectura.', 'recepcion@demo.kuravet.bo'],
      ['La veterinaria indica un tratamiento y envía un consejo', 'Tratamientos → Nuevo tratamiento (dosis en casa con recordatorio). Registre la sesión de hoy de Canela. Consejos → «Señales de golpe de calor» → enviar a todos los perros.', 'vet@demo.kuravet.bo'],
      ['María marca la dosis y lee sus consejos', 'Inicio → Tratamientos: «Le di la dosis». Consejos: marque «Me sirvió». Mis mascotas → Rocky → Cambiar de veterinaria.', '+59170000077'],
      ['Carla compra en la tienda y paga con tarjeta', 'Inicio → Tienda → agregue productos → Carrito → elija tarjeta → Pagar. La pasarela confirma (en la demo, «Simular confirmación») y recibe su comprobante.', '+59170000021'],
      ['Recepción despacha el pedido y confirma reservas', 'Tienda e inventario → Pedidos: Preparar → Enviar → Entregado. Hospedaje y paseos: confirme la reserva de Canela y asigne personal. El stock se descuenta solo.', 'recepcion@demo.kuravet.bo'],
      ['La veterinaria atiende la teleconsulta y el laboratorio', 'Teleconsultas → Iniciar videollamada. Laboratorio → coprológico de Mishi: muestra tomada → en proceso → cargue resultados y valide. Recepción no puede cargarlos.', 'vet@demo.kuravet.bo'],
      ['Diego ve el resultado en su app', 'Inicio → Laboratorio: el informe aparece sólo después de validado, con los valores fuera de rango marcados.', '+59170000055'],
      ['La veterinaria firma la consulta de Canela', 'Inicio → Últimos pacientes o Pacientes → Canela. Complete el diagnóstico y firme; intente editarlo: el sistema lo impide. Registre una vacuna con recordatorio.', 'vet@demo.kuravet.bo'],
      ['María afilia a Canela a un plan y comparte a Rocky', 'Seguro → Plan Bienestar Canino → Afiliar y pagar. Luego Compartir → Rocky: Los Pinos canjea el código en Pacientes → Vincular.', '+59170000077'],
      ['Caja cobra por QR en mostrador', 'Ventas y caja → monto 150, medio QR. Queda «Esperando confirmación» hasta el aviso del banco. Finanzas concilia.', 'caja@demo.kuravet.bo'],
      ['La administración publica precios y aprueba soporte', 'Servicios y precios: agregue un producto o cambie un precio. Usuarios y seguridad → Acceso de soporte: apruebe la solicitud de OCORO.', 'admin@demo.kuravet.bo'],
      ['OCORO da de alta una clínica', 'Clínicas → Alta de clínica; cambie el estado de una clínica a «Suspendida»: sólo podrá consultar y exportar.', 'ocoro@demo.kuravet.bo']]
      .map(([t, d, cta], i) => `<div class="acto"><div class="row"><span class="chip acc num">${i + 1}</span><b>${t}</b></div><p class="small">${d}</p><div class="row"><button class="btn chico primario" data-a="cuenta-guia" data-id="${cta}">Entrar como ${esc(CUENTAS.clinica.concat(CUENTAS.app, CUENTAS.ocoro).find((x) => x[0] === cta)?.[1] ?? cta)}</button></div></div>`).join('')}</div>`
});
