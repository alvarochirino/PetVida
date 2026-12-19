  // ---- autenticación
  ruta('POST', '/api/auth/ingresar', null, (x) => {
    req(x.body, ['email', 'clave']);
    const u = D.usuarios.find((y) => y.email === String(x.body.email).trim().toLowerCase());
    if (!u) falla(401, 'credenciales', 'Correo o contraseña incorrectos');
    if (u.bloqueado_hasta && new Date(u.bloqueado_hasta) > ahora()) falla(423, 'bloqueado', 'Cuenta bloqueada temporalmente por intentos fallidos');
    const ok = u.clave === x.body.clave;
    if (ok) u.intentos = 0; else if (++u.intentos >= 5) { u.bloqueado_hasta = iso(Date.now() + 15 * 6e4); u.intentos = 0; }
    if (!ok || !u.activo) falla(401, 'credenciales', 'Correo o contraseña incorrectos');
    if (clinica(u.clinica_id)?.estado === 'baja') falla(403, 'clinica_baja', 'La clínica ya no tiene servicio');
    return { token: sesion({ usuario_id: u.id }, 12), usuario: { id: u.id, nombre: u.nombre, rol: u.rol, clinicaId: u.clinica_id, debeCambiarClave: u.debe_cambiar_clave } };
  });
  ruta('POST', '/api/auth/salir', [], (x) => { delete D.sesiones[x.token]; return { ok: true }; });
  ruta('GET', '/api/auth/yo', [], ({ ctx }) => {
    const c = ctx.clinicaId ? clinica(ctx.clinicaId) : null;
    return { usuarioId: ctx.usuarioId, propietarioId: ctx.propietarioId, rol: ctx.rol, clinicaId: ctx.clinicaId, nombre: ctx.nombre, debeCambiarClave: ctx.debeCambiarClave, modo: ctx.modo,
      clinica: c ? { nombre: c.nombre, estado: c.estado, plan: c.plan, permanencia_hasta: c.permanencia_hasta, departamento: c.departamento ?? null, ciudad: c.ciudad ?? null, emergencias_24h: !!c.emergencias_24h } : null };
  });
  ruta('POST', '/api/auth/clave', [], ({ ctx, body }) => {
    if (!ctx.usuarioId) falla(400, 'no_aplica', 'Los propietarios ingresan con código');
    const u = usuario(ctx.usuarioId);
    if (body.actual !== u.clave) falla(401, 'credenciales', 'La contraseña actual no es correcta');
    if (!(typeof body.nueva === 'string' && body.nueva.length >= 12 && /[a-zA-Z]/.test(body.nueva) && /\d/.test(body.nueva))) falla(400, 'clave_debil', 'Use al menos 12 caracteres con letras y números');
    if (body.nueva === body.actual) falla(400, 'clave_repetida', 'La nueva contraseña debe ser distinta');
    u.clave = body.nueva; u.debe_cambiar_clave = false;
    for (const [t, s] of Object.entries(D.sesiones)) if (s.usuario_id === u.id) delete D.sesiones[t];
    return { ok: true, mensaje: 'Contraseña cambiada; vuelva a ingresar' };
  });
  ruta('POST', '/api/app/codigo', null, ({ body }) => {
    const tel = String(body.telefono ?? '').replace(/\s/g, '');
    if (!/^\+[0-9]{8,15}$/.test(tel)) falla(400, 'telefono_invalido', 'Use el formato internacional, p. ej. +59170000000');
    if (D.propietarios.some((p) => p.telefono === tel)) {
      const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
      D.otp[tel] = { codigo, expira: Date.now() + 10 * 6e4, intentos: 0 };
      notificar(tel, 'otp', `Kuravet: su código es ${codigo}. Vence en 10 minutos.`);
    }
    return { ok: true, mensaje: 'Si el número está registrado por su clínica, recibirá un código' };
  });
  ruta('POST', '/api/app/ingresar', null, ({ body }) => {
    const tel = String(body.telefono ?? '').replace(/\s/g, '');
    if (!/^[0-9]{6}$/.test(body.codigo ?? '')) falla(400, 'datos_invalidos', 'El código tiene 6 dígitos');
    const o = D.otp[tel];
    if (o) o.intentos++;
    if (!o || o.expira < Date.now() || o.codigo !== body.codigo || o.intentos > 5) falla(401, 'codigo_invalido', 'Código incorrecto o vencido');
    delete D.otp[tel];
    const p = D.propietarios.find((y) => y.telefono === tel);
    return { token: sesion({ propietario_id: p.id }, 720), propietarioId: p.id };
  });

