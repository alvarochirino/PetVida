// Móvil · Carrito y entrega.
Object.assign(CARGAS, {
  carrito: async () => { await cargarCatalogo(); }
});

Object.assign(APP_LISTO, {
  carrito: () => S.d.catalogoApp
});

Object.assign(APP, {
  carrito() {
    const c = S.d.carrito;
    if (!c) return `<div class="vacio">Su carrito está vacío.</div><button class="btn ancho" data-a="app-ir" data-k="tienda_app">Ir a la tienda</button>`;
    const items = Object.entries(c.items).map(([id, n]) => ({ p: S.d.catalogoApp.find((x) => x.id === id), n })).filter((x) => x.p);
    return `<div class="tarjeta" style="padding-block:4px">${items.map(({ p, n }) => `<div class="producto"><span class="foto">${ico(iconoProducto(p.categoria))}</span><div><b>${esc(p.nombre)}</b><br><span class="small muted num">${bs(p.precio_centavos)} c/u</span></div>
        <span class="cantidad"><button data-a="carrito-menos" data-id="${p.id}" aria-label="Quitar uno">−</button><b class="num">${n}</b><button data-a="carrito-mas" data-id="${p.id}" aria-label="Agregar uno">+</button></span></div>`).join('')}</div>
      <span class="eyebrow">Entrega</span>
      <div class="segmentos" role="radiogroup"><button class="${c.entrega === 'delivery' ? 'on' : ''}" data-a="entrega" data-k="delivery">${ico('camion')} Delivery</button><button class="${c.entrega === 'retiro' ? 'on' : ''}" data-a="entrega" data-k="retiro">${ico('casa')} Retiro en la clínica</button></div>
      ${c.entrega === 'delivery' ? `<label class="campo">Dirección de entrega<input id="carrito-dir" value="${esc(c.direccion ?? '')}" placeholder="Calle, número y referencia"></label>` : `<span class="small muted">Retire en ${esc(sinDemo(items[0]?.p.clinica ?? ''))} cuando le avisemos que está listo.</span>`}
      <div class="recibo"><div class="fila"><span>Total</span><b class="num">${bs(totalCarrito())}</b></div></div>
      <button class="btn primario ancho" data-a="carrito-pagar">Comprar y pagar</button>`;
  }
});
