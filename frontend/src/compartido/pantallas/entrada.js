// Compartido · Pantalla de entrada: cuentas de demostración, ingreso con contraseña o código, y cambio de clave.
// ------------------------------------------------------------------ entrada
const CUENTAS = {
  clinica: [
    ['admin@demo.kuravet.bo', 'Lucía Paz', 'Administración · catálogo, equipo, auditoría'],
    ['vet@demo.kuravet.bo', 'Dra. Paola Rivero', 'Veterinaria · consultas, laboratorio, teleconsulta'],
    ['recepcion@demo.kuravet.bo', 'Andrés Vaca', 'Recepción · agenda, pedidos, reservas, caja'],
    ['caja@demo.kuravet.bo', 'Rosa Justiniano', 'Finanzas · cobros y conciliación'],
    ['vet@sanmartin.demo.kuravet.bo', 'Dr. Jorge Áñez', 'San Martín (Cochabamba): emergencias en viaje']],
  app: [['+59170000021', 'Carla Méndez', 'Toby y Pelusa · seguro de viaje, consejos'], ['+59170000055', 'Diego Rojas', 'Mishi · visita a domicilio'], ['+59170000077', 'María Flores', 'Canela en tratamiento; traslado de Rocky']],
  ocoro: [['ocoro@demo.kuravet.bo', 'Administración OCORO', 'Clínicas, contratos y métricas de uso'], ['soporte@demo.kuravet.bo', 'Mesa de soporte', 'Acceso temporal aprobado por la clínica']]
};

