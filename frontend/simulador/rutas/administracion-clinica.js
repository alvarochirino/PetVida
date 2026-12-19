  // ---- administración de la clínica
  ruta('GET', '/api/usuarios', ['admin_clinica'], ({ ctx }) => ({ usuarios: D.usuarios.filter((u) => u.clinica_id === ctx.clinicaId).sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map(({ id, email, nombre, rol, matricula, activo, debe_cambiar_clave, creado_en }) => ({ id, email, nombre, rol, matricula, activo, debe_cambiar_clave, creado_en })) }));
  const temporal = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => ALF[b % ALF.length]).join('').toLowerCase() + '7a';
  ruta('POST', '/api/usuarios', ['admin_clinica'], ({ ctx, body }) => {
    req(body, ['email', 'nombre', 'rol']);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email)) falla(400, 'datos_invalidos', 'body/email must match format "email"');
    if (!STAFF.includes(body.rol)) falla(400, 'datos_invalidos', 'Rol no válido');
    if (body.rol === 'veterinario' && !body.matricula) falla(400, 'datos_invalidos', 'Datos con formato o valor no válido');
    if (D.usuarios.some((u) => u.email === body.email.toLowerCase())) falla(409, 'duplicado', 'Ya existe un registro con esos datos');
    const clave = temporal();
    const u = { id: uid(), clinica_id: ctx.clinicaId, email: body.email.toLowerCase(), nombre: body.nombre, rol: body.rol, matricula: body.matricula ?? null, activo: true, debe_cambiar_clave: true, clave, intentos: 0, bloqueado_hasta: null, creado_en: iso(ahora()) };
    D.usuarios.push(u); auditar(ctx, 'crear', 'usuario', u.id, { rol: u.rol });
    return [201, { id: u.id, claveTemporal: clave }];
  });
  ruta('GET', '/api/auditoria', ['admin_clinica'], ({ ctx }) => ({ eventos: D.auditoria.filter((a) => a.clinica_id === ctx.clinicaId).slice(-500).reverse()
    .map(({ en, usuario_id, rol, modo, accion, entidad, entidad_id, detalle }) => ({ en, usuario_id, rol, modo, accion, entidad, entidad_id, detalle })) }));
  ruta('GET', '/api/accesos-soporte', ['admin_clinica'], ({ ctx }) => ({ accesos: D.accesos.filter((a) => a.clinica_id === ctx.clinicaId).slice().reverse()
    .map(({ id, ticket, motivo, aprobado_en, expira_en, creado_en }) => ({ id, ticket, motivo, aprobado_en, expira_en, creado_en })) }));
  ruta('POST', '/api/accesos-soporte/:id/aprobar', ['admin_clinica'], ({ ctx, p, body }) => {
    const a = D.accesos.find((y) => y.id === p.id && y.clinica_id === ctx.clinicaId && !y.aprobado_por);
    if (!a) falla(404, 'no_encontrado', 'Solicitud no encontrada o ya resuelta');
    const h = body?.horas ?? 2; if (h < 1 || h > 8) falla(400, 'datos_invalidos', 'Entre 1 y 8 horas');
    Object.assign(a, { aprobado_por: ctx.usuarioId, aprobado_en: iso(ahora()), expira_en: iso(Date.now() + h * 3600e3) });
    auditar(ctx, 'aprobar', 'acceso_soporte', a.id);
    return { expira_en: a.expira_en };
  });
  ruta('GET', '/api/clinica/exportar', ['admin_clinica'], ({ ctx }) => {
    const de = (t) => t.filter((x) => x.clinica_id === ctx.clinicaId);
    const r = { exportado_en: iso(ahora()), clinica: clinica(ctx.clinicaId),
      pacientes: de(D.pacientes).map((pc) => { const m = mascota(pc.mascota_id); return { historia_numero: pc.historia_numero, ...m, propietario: propietarioDe(m) }; }),
      actos: de(D.actos), adendas: de(D.adendas), vacunaciones: de(D.vacunaciones), citas: de(D.citas), pagos: de(D.pagos), archivos: [] };
    auditar(ctx, 'exportar', 'clinica', ctx.clinicaId, { pacientes: r.pacientes.length });
    return r;
  });

