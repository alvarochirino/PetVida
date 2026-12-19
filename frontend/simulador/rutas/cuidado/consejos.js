  // ---- consejos
  const etapaDe = (m) => { if (!m.nacimiento_estimado) return 'adulto'; const anios = (Date.now() - Date.parse(m.nacimiento_estimado)) / 31557600000; return anios < 1 ? 'cachorro' : anios >= (m.especie === 'felino' ? 10 : 7) ? 'senior' : 'adulto'; };
  ruta('GET', '/api/consejos', STAFF_S, ({ ctx }) => {
    const env = D.enviados.filter((e) => e.clinica_id === ctx.clinicaId);
    return { consejos: D.consejos.filter((k) => !k.clinica_id || k.clinica_id === ctx.clinicaId).sort((a, b) => a.categoria.localeCompare(b.categoria) || a.titulo.localeCompare(b.titulo)).map((k) => {
        const e = env.filter((x) => x.consejo_id === k.id);
        return { id: k.id, petvida: !k.clinica_id, categoria: k.categoria, especie: k.especie, etapa: k.etapa, titulo: k.titulo, texto: k.texto, activo: k.activo, enviados: e.length, leidos: e.filter((x) => x.leido_en).length, utiles: e.filter((x) => x.util).length }; }),
      enviados: env.slice().sort((a, b) => b.enviado_en.localeCompare(a.enviado_en)).slice(0, 60).map((e) => { const k = D.consejos.find((x) => x.id === e.consejo_id), m = mascota(e.mascota_id);
        return { id: e.id, enviado_en: e.enviado_en, leido_en: e.leido_en, util: e.util, nota: e.nota, titulo: k.titulo, categoria: k.categoria, mascota: m.nombre, propietario: propietarioDe(m).nombre }; }) };
  });
  ruta('POST', '/api/consejos', ['admin_clinica', 'veterinario'], ({ ctx, body: b }) => {
    req(b, ['categoria', 'titulo', 'texto']); largo(b.titulo, 3, 120, 'titulo'); largo(b.texto, 10, 1200, 'texto');
    if (!['alimentacion', 'cuidado', 'recreacion', 'salud'].includes(b.categoria)) falla(400, 'datos_invalidos', 'Categoría no válida');
    const k = { id: uid(), clinica_id: ctx.clinicaId, categoria: b.categoria, especie: b.especie ?? null, etapa: b.etapa ?? null, titulo: b.titulo.trim(), texto: b.texto.trim(), activo: true, creado_en: iso(ahora()) };
    D.consejos.push(k); return [201, { id: k.id }];
  });
  ruta('PATCH', '/api/consejos/:id', ['admin_clinica', 'veterinario'], ({ ctx, p, body }) => {
    const k = D.consejos.find((x) => x.id === p.id && x.clinica_id === ctx.clinicaId); if (!k) falla(404, 'no_encontrado', 'Sólo se editan los consejos propios de la clínica');
    if (typeof body.activo !== 'boolean') falla(400, 'datos_invalidos', "body must have required property 'activo'");
    k.activo = body.activo; return { ok: true };
  });
  function enviarConsejo(ctx, id, b) {
    const k = D.consejos.find((x) => x.id === id && x.activo && (!x.clinica_id || x.clinica_id === ctx.clinicaId)); if (!k) falla(409, 'KV080', 'consejo no disponible');
    const masivo = !b.mascotas;
    const dest = D.pacientes.filter((pc) => pc.clinica_id === ctx.clinicaId && (pc.estado ?? 'activo') === 'activo').map((pc) => mascota(pc.mascota_id))
      .filter((m) => (masivo || b.mascotas.includes(m.id)) && (!b.especie || m.especie === b.especie)
        && !D.enviados.some((e) => e.consejo_id === k.id && e.mascota_id === m.id && Date.now() - Date.parse(e.enviado_en) < 30 * 864e5)).slice(0, 500);
    const out = dest.map((m) => { const pr = propietarioDe(m); D.enviados.push({ id: uid(), consejo_id: k.id, clinica_id: ctx.clinicaId, mascota_id: m.id, propietario_id: pr.id, nota: b.nota?.trim().slice(0, 300) || null, enviado_por: ctx.usuarioId, enviado_en: iso(ahora()), leido_en: null, util: null });
      return { telefono: pr.telefono, mascota: m.nombre, sms: !masivo || pr.acepta_promociones }; });
    auditar(ctx, 'enviar', 'consejo', k.id, { masivo, especie: b.especie ?? null });
    return { k, out };
  }
  ruta('POST', '/api/consejos/:id/enviar', ['admin_clinica', 'veterinario', 'recepcion'], ({ ctx, p, body }) => {
    const { k, out } = enviarConsejo(ctx, p.id, body);
    out.filter((d) => d.sms).forEach((d) => notificar(d.telefono, 'consejo', `PetVida · Consejo para ${d.mascota}: «${k.titulo}». Léalo en la app.`));
    return { enviados: out.length, sms: out.filter((d) => d.sms).length };
  });
  ruta('GET', '/api/app/consejos', ['propietario'], ({ ctx }) => {
    const mias = D.mascotas.filter((m) => m.propietario_id === ctx.propietarioId).sort((a, b) => a.nombre.localeCompare(b.nombre));
    const misClinicas = new Set(D.consentimientos.filter((c) => mias.some((m) => m.id === c.mascota_id) && !c.revocado_en).map((c) => c.clinica_id));
    return { recibidos: D.enviados.filter((e) => e.propietario_id === ctx.propietarioId).sort((a, b) => b.enviado_en.localeCompare(a.enviado_en)).slice(0, 60).map((e) => { const k = D.consejos.find((x) => x.id === e.consejo_id);
        return { id: e.id, enviado_en: e.enviado_en, leido_en: e.leido_en, util: e.util, nota: e.nota, mascota_id: e.mascota_id, mascota: mascota(e.mascota_id).nombre, clinica: clinica(e.clinica_id).nombre, consejo_id: k.id, categoria: k.categoria, titulo: k.titulo, texto: k.texto }; }),
      sugeridos: mias.flatMap((m) => D.consejos.filter((k) => k.activo && (!k.clinica_id || misClinicas.has(k.clinica_id)) && (!k.especie || k.especie === m.especie) && (!k.etapa || k.etapa === etapaDe(m)))
        .sort((a, b) => !!b.especie - !!a.especie || !!b.etapa - !!a.etapa || a.titulo.localeCompare(b.titulo)).slice(0, 8)
        .map((k) => ({ consejo_id: k.id, categoria: k.categoria, titulo: k.titulo, texto: k.texto, mascota_id: m.id, mascota: m.nombre }))) };
  });
  ruta('POST', '/api/app/consejos/:id/leido', ['propietario'], ({ ctx, p, body }) => {
    const e = D.enviados.find((x) => x.id === p.id && x.propietario_id === ctx.propietarioId); if (!e) falla(409, 'KV080', 'consejo no encontrado');
    e.leido_en ??= iso(ahora()); if (typeof body?.util === 'boolean') e.util = body.util; return { ok: true };
  });

