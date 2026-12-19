// Web · Servicios · Planes de bienestar y seguro PetVida.
Object.assign(CARGAS, {
  planes: async () => {
    const [o, c] = await Promise.all([api('GET', '/api/ordenes?tipo=plan'), api('GET', '/api/catalogo?tipo=plan')]);
    S.d.cat_plan = c.catalogo; S.d.ordenes_plan = o.ordenes;
  }
});

Object.assign(VISTAS, {
  planes() {
    const l = S.d.ordenes_plan.filter((o) => o.estado !== 'pendiente_pago' && o.estado !== 'cancelada'), cat = S.d.cat_plan;
    const est = l.map((o) => ({ ...o, e: estadoPlan(o) }));
    const activos = est.filter((o) => o.e === 'activa' || o.e === 'por_vencer');
    const mensual = activos.reduce((a, o) => a + Number(o.total_centavos), 0);
    return cabecera('Planes y seguros', 'Afiliaciones mensuales que la familia paga desde la app. Se renuevan con un nuevo pago antes del vencimiento.',
        tiene('admin_clinica') ? `<button class="btn" data-a="nav" data-k="catalogo">${ico('ajustes')}Editar planes</button>` : '') +
      `<div class="kpis"><div class="kpi"><span class="ico c-blue">${ico('escudo')}</span><div><div class="t">Afiliaciones activas</div><div class="v">${activos.length}</div></div></div>
        <div class="kpi"><span class="ico c-orange">${ico('reloj')}</span><div><div class="t">Por vencer (7 días)</div><div class="v">${est.filter((o) => o.e === 'por_vencer').length}</div></div></div>
        <div class="kpi"><span class="ico c-green">${ico('caja')}</span><div><div class="t">Ingreso mensual recurrente</div><div class="v">${bsCorto(mensual)}</div></div></div></div>
      <div class="cols"><section class="panel"><div class="panel-cab"><h2>Afiliaciones</h2></div><div class="tabla-wrap"><table class="tabla"><thead><tr><th>Mascota</th><th>Plan</th><th>Estado</th><th>Vigente hasta</th><th class="monto">Mensual</th></tr></thead><tbody>
        ${est.sort((a, b) => String(a.fin).localeCompare(String(b.fin))).map((o) => `<tr class="click" data-a="ficha" data-id="${o.mascota_id}"><td><span class="row">${avatar(o.mascota, 'chico')}<span><b>${esc(o.mascota)}</b><br><span class="small muted">${esc(o.propietario)}</span></span></span></td>
          <td>${esc(o.items[0]?.nombre)}</td><td>${chip(PLAN, o.e)}</td><td class="num">${fecha(o.fin)}</td><td class="monto num">${bs(o.total_centavos)}</td></tr>`).join('')}
        </tbody></table>${est.length ? '' : '<div class="vacio">Aún no hay afiliaciones.</div>'}</div></section>
      <div class="stack">${cat.map((p) => `<section class="panel"><div class="row-between"><span class="row">${icoServicio('plan')}<h3>${esc(p.nombre)}</h3></span><b class="num">${bs(p.precio_centavos)}<span class="small muted"> /mes</span></b></div>
        <div class="stack" style="gap:6px;margin-top:10px">${(p.detalle?.coberturas ?? []).map((c) => `<div class="cobertura">${ico('check')}${esc(c)}</div>`).join('')}</div>
        <p class="small muted" style="margin-top:8px">${est.filter((o) => o.items[0]?.catalogo_id === p.id && (o.e === 'activa' || o.e === 'por_vencer')).length} afiliaciones activas${p.activo ? '' : ' · oculto en la app'}</p></section>`).join('') || '<div class="vacio">Sin planes publicados.</div>'}</div></div>`;
  }
});
