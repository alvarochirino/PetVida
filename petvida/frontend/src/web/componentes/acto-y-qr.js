// Web · Componentes: tarjeta de acto clínico (firmado o borrador) y cobro QR.
function vActo(a) {
  const c = a.contenido || {};
  const campos = CAMPOS_ACTO.filter(([k]) => c[k]).map(([k, t]) => `<dt>${t}</dt><dd>${esc(c[k])}</dd>`).join('') +
    Object.entries(c).filter(([k]) => !CAMPOS_ACTO.some(([x]) => x === k)).map(([k, v]) => `<dt>${esc(capital(k))}</dt><dd>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</dd>`).join('');
  const firmado = !!a.firmado_en;
  const acciones = !a.propio || !tiene(...CLINICO) ? '' : firmado
    ? `<button class="btn chico" data-a="cajon" data-k="adenda" data-id="${a.id}">Agregar adenda</button><button class="btn chico fantasma" data-a="editar-firmado" data-id="${a.id}" title="Muestra que un acto firmado no se modifica">Editar</button>`
    : `<button class="btn chico" data-a="cajon" data-k="acto" data-id="${a.id}">Editar borrador</button>${tiene('veterinario') ? `<button class="btn chico primario" data-a="cajon" data-k="firmar" data-id="${a.id}">Firmar</button>` : '<span class="small muted">Lo firma un veterinario</span>'}`;
  return `<article class="acto ${firmado ? '' : 'borrador'} ${a.propio ? '' : 'ajeno'}">
    <div class="row-between"><div class="row"><span class="chip info">${esc(TIPO_ACTO[a.tipo])}</span><b>${esc(a.motivo)}</b></div>
      ${firmado ? chipLibre(`Firmado ${fechaHora(a.firmado_en)}`, 'ok') : chipLibre('Borrador sin firmar', 'warn')}</div>
    <div class="small muted">${fechaHora(a.creado_en)} · ${esc(a.autor ?? '')}${a.propio ? '' : ` · <b>${esc(a.clinica)}</b> · visible por autorización del propietario`}</div>
    ${campos ? `<dl>${campos}</dl>` : ''}
    ${a.indicaciones_propietario ? `<div class="indicacion"><span class="eyebrow">Indicaciones para el propietario</span><br>${esc(a.indicaciones_propietario)}</div>` : ''}
    ${a.adendas?.length ? a.adendas.map((d) => `<div class="adenda"><span class="small muted">Adenda · ${fechaHora(d.en)}</span><br>${esc(d.texto)}</div>`).join('') : ''}
    ${acciones ? `<div class="row">${acciones}</div>` : ''}</article>`;
}

function vQR(q) {
  const paso = q.estado === 'pendiente' ? 2 : 3;
  const pasos = [['Cobro creado', `Ref. ${q.id.slice(0, 8)}`], ['QR para el cliente', 'Paga desde su banco'], ['Aviso del banco', q.estado === 'pendiente' ? 'Esperando…' : PAGO[q.estado]?.[0]]];
  return `<section class="panel stack"><div class="row-between"><h2>Cobro por QR</h2>${chip(PAGO, q.estado)}</div>
    <div class="pasos">${pasos.map(([t, s], i) => `<div class="paso ${i + 1 < paso || q.estado === 'confirmado' ? 'hecho' : i + 1 === paso ? 'actual' : ''}"><b>${t}</b>${esc(s)}</div>`).join('')}</div>
    <div class="qr-caja"><canvas class="qr" width="29" height="29" data-qr="${esc(q.id)}" aria-label="Código QR de demostración"></canvas>
      <div class="stack" style="gap:6px"><span class="eyebrow">${esc(q.concepto)}</span><span class="reloj">${bs(q.monto)}</span>
        ${q.estado === 'pendiente' ? `<span class="small">Vence en <b class="num" data-cuenta="${q.vence}">--:--</b></span>` : ''}
        ${q.referencia ? `<span class="small">Referencia del banco <span class="mono">${esc(q.referencia)}</span></span>` : ''}
        <span class="small muted">En producción la imagen la genera el banco con la referencia <span class="mono">${esc(q.id.slice(0, 8))}…</span>; ésta es ilustrativa.</span></div></div>
    ${q.estado === 'pendiente' ? `<div class="aviso warn">Esperando el aviso firmado del banco. La pantalla se actualiza sola.</div>
      <div class="row">${S.salud?.demo ? '<button class="btn demo" data-a="aviso-banco">Simular aviso del banco</button>' : ''}<button class="btn" data-a="cerrar-qr">Volver al formulario</button></div>`
      : q.estado === 'confirmado' ? `<div class="aviso ok"><strong>Pago confirmado por el banco.</strong>&nbsp;Ya cuenta en la caja del día.</div><div class="row"><button class="btn primario" data-a="cerrar-qr">Nuevo cobro</button></div>`
      : `<div class="aviso bad">El cobro venció sin aviso del banco. Genere uno nuevo.</div><div class="row"><button class="btn primario" data-a="cerrar-qr">Nuevo cobro</button></div>`}</section>`;
}
