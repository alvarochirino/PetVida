// Móvil · Tienda.
Object.assign(CARGAS, {
  tienda_app: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarCatalogo()]); S.d.catalogoApp = (await api('GET', '/api/app/catalogo')).catalogo; }
});

Object.assign(APP_LISTO, {
  tienda_app: () => S.d.catalogoApp
});

Object.assign(APP, {
  tienda_app() {
    const cat = S.d.catTienda ?? 'Todos', q = (S.d.buscarTienda ?? '').toLowerCase();
    const clinicas = [...new Map((S.d.catalogoApp ?? []).filter((c) => c.tipo === 'producto').map((c) => [c.clinica_id, c.clinica])).entries()];
    const cl = S.d.carrito?.clinica_id ?? S.d.tiendaClinica ?? clinicas[0]?.[0];
    const prods = (S.d.catalogoApp ?? []).filter((c) => c.tipo === 'producto' && c.clinica_id === cl && (cat === 'Todos' || c.categoria === cat) && (!q || c.nombre.toLowerCase().includes(q)));
    const cats = ['Todos', 'Alimentos', 'Juguetes', 'Medicamentos', 'Higiene', 'Accesorios'];
    const enCarrito = (id) => S.d.carrito?.items?.[id] ?? 0;
    return `<div class="buscador">${ico('buscar')}<input class="buscar" id="buscar-tienda" placeholder="Buscar productos…" value="${esc(S.d.buscarTienda ?? '')}" data-buscar-tienda aria-label="Buscar productos"></div>
      ${clinicas.length > 1 ? `<label class="campo">Tienda de<select data-cambio="tienda-clinica" ${S.d.carrito ? 'disabled' : ''}>${clinicas.map(([id, n]) => `<option value="${id}" ${id === cl ? 'selected' : ''}>${esc(sinDemo(n))}</option>`).join('')}</select></label>` : ''}
      <div class="chips-scroll">${cats.map((c) => `<button class="${cat === c ? 'on' : ''}" data-a="tienda-cat" data-k="${c}">${c}</button>`).join('')}</div>
      <div class="tarjeta" style="padding-block:4px">${prods.map((p) => `<div class="producto"><span class="foto">${ico(iconoProducto(p.categoria))}</span><div><b>${esc(p.nombre)}</b><br><span class="small muted">${esc(p.categoria ?? '')}</span><br><b class="num">${bs(p.precio_centavos)}</b>${p.disponible === false ? ' ' + chipLibre('Agotado', 'bad') : ''}</div>
        ${enCarrito(p.id) ? `<span class="cantidad"><button data-a="carrito-menos" data-id="${p.id}" aria-label="Quitar uno">−</button><b class="num">${enCarrito(p.id)}</b><button data-a="carrito-mas" data-id="${p.id}" aria-label="Agregar uno">+</button></span>`
          : `<button class="carrito-btn" data-a="carrito-mas" data-id="${p.id}" ${p.disponible === false ? 'disabled' : ''} aria-label="Agregar ${esc(p.nombre)}">${ico('carrito')}</button>`}</div>`).join('') || '<div class="vacio">Sin productos en esta categoría.</div>'}</div>
      ${S.d.carrito ? `<button class="btn primario ancho" data-a="app-ir" data-k="carrito">${ico('carrito')}Ver carrito · ${bs(totalCarrito())}</button>` : ''}`;
  }
});
