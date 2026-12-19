// Web · Clínica · Caja: cobros del día, QR, efectivo y conciliación.
Object.assign(CARGAS, {
  caja: async () => {
    S.d.cajaFecha ??= hoy();
    const [p, pac] = await Promise.all([api('GET', '/api/pagos?fecha=' + S.d.cajaFecha), S.d.cajaPacientes ? null : api('GET', '/api/pacientes')]);
    S.d.caja = p; if (pac) S.d.cajaPacientes = pac.pacientes;
    if (S.d.qr) { const q = p.pagos.find((x) => x.id === S.d.qr.id); if (q) Object.assign(S.d.qr, { estado: q.estado, referencia: q.referencia_proveedor }); }
  }
});

Object.assign(VISTAS, {
  caja() {
    const d = S.d.caja, q = S.d.qr, f = S.d.cajaFecha, conc = tiene('admin_clinica', 'finanzas');
    const medio = S.d.medio ?? 'qr';
    const izq = q ? vQR(q) : `<section class="panel"><h2 style="margin-bottom:14px">Nuevo cobro en mostrador</h2><form class="stack" data-f="cobro">
        <label class="campo">Concepto<input name="concepto" list="conceptos" required minlength="2" maxlength="200" value="${esc(S.d.cobroPre?.concepto ?? '')}" placeholder="Consulta, vacuna, baño…"></label>
        <datalist id="conceptos"><option value="Consulta general"><option value="Vacuna séxtuple"><option value="Triple felina"><option value="Antirrábica"><option value="Baño y corte"><option value="Desparasitación"></datalist>
        <div class="form-grid"><label class="campo">Monto (Bs)<input name="monto" type="number" min="0.5" step="0.5" required inputmode="decimal" value="${esc(S.d.cobroPre?.monto ?? '')}"></label>
        <label class="campo">Paciente (opcional)<select name="mascota_id"><option value="">—</option>${(S.d.cajaPacientes ?? []).map((p) => `<option value="${p.id}" ${S.d.cobroPre?.mascota_id === p.id ? 'selected' : ''}>${esc(p.nombre)} · ${esc(p.propietario)}</option>`).join('')}</select></label></div>
        <div class="campo" style="font-size:13px;font-weight:700;color:var(--muted)">Medio de pago
          <div class="segmentos" role="radiogroup">${['qr', 'efectivo', 'tarjeta'].map((k) => `<button type="button" role="radio" aria-checked="${medio === k}" class="${medio === k ? 'on' : ''}" data-a="medio" data-k="${k}">${MEDIO[k]}</button>`).join('')}</div></div>
        <button class="btn primario">${medio === 'qr' ? 'Generar cobro QR' : 'Registrar cobro'}</button>
        <p class="small muted">El cobro QR queda pendiente hasta que el banco envía su aviso firmado. Una captura de pantalla del cliente no confirma un pago.</p></form></section>`;
    const app = d.pagos.filter((p) => p.origen === 'app' && ['confirmado', 'conciliado'].includes(p.estado)).reduce((a, p) => a + p.monto_centavos, 0);
    return cabecera('Ventas y caja', esc(capital(diaLargo(f))), `<input type="date" class="buscar" style="width:auto" data-cambio="caja-fecha" value="${f}" max="${hoy()}" aria-label="Fecha de caja">`) +
      `<div class="kpis"><div class="kpi"><span class="ico c-green">${ico('caja')}</span><div><div class="t">Cobrado</div><div class="v">${bs(d.totales.cobrado_centavos)}</div><span class="d">${bs(app)} desde la app</span></div></div>
        <div class="kpi"><span class="ico c-orange">${ico('reloj')}</span><div><div class="t">Esperando confirmación</div><div class="v">${bs(d.totales.pendiente_centavos)}</div><span class="d">QR y pagos en línea</span></div></div>
        <div class="kpi"><span class="ico c-blue">${ico('check')}</span><div><div class="t">Conciliados</div><div class="v">${d.pagos.filter((p) => p.estado === 'conciliado').length} / ${d.pagos.filter((p) => ['confirmado', 'conciliado'].includes(p.estado)).length}</div><span class="d">contra el extracto del banco</span></div></div></div>
      <div class="cols"><section class="panel"><div class="panel-cab"><h2>Movimientos</h2><span class="small muted">${d.pagos.length} registros</span></div>
        <div class="tabla-wrap"><table class="tabla"><thead><tr><th>Hora</th><th>Concepto</th><th>Medio</th><th>Estado</th><th class="monto">Monto</th><th></th></tr></thead><tbody>
        ${d.pagos.map((p) => `<tr><td class="num">${hora(p.creado_en)}</td><td>${esc(p.concepto)}${p.origen === 'app' ? ' ' + chipLibre('App', 'info') : ''}${p.referencia_proveedor ? `<br><span class="mono small muted">${esc(p.referencia_proveedor)}</span>` : ''}</td><td>${MEDIO[p.medio] ?? p.medio}</td><td>${chip(PAGO, p.estado)}</td>
          <td class="monto num"><b>${bs(p.monto_centavos)}</b></td><td>${p.estado === 'confirmado' && conc ? `<button class="btn chico" data-a="conciliar" data-id="${p.id}">Conciliar</button>` : ''}${p.estado === 'pendiente' && p.origen !== 'app' ? `<button class="btn chico" data-a="ver-qr" data-id="${p.id}">Ver QR</button>` : ''}</td></tr>`).join('')}
        </tbody></table>${d.pagos.length ? '' : '<div class="vacio">Sin movimientos en esta fecha.</div>'}</div></section>${izq}</div>`;
  }
});
