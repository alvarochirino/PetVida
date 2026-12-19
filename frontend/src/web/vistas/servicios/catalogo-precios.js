// Web · Servicios · Catálogo y precios, domicilio y urgencias, y ficha pública de la clínica.
Object.assign(CARGAS, {
  catalogo: async () => { const [c, p] = await Promise.all([api('GET', '/api/catalogo'), api('GET', '/api/clinica/perfil')]); S.d.perfil = p.perfil; S.d.catalogo = c.catalogo; }
});

Object.assign(VISTAS, {
  catalogo() {
    const grupo = { reserva: ['hospedaje', 'paseo', 'transporte'], urgencias: ['domicilio', 'ambulancia', 'emergencia'] };
    const enTab = (c, k) => c.tipo === k || (grupo[k] ?? []).includes(c.tipo);
    const t = tabActiva('tabCat', 'producto'), l = S.d.catalogo.filter((c) => enTab(c, t));
    const tabs = [['producto', 'Tienda'], ['plan', 'Planes'], ['analisis', 'Laboratorio'], ['teleconsulta', 'Teleconsulta'], ['reserva', 'Hospedaje y paseos'], ['urgencias', 'Domicilio y urgencias']];
    const periodo = { mensual: '/mes', noche: '/noche', unico: '' };
    return cabecera('Servicios y precios', 'Lo que su clínica ofrece en la app de PetVida. Los precios los fija la clínica y la base los aplica al cobrar.',
        `<button class="btn primario" data-a="cajon" data-k="item" data-tipo="${grupo[t]?.[0] ?? t}">${ico('mas')}Agregar</button>`) + perfilClinica() +
      `<section class="panel">${filtroTabs('tabCat', tabs.map(([k, x]) => [k, x, S.d.catalogo.filter((c) => enTab(c, k)).length]))}
      ${t === 'urgencias' ? '<div class="aviso" style="margin-bottom:12px"><span>Las urgencias (emergencia y ambulancia) se piden desde la app <b>sin pago previo</b>: el precio publicado es la tarifa base que la familia ve como referencia y que caja cobra después de atender. Las visitas a domicilio sí se pagan al reservar.</span></div>' : ''}
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th>Nombre</th><th>Detalle</th><th class="monto">Precio</th><th>Estado</th><th></th></tr></thead><tbody>
      ${l.map((c) => `<tr><td><span class="row">${icoServicio(c.tipo)}<b>${esc(c.nombre)}</b></span></td>
        <td class="small muted">${esc(c.tipo === 'producto' ? `${c.categoria ?? ''} · stock ${c.stock}` : c.tipo === 'plan' ? (c.detalle?.coberturas ?? []).join(' · ') : c.tipo === 'analisis' ? `Muestra: ${c.detalle?.muestra ?? '—'}` : (c.descripcion ?? SERVICIO[c.tipo].nombre))}</td>
        <td class="monto num"><b>${bs(c.precio_centavos)}</b><span class="small muted">${periodo[c.periodo] ?? ''}</span></td><td>${c.activo ? chipLibre('Publicado', 'ok') : chipLibre('Oculto')}</td>
        <td><div class="row"><button class="btn chico" data-a="cajon" data-k="item" data-id="${c.id}" data-tipo="${c.tipo}">Editar</button><button class="btn chico fantasma" data-a="item-activo" data-id="${c.id}" data-k="${c.activo ? '0' : '1'}">${c.activo ? 'Ocultar' : 'Publicar'}</button></div></td></tr>`).join('')}
      </tbody></table>${l.length ? '' : '<div class="vacio">Nada publicado en esta categoría.</div>'}</div></section>`;
  }
});
