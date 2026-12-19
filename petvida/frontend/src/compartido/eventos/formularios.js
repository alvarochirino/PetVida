// Compartido · Formularios de ingreso, código de un solo uso y cambio de clave.
Object.assign(F, {
  ingresar: (v) => ingresar(v.email, v.clave),
  codigo: (v) => pedirCodigo(v.telefono),
  otp: async (v) => {
    try { const r = await api('POST', '/api/app/ingresar', { telefono: S.entrada.tel, codigo: v.codigo.trim() }); S.token = r.token; S.entrada.error = ''; await entrarConSesion(); }
    catch (e) { S.entrada.error = e.message; render(); }
  },
  clave: async (v) => {
    if (v.nueva !== v.repetir) return aviso('Las contraseñas nuevas no coinciden', true);
    const r = await hacer(() => api('POST', '/api/auth/clave', { actual: v.actual, nueva: v.nueva }));
    if (r) { const email = S.entrada.email; finSesion('Contraseña cambiada. Ingrese con la nueva.'); S.entrada.email = email; render(); }
  }
});
