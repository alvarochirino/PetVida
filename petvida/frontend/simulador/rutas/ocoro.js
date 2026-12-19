  // ---- OCORO
  ruta('GET', '/api/ocoro/clinicas', ['ocoro_admin', 'ocoro_soporte'], () => ({ clinicas: D.clinicas.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map((c) => {
    const ids = D.pacientes.filter((p) => p.clinica_id === c.id).map((p) => p.mascota_id);
    const duenos = new Set(D.mascotas.filter((m) => ids.includes(m.id)).map((m) => m.propietario_id));
    const conApp = new Set(Object.values(D.sesiones).filter((s) => s.propietario_id && duenos.has(s.propietario_id)).map((s) => s.propietario_id));
    const ult = D.auditoria.filter((a) => a.clinica_id === c.id).at(-1)?.en ?? null;
    return { ...c, pacientes: ids.length, propietarios_app: conApp.size, usuarios: D.usuarios.filter((u) => u.clinica_id === c.id && u.activo).length,
      actos_30d: D.actos.filter((a) => a.clinica_id === c.id && new Date(a.creado_en) > Date.now() - 30 * 864e5).length, ultimo_uso: ult };
  }) }));
  ruta('POST', '/api/ocoro/clinicas', ['ocoro_admin'], ({ ctx, body }) => {
    req(body, ['nombre', 'subdominio', 'plan', 'admin']); req(body.admin, ['email', 'nombre']); largo(body.nombre, 2, 120, 'nombre');
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(body.subdominio)) falla(400, 'datos_invalidos', 'Subdominio: minúsculas, números y guiones');
    if (!['esencial', 'profesional', 'integral'].includes(body.plan)) falla(400, 'datos_invalidos', 'Plan no válido');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.admin.email)) falla(400, 'datos_invalidos', 'body/admin/email must match format "email"');
    if (D.clinicas.some((c) => c.subdominio === body.subdominio) || D.usuarios.some((u) => u.email === body.admin.email.toLowerCase())) falla(409, 'duplicado', 'Ya existe un registro con esos datos');
    const c = { id: uid(), nombre: body.nombre, subdominio: body.subdominio, plan: body.plan, estado: 'piloto', fundadora: !!body.fundadora, inicio_cobro: null, permanencia_hasta: null, creado_en: iso(ahora()) };
    D.clinicas.push(c);
    const clave = temporal();
    const u = { id: uid(), clinica_id: c.id, email: body.admin.email.toLowerCase(), nombre: body.admin.nombre, rol: 'admin_clinica', matricula: null, activo: true, debe_cambiar_clave: true, clave, intentos: 0, bloqueado_hasta: null, creado_en: iso(ahora()) };
    D.usuarios.push(u);
    auditar(ctx, 'crear', 'clinica', c.id, { subdominio: c.subdominio, plan: c.plan });
    return [201, { clinicaId: c.id, adminId: u.id, claveTemporalAdmin: clave }];
  });
  ruta('PATCH', '/api/ocoro/clinicas/:id', ['ocoro_admin'], ({ ctx, p, body }) => {
    const c = clinica(p.id); if (!c) falla(404, 'no_encontrado', 'Clínica no encontrada');
    if (body.estado && !['piloto', 'activa', 'solo_lectura', 'suspendida', 'baja'].includes(body.estado)) falla(400, 'datos_invalidos', 'Estado no válido');
    for (const k of ['estado', 'plan', 'inicio_cobro', 'permanencia_hasta']) if (body[k] !== undefined) c[k] = body[k];
    auditar(ctx, 'actualizar', 'clinica', c.id, body);
    return { ok: true };
  });
  ruta('POST', '/api/ocoro/accesos-soporte', ['ocoro_admin', 'ocoro_soporte'], ({ ctx, body }) => {
    req(body, ['clinica_id', 'ticket', 'motivo']); largo(body.ticket, 3, 40, 'ticket'); largo(body.motivo, 10, 500, 'motivo');
    if (!clinica(body.clinica_id)) falla(422, 'referencia_invalida', 'Un dato relacionado no existe o no es visible');
    const a = { id: uid(), clinica_id: body.clinica_id, solicitante_id: ctx.usuarioId, ticket: body.ticket, motivo: body.motivo, aprobado_por: null, aprobado_en: null, expira_en: null, creado_en: iso(ahora()) };
    D.accesos.push(a); auditar(ctx, 'solicitar', 'acceso_soporte', a.id, { clinica_id: a.clinica_id, ticket: a.ticket });
    return [201, { id: a.id, mensaje: 'El administrador de la clínica debe aprobar la solicitud' }];
  });
  ruta('GET', '/api/ocoro/auditoria', ['ocoro_admin'], () => ({ eventos: D.auditoria.slice(-500).reverse() }));

