  // ------------------------------------------------------------------ contexto y reglas (equivalentes a las políticas RLS)
  const clinica = (id) => D.clinicas.find((c) => c.id === id);
  const usuario = (id) => D.usuarios.find((u) => u.id === id);
  const mascota = (id) => D.mascotas.find((m) => m.id === id);
  const propietarioDe = (m) => D.propietarios.find((p) => p.id === m.propietario_id);
  const vigente = (c) => !c.revocado_en && (!c.vigente_hasta || new Date(c.vigente_hasta) > ahora());
  const atiende = (cid, mid) => D.pacientes.some((p) => p.clinica_id === cid && p.mascota_id === mid);
  const atiendeActivo = (cid, mid) => D.pacientes.some((p) => p.clinica_id === cid && p.mascota_id === mid && (p.estado ?? 'activo') === 'activo');   // kv.clinica_atiende
  const conHistorial = (cid, mid) => D.consentimientos.some((c) => c.clinica_id === cid && c.mascota_id === mid && c.alcance === 'historial' && vigente(c));
  const veClinico = (ctx) => CLINICO.includes(ctx.rol) || (ctx.rol === 'ocoro_soporte' && ctx.modo === 'soporte');
  const esStaff = (ctx) => STAFF.includes(ctx.rol) || ctx.modo === 'soporte';
  const misMascotas = (ctx) => D.mascotas.filter((m) => m.propietario_id === ctx.propietarioId).map((m) => m.id);

  function auditar(ctx, accion, entidad, entidad_id, detalle = null) {
    D.auditoria.push({ id: D.auditoria.length + 1, en: iso(ahora()), clinica_id: ctx?.clinicaId ?? null, usuario_id: ctx?.usuarioId ?? null, propietario_id: ctx?.propietarioId ?? null,
      rol: ctx?.rol ?? 'proveedor_pagos', modo: ctx?.modo ?? 'normal', accion, entidad, entidad_id: entidad_id ? String(entidad_id) : null, detalle });
  }
  function notificar(telefono, tipo, mensaje) { D.mensajes.push({ telefono, tipo, mensaje, en: iso(ahora()) }); }

  function contexto(headers) {
    const h = headers.authorization || '';
    const s = h.startsWith('Bearer ') ? D.sesiones[h.slice(7)] : null;
    if (!s || new Date(s.expira) < ahora()) return null;
    let ctx;
    if (s.usuario_id) {
      const u = usuario(s.usuario_id);
      if (!u || !u.activo) return null;
      ctx = { usuarioId: u.id, propietarioId: null, rol: u.rol, clinicaId: u.clinica_id, nombre: u.nombre, debeCambiarClave: u.debe_cambiar_clave, clinicaEstado: clinica(u.clinica_id)?.estado ?? null, modo: 'normal' };
    } else {
      const p = D.propietarios.find((x) => x.id === s.propietario_id);
      ctx = { usuarioId: null, propietarioId: p.id, rol: 'propietario', clinicaId: null, nombre: p.nombre, debeCambiarClave: false, clinicaEstado: null, modo: 'normal' };
    }
    const sop = headers['x-soporte-clinica'];
    if (sop && ctx.rol === 'ocoro_soporte' && D.accesos.some((a) => a.solicitante_id === ctx.usuarioId && a.clinica_id === sop && a.aprobado_en && new Date(a.expira_en) > ahora()))
      Object.assign(ctx, { clinicaId: sop, modo: 'soporte' });
    return ctx;
  }
  function requiere(ctx, roles, metodo, url) {
    if (!ctx) falla(401, 'no_autenticado', 'Inicie sesión');
    if (ctx.debeCambiarClave && !url.startsWith('/api/auth/')) falla(403, 'cambiar_clave', 'Debe cambiar su contraseña antes de continuar');
    if (roles.length && !roles.includes(ctx.rol)) falla(403, 'sin_permiso', 'Su rol no permite esta operación');
    if (ctx.clinicaEstado === 'suspendida' && metodo !== 'GET' && !url.includes('/exportar')) falla(403, 'clinica_suspendida', 'Cuenta suspendida: sólo lectura y exportación');
    if (ctx.clinicaEstado === 'solo_lectura' && metodo !== 'GET') falla(403, 'clinica_solo_lectura', 'Cuenta en sólo lectura');
    if (ctx.modo === 'soporte' && metodo !== 'GET') falla(403, 'soporte_solo_lectura', 'El acceso de soporte es de sólo lectura');
  }
  const soloLectura = (...r) => [...r, 'ocoro_soporte'];
  const req = (o, campos) => { for (const c of campos) if (o?.[c] === undefined || o[c] === null || o[c] === '') falla(400, 'datos_invalidos', `body must have required property '${c}'`); };
  const largo = (v, min, max, campo) => { if (typeof v !== 'string' || v.length < min || v.length > max) falla(400, 'datos_invalidos', `${campo}: entre ${min} y ${max} caracteres`); };
  const sesion = (datos, horas) => { const t = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join(''); D.sesiones[t] = { ...datos, expira: iso(Date.now() + horas * 3600e3) }; return t; };
  const visibleMascota = (ctx, mid) => (esStaff(ctx) && atiende(ctx.clinicaId, mid)) || (ctx.rol === 'propietario' && misMascotas(ctx).includes(mid)) || (veClinico(ctx) && conHistorial(ctx.clinicaId, mid));
  const actosVisibles = (ctx, mid) => D.actos.filter((a) => a.mascota_id === mid && (
    (veClinico(ctx) && (a.clinica_id === ctx.clinicaId || conHistorial(ctx.clinicaId, mid))) ||
    (ctx.rol === 'propietario' && a.visible_propietario && a.firmado_en && misMascotas(ctx).includes(mid))));
  const vacunasVisibles = (ctx, mid) => D.vacunaciones.filter((v) => v.mascota_id === mid && (
    (esStaff(ctx) && (v.clinica_id === ctx.clinicaId || atiende(ctx.clinicaId, mid))) || (ctx.rol === 'propietario' && misMascotas(ctx).includes(mid))));
  const vencerPagos = () => D.pagos.forEach((p) => {
    if (p.estado === 'pendiente' && new Date(p.vence_en) < ahora()) { p.estado = 'vencido'; const o = D.ordenes.find((x) => x.id === p.orden_id && x.estado === 'pendiente_pago'); if (o) cambiarOrden(o, 'cancelada', true); }
  });

