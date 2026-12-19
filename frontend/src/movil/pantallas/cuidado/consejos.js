// Móvil · Cuidado · Consejos de alimentación, cuidado y recreación.
Object.assign(CARGAS, {
  consejos_app: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarConsejos()]); }
});

Object.assign(APP_LISTO, {
  consejos_app: () => S.d.consejosApp
});

Object.assign(APP, {
  consejos_app() {
    const r = S.d.consejosApp, tab = S.d.consTab ?? 'para_ti', cat = S.d.consCat ?? 'todos';
    const vistos = new Set(r.recibidos.map((x) => x.consejo_id));
    const sug = [...new Map(r.sugeridos.filter((x) => !vistos.has(x.consejo_id)).map((x) => [x.consejo_id, x])).values()].map((x) => ({ ...x, para: r.sugeridos.filter((y) => y.consejo_id === x.consejo_id).map((y) => y.mascota) }));
    const filtra = (l) => l.filter((k) => cat === 'todos' || k.categoria === cat);
    const tarjeta = (k, recibido) => `<article class="consejo cat-${k.categoria} ${recibido && !k.leido_en ? 'nuevo' : ''}"><span class="cat">${ico(CATEGORIA[k.categoria][1])}${CATEGORIA[k.categoria][0]} · ${esc(recibido ? k.mascota : k.para.join(', '))}</span>
      <h3>${esc(k.titulo)}</h3><p>${esc(k.texto)}</p>
      ${recibido ? `${k.nota ? `<div class="indicacion">«${esc(k.nota)}» — ${esc(sinDemo(k.clinica))}</div>` : `<span class="small muted">De ${esc(sinDemo(k.clinica))} · ${fecha(k.enviado_en)}</span>`}
        <div class="row">${k.util ? chipLibre('♥ Le sirvió', 'acc') : `<button class="btn chico primario" data-a="cons-util" data-id="${k.id}">${ico('corazon')}Me sirvió</button>`}${!k.leido_en ? `<button class="btn chico fantasma" data-a="cons-leido" data-id="${k.id}">Entendido</button>` : ''}</div>` : '<span class="small muted">Biblioteca PetVida, según la especie y la edad de su mascota.</span>'}</article>`;
    return `<div class="pestanas" role="tablist" style="margin-bottom:0">${[['para_ti', `De mi veterinaria (${r.recibidos.filter((x) => !x.leido_en).length} nuevos)`], ['biblioteca', 'Para descubrir']].map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-a="tab" data-clave="consTab" data-k="${k}">${t}</button>`).join('')}</div>
      <div class="chips-scroll">${[['todos', 'Todos', 'estrella'], ...Object.entries(CATEGORIA).map(([k, [t, i]]) => [k, t, i])].map(([k, t, i]) => `<button class="${cat === k ? 'on' : ''}" data-a="tab" data-clave="consCat" data-k="${k}">${ico(i)}${t}</button>`).join('')}</div>
      ${tab === 'para_ti' ? filtra(r.recibidos).map((k) => tarjeta(k, true)).join('') || '<div class="vacio">Su veterinaria todavía no le envió consejos en esta categoría.</div>'
        : filtra(sug).map((k) => tarjeta(k, false)).join('') || '<div class="vacio">Ya leyó todos los consejos de esta categoría.</div>'}`;
  }
});
