// Móvil · Pago (QR, tarjeta o billetera).
Object.assign(CARGAS, {
  pago: async () => {}
});

Object.assign(APP_LISTO, {
  pago: () => S.d.checkout || S.d.pago
});

Object.assign(APP, {
  pago() {
    const k = S.d.checkout, p = S.d.pago;
    const medios = [['tarjeta', 'Tarjeta', 'caja'], ['qr', 'QR', 'qr'], ['transferencia', 'Transferencia', 'banco'], ['billetera', 'Billetera móvil', 'movil']];
    const paso = !p ? 0 : p.estado === 'pendiente_pago' ? 2 : 5;
    const flujo = [['movil', 'Usted paga'], ['candado', 'Pasarela segura'], ['check', 'Confirmación automática'], ['inicio', 'Registro en la veterinaria'], ['documento', 'Comprobante digital']];
    const flujoHtml = `<div class="flujo-pago">${flujo.map(([i, t], n) => `<div class="${n < paso ? 'hecho' : ''}"><span class="c">${ico(i)}</span>${t}</div>`).join('')}</div>`;
    if (!p) return `<div class="tarjeta"><div class="row">${icoServicio(k.tipo)}<div class="grow"><b>${esc(k.titulo)}</b><br><span class="small muted">${esc(k.detalle ?? '')}</span></div></div>
        <div class="recibo">${k.items.map((i) => `<div class="fila"><span>${i.cantidad > 1 ? `${i.cantidad} × ` : ''}${esc(i.nombre)}</span><span class="num">${bs(i.precio * i.cantidad)}</span></div>`).join('')}<div class="fila"><b>Total</b><b class="num">${bs(k.total)}</b></div></div></div>
      <span class="eyebrow">Método de pago</span>
      <div class="medios" role="radiogroup">${medios.map(([m, t, i]) => `<button role="radio" aria-checked="${k.medio === m}" class="${k.medio === m ? 'on' : ''}" data-a="medio-app" data-k="${m}">${ico(i)}${t}</button>`).join('')}</div>
      <span class="small muted">${k.medio === 'tarjeta' ? 'Débito o crédito. Ingresará los datos en la página segura del banco, no en PetVida.' : k.medio === 'qr' ? 'Pague escaneando el QR con la app de su banco.' : k.medio === 'billetera' ? 'Pague desde su billetera móvil; recibirá la solicitud en su teléfono.' : 'Transfiera con la referencia que le daremos.'}</span>
      ${flujoHtml}
      <button class="btn primario ancho" data-a="confirmar-pago">${ico('candado')}Pagar ${bs(k.total)}</button>`;
    if (p.estado === 'pendiente_pago') return `<div class="tarjeta" style="align-items:center;text-align:center"><span class="eyebrow">${MEDIO[p.medio]}</span><span class="reloj">${bs(p.total)}</span>
        ${p.medio === 'qr' ? `<canvas class="qr" width="29" height="29" data-qr="${esc(p.pagoId)}" aria-label="Código QR de pago (ilustrativo)"></canvas>` : ''}
        <span class="small">Esperando la confirmación de la pasarela · vence en <b class="num" data-cuenta="${p.vence}">--:--</b></span>
        <span class="small muted">Referencia <span class="mono">${esc(p.pagoId.slice(0, 8))}</span></span></div>
      ${flujoHtml}
      <div class="aviso warn"><span>La compra se confirma sólo con el aviso firmado de la pasarela. Puede cerrar esta pantalla: le avisaremos.</span></div>
      ${S.salud?.demo ? '<button class="btn demo ancho" data-a="simular-pasarela">Simular confirmación de la pasarela</button>' : ''}
      <button class="btn ancho" data-a="cancelar-orden" data-id="${p.ordenId}">Cancelar la compra</button>`;
    const o = p.orden;
    return `<div class="tarjeta" style="align-items:center;text-align:center"><span class="servicio-ico si-ok" style="width:56px;height:56px;border-radius:50%">${ico('check')}</span><h2>¡Pago confirmado!</h2><span class="small muted">${esc({ teleconsulta: 'Su teleconsulta está agendada.', plan: 'Su mascota ya está afiliada.', analisis: 'Lleve a su mascota a la clínica para tomar la muestra.', producto: 'Su pedido está en preparación.' }[k.tipo] ?? 'La clínica confirmará la disponibilidad.')}</span></div>
      ${flujoHtml}
      <div class="recibo"><b>Comprobante digital</b><div class="fila"><span>Clínica</span><span>${esc(sinDemo(o?.clinica ?? ''))}</span></div>
        ${(o?.items ?? []).map((i) => `<div class="fila"><span>${i.cantidad > 1 ? `${i.cantidad} × ` : ''}${esc(i.nombre)}</span><span class="num">${bs(i.precio_centavos * i.cantidad)}</span></div>`).join('')}
        <div class="fila"><span>Medio</span><span>${MEDIO[p.medio]}</span></div><div class="fila"><span>Referencia</span><span class="mono">${esc(o?.pago?.referencia ?? '')}</span></div>
        <div class="fila"><span>Fecha</span><span class="num">${fechaHora(new Date())}</span></div><div class="fila"><b>Total pagado</b><b class="num">${bs(p.total)}</b></div></div>
      ${o?.datos?.sala ? `<a class="btn primario ancho" href="${esc(o.datos.sala)}" target="_blank" rel="noopener">${ico('video')}Entrar a la videollamada a las ${hora(o.inicio)}</a>` : ''}
      <button class="btn ancho" data-a="app-ir" data-k="actividad">Ver mis pedidos y reservas</button>`;
  }
});
