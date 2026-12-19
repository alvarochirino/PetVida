// Web · Servicios · Tienda con entrega: pedidos e inventario.
Object.assign(CARGAS, {
  tienda: async () => {
    const [o, c] = await Promise.all([api('GET', '/api/ordenes?tipo=producto'), api('GET', '/api/catalogo?tipo=producto')]);
    S.d.cat_producto = c.catalogo; S.d.ordenes_producto = o.ordenes;
  }
});

Object.assign(VISTAS, {
  tienda() {
    const t = tabActiva('tabTienda', 'pedidos'), l = S.d.ordenes_producto, cat = S.d.cat_producto;
    const porDespachar = l.filter((o) => ['pagado', 'preparando', 'en_camino', 'listo_retiro'].includes(o.estado));
    const bajo = cat.filter((p) => p.activo && p.stock <= 3).length;
    const vendido = l.filter((o) => !['pendiente_pago', 'cancelada'].includes(o.estado)).reduce((a, o) => a + Number(o.total_centavos), 0);
    let c;
    if (t === 'inventario') c = `<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Producto</th><th>Categoría</th><th class="monto">Precio</th><th class="monto">Stock</th><th>Estado</th>${tiene('admin_clinica') ? '<th>Ajustar stock</th>' : ''}</tr></thead><tbody>
      ${cat.map((p) => `<tr><td><span class="row"><span class="servicio-ico si-tienda">${ico(iconoProducto(p.categoria))}</span><b>${esc(p.nombre)}</b></span></td><td>${esc(p.categoria ?? '—')}</td><td class="monto num">${bs(p.precio_centavos)}</td>
        <td class="monto num"><b>${p.stock}</b> ${p.stock <= 3 ? chipLibre(p.stock ? 'Bajo' : 'Agotado', p.stock ? 'warn' : 'bad') : ''}</td><td>${p.activo ? chipLibre('En venta', 'ok') : chipLibre('Oculto')}</td>
        ${tiene('admin_clinica') ? `<td><form class="row" data-f="stock" data-id="${p.id}"><input class="buscar" style="width:90px;min-height:32px" type="number" min="0" name="stock" value="${p.stock}" aria-label="Stock de ${esc(p.nombre)}"><button class="btn chico">Guardar</button></form></td>` : ''}</tr>`).join('')}
      </tbody></table>${cat.length ? '' : '<div class="vacio">Sin productos. Agréguelos en Servicios y precios.</div>'}</div>`;
    else {
      const lista = t === 'pedidos' ? porDespachar : l.filter((o) => !porDespachar.includes(o));
      c = `<div class="lista">${lista.length ? lista.map((o) => `<div class="item">${icoServicio('producto')}<div class="grow"><b>${esc(o.propietario)}</b> <span class="small muted">· ${fechaHora(o.creado_en)} · <span class="num">${esc(o.telefono ?? '')}</span></span><br>
        <span class="small">${o.items.map((i) => `${i.cantidad} × ${esc(i.nombre)}`).join(' · ')}</span><br>
        <span class="small muted">${o.entrega === 'delivery' ? `Delivery a ${esc(o.direccion)}` : 'Retira en la clínica'} · <b>${bs(o.total_centavos)}</b> ${pagoOrden(o)}</span></div>${chip(ORDEN, o.estado)}${botonesOrden(o)}</div>`).join('') : '<div class="vacio">No hay pedidos en esta lista.</div>'}</div>`;
    }
    return cabecera('Tienda e inventario', 'Pedidos pagados desde la app, con delivery o retiro. El stock se reserva al comprar y vuelve si el pedido se cancela.',
        tiene('admin_clinica') ? `<button class="btn" data-a="cajon" data-k="item" data-tipo="producto">${ico('mas')}Nuevo producto</button>` : '') +
      `<div class="kpis"><div class="kpi"><span class="ico c-orange">${ico('camion')}</span><div><div class="t">Pedidos por despachar</div><div class="v">${porDespachar.length}</div></div></div>
        <div class="kpi"><span class="ico c-green">${ico('caja')}</span><div><div class="t">Ventas de la tienda</div><div class="v">${bsCorto(vendido)}</div></div></div>
        <div class="kpi"><span class="ico c-purple">${ico('caja2')}</span><div><div class="t">Productos con stock bajo</div><div class="v">${bajo}</div></div></div></div>
      <section class="panel">${filtroTabs('tabTienda', [['pedidos', 'Por despachar', porDespachar.length], ['historial', 'Historial'], ['inventario', 'Inventario', cat.length]])}${c}</section>`;
  }
});
