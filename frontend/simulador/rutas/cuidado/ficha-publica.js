  // ---- ficha pública de la clínica y directorio
  ruta('GET', '/api/clinica/perfil', STAFF_S, ({ ctx }) => { const c = clinica(ctx.clinicaId); return { perfil: c ? { nombre: c.nombre, departamento: c.departamento ?? null, ciudad: c.ciudad ?? null, telefono: c.telefono ?? null, emergencias_24h: !!c.emergencias_24h, en_directorio: c.en_directorio !== false } : null }; });
  ruta('PATCH', '/api/clinica/perfil', ['admin_clinica'], ({ ctx, body: b }) => {
    if (!DEPTOS.includes(b.departamento)) falla(400, 'datos_invalidos', 'body/departamento must be equal to one of the allowed values');
    const c = clinica(ctx.clinicaId);
    Object.assign(c, { departamento: b.departamento, ciudad: b.ciudad?.trim() || null, telefono: b.telefono?.trim() || null, emergencias_24h: b.emergencias_24h ?? !!c.emergencias_24h, en_directorio: b.en_directorio ?? c.en_directorio !== false });
    auditar(ctx, 'actualizar', 'clinica', c.id, { departamento: b.departamento, emergencias_24h: b.emergencias_24h });
    return { ok: true };
  });
  const directorio = () => ({ clinicas: D.clinicas.filter((c) => ['piloto', 'activa'].includes(c.estado) && c.en_directorio !== false)
    .sort((a, b) => String(a.departamento ?? '~').localeCompare(String(b.departamento ?? '~')) || a.nombre.localeCompare(b.nombre))
    .map((c) => ({ id: c.id, nombre: c.nombre, departamento: c.departamento ?? null, ciudad: c.ciudad ?? null, telefono: c.telefono ?? null, emergencias_24h: !!c.emergencias_24h,
      servicios: [...new Set(D.catalogo.filter((k) => k.clinica_id === c.id && k.activo).map((k) => k.tipo))].sort() })) });
  ruta('GET', '/api/directorio', STAFF, directorio);
  ruta('GET', '/api/app/directorio', ['propietario'], directorio);

