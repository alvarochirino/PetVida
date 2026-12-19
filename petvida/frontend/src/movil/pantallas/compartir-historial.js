// Móvil · Compartir historial con otra clínica (código temporal y revocación).
Object.assign(CARGAS, {
  compartir: async () => { if (!S.d.mascotas) await cargarMascotas(); }
});

Object.assign(APP, {
  compartir() {
    const c = S.d.codigo;
    if (c && c.mascotaId === S.param) {
      const m = mascotaApp(c.mascotaId);
      return `<div class="tarjeta" style="align-items:center;text-align:center"><span class="eyebrow">Código para ${esc(m.nombre)}</span><canvas class="qr" width="29" height="29" data-qr="${esc(c.codigo)}" aria-label="Código QR"></canvas>
        <div class="codigo-grande" id="codigo-compartir">${esc(c.codigo)}</div><span class="small">Vence en <b class="num" data-cuenta="${c.expira}">--:--</b> · un solo uso</span>
        <button class="btn chico" data-a="copiar" data-k="codigo-compartir">Copiar código</button></div>
        <div class="aviso"><span>Muéstrelo en la recepción de la otra veterinaria. Podrán ver el historial de ${esc(m.nombre)} durante 24 horas. Puede revocar el acceso en Perfil.</span></div>`;
    }
    return `<p class="muted small">Elija la mascota. Se genera un código temporal para que otra veterinaria vea su historial.</p>` +
      (S.d.mascotas ?? []).map((m) => `<button class="tarjeta click" data-a="generar-codigo" data-id="${m.id}"><div class="row">${avatar(m.nombre, 'chico')}<div class="grow"><b>${esc(m.nombre)}</b><br><span class="small muted">${m.clinicas.map((c) => esc(sinDemo(c.nombre))).join(', ')}</span></div><span class="muted">›</span></div></button>`).join('');
  }
});
