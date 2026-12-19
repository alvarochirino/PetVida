// Compartido · Ingreso a cuentas de demostración, con contraseña o con código por SMS.
async function entrarDemo(id) {
  if (id.startsWith('+')) { Object.assign(S.entrada, { tab: 'app', tel: id }); await pedirCodigo(id, true); return; }
  Object.assign(S.entrada, { tab: /ocoro@|soporte@/.test(id) ? 'ocoro' : 'clinica', email: id, clave: DEMO_CLAVE });
  await ingresar(id, DEMO_CLAVE);
}

async function ingresar(email, clave) {
  try {
    const r = await api('POST', '/api/auth/ingresar', { email, clave });
    S.token = r.token; S.entrada.error = ''; S.entrada.clave = '';
    await entrarConSesion();
  } catch (e) { S.entrada.error = e.message; S.portal = null; render(); }
}

async function pedirCodigo(tel, auto = false) {
  try {
    await api('POST', '/api/app/codigo', { telefono: tel });
    Object.assign(S.entrada, { tel, paso: 'codigo', error: '', sms: null, otp: '' });
    const ms = await leerMensajes();
    const sms = ms.find((m) => m.telefono === tel.replace(/\s/g, '') && m.tipo === 'otp');
    if (sms) { S.entrada.sms = sms.mensaje; if (auto) S.entrada.otp = (sms.mensaje.match(/\b(\d{6})\b/) || [])[1] || ''; }
    S.enfocar = '#ent-otp'; render();
  } catch (e) { S.entrada.error = e.message; render(); }
}