function vEntrada() {
  const E = S.entrada, demo = S.salud?.demo;
  const pest = [['clinica', 'Veterinaria'], ['app', 'Dueños de mascotas'], ['ocoro', 'OCORO']]
    .map(([k, t]) => `<button class="${E.tab === k ? 'on' : ''}" data-a="entrada-tab" data-k="${k}">${t}</button>`).join('');
  let forma;
  if (E.tab === 'app') {
    forma = E.paso === 'telefono'
      ? `<form class="stack" data-f="codigo"><label class="campo">Número de celular registrado en su veterinaria
           <input name="telefono" id="ent-tel" inputmode="tel" autocomplete="tel" required value="${esc(E.tel || '+591')}"></label>
           <button class="btn primario ancho">Enviarme un código</button>
           <p class="small muted">Le llega un código de 6 dígitos por SMS o WhatsApp. No necesita contraseña.</p></form>`
      : `<form class="stack" data-f="otp"><p>Escriba el código que enviamos a <b>${esc(E.tel)}</b>.</p>
           <label class="campo">Código<input name="codigo" id="ent-otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required value="${esc(E.otp || '')}" class="mono"></label>
           ${E.sms ? `<div class="aviso demo"><div class="grow"><strong>Mensaje recibido en el teléfono de prueba</strong><br>${esc(E.sms)}</div></div>` : ''}
           <button class="btn primario ancho">Ingresar</button>
           <div class="row"><button type="button" class="btn fantasma chico" data-a="otro-tel">Usar otro número</button><button type="button" class="btn fantasma chico" data-a="reenviar">Reenviar código</button></div></form>`;
  } else {
    forma = `<form class="stack" data-f="ingresar">
      <label class="campo">Correo<input name="email" id="ent-email" type="email" autocomplete="username" required value="${esc(E.email)}"></label>
      <label class="campo">Contraseña<input name="clave" id="ent-clave" type="password" autocomplete="current-password" required value="${esc(E.clave)}"></label>
      <button class="btn primario ancho">Ingresar</button>
      <p class="small muted">Cinco intentos fallidos bloquean la cuenta 15 minutos.</p></form>`;
  }
  const cuentas = demo ? `<div class="stack"><div class="row-between"><span class="eyebrow">Cuentas de demostración</span>
      ${E.tab !== 'app' ? `<span class="small muted">Contraseña: <span class="mono">${DEMO_CLAVE}</span></span>` : ''}</div>
    <div class="cuentas">${CUENTAS[E.tab].map(([id, n, d]) => `<button class="cuenta" data-a="cuenta" data-id="${esc(id)}"><b>${esc(n)}</b><span>${esc(d)}</span><span class="mono">${esc(id)}</span></button>`).join('')}</div></div>` : '';
  const cinco = [['k-urg', 'sirena', 'Emergencias 24 h', 'Ambulancia y atención inmediata'], ['k-dom', 'maletin', 'A domicilio', 'La veterinaria va a casa'],
    ['k-tele', 'video', 'Teleconsulta', 'Atención desde casa'], ['k-trat', 'pastilla', 'Tratamientos', 'Dosis y recordatorios'], ['k-plan', 'escudo', 'Planes y seguros', 'También seguro de viaje'],
    ['k-lab', 'matraz', 'Laboratorio', 'Resultados digitales'], ['k-tienda', 'carrito', 'Tienda', 'Alimentos y medicamentos'], ['k-hotel', 'casa', 'Hospedaje y paseos', 'Cuidado profesional']];
  return `<div class="entrada">
    <section class="lado sobre-oscuro">
      ${LOGO('Salud, bienestar y más momentos juntos', 52)}
      <h1>Todo el cuidado de su mascota en <em>una sola plataforma</em>.</h1>
      <p>La veterinaria gestiona consultas, urgencias, tratamientos, laboratorio, ventas y servicios. La familia agenda, paga, pide ayuda y sigue la salud de su mascota desde el teléfono, aunque viaje o cambie de clínica.</p>
      <div class="ilustra">${KAWAII.escena()}</div>
      <div class="cinco">${cinco.map(([c, i, t, d]) => `<div class="${c}">${ico(i)}<b>${t}</b><span>${d}</span></div>`).join('')}</div>
      <div class="ventajas"><span>${ico('corazon')}Las urgencias no esperan un pago: primero se atiende</span><span>${ico('corazon')}El historial viaja con la mascota cuando cambia de clínica</span><span>${ico('corazon')}Cada clínica ve sólo lo suyo; la familia decide qué compartir</span></div>
    </section>
    <section class="forma">
      ${NATIVO ? `<div class="logo-nativo">${LOGO('Salud, bienestar y más momentos juntos', 44)}</div>` : ''}
      <div><h2>Ingresar</h2><p class="muted small" style="margin-top:4px">${S.modo === 'servidor' ? 'Conectado a ' + esc(location.host) : 'Simulación local de la plataforma'}</p></div>
      <div class="pestanas" role="tablist">${pest}</div>
      ${E.error ? `<div class="aviso bad" role="alert">${esc(E.error)}</div>` : ''}
      ${forma}${cuentas}
    </section></div>`;
}

function vClave() {
  return `<div class="entrada"><section class="lado sobre-oscuro">${LOGO('', 48)}<h1>Cree su contraseña personal</h1><p>Su cuenta se creó con una contraseña temporal. Antes de continuar, elija una propia: al menos 12 caracteres, con letras y números.</p></section>
    <section class="forma"><h2>Cambiar contraseña</h2><p class="muted">${esc(S.yo.nombre)} · ${esc(ROL[S.yo.rol])}</p>
    <form class="stack" data-f="clave">
      <label class="campo">Contraseña temporal<input name="actual" type="password" autocomplete="current-password" required autofocus></label>
      <label class="campo">Nueva contraseña<input name="nueva" type="password" autocomplete="new-password" minlength="12" required></label>
      <label class="campo">Repita la nueva contraseña<input name="repetir" type="password" autocomplete="new-password" minlength="12" required></label>
      <button class="btn primario ancho">Guardar y volver a ingresar</button>
      <button type="button" class="btn fantasma" data-a="salir">Salir</button></form></section></div>`;
}
