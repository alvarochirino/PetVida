// Compartido · Cajón «Mensajes enviados» del modo demostración.
Object.assign(CAJONES, {
  bandeja: (c) => `<p class="muted">${S.modo === 'servidor' ? 'El notificador del servidor está en modo «log»: estos mensajes se habrían enviado por SMS o WhatsApp.' : 'Mensajes que la simulación habría enviado por SMS o WhatsApp.'} En producción se configura la pasarela de mensajería.</p>
    <div class="lista">${(c.mensajes ?? []).length ? c.mensajes.map((x) => `<div class="item"><div class="grow"><div class="row"><span class="chip ${x.tipo === 'otp' ? 'demo' : x.tipo === 'urgencia' ? 'bad' : x.tipo === 'consejo' ? 'acc' : 'info'}">${({ otp: 'Código de ingreso', urgencia: 'Urgencia', consejo: 'Consejo', traspaso: 'Traspaso', servicio: 'Servicio' })[x.tipo] ?? 'Recordatorio'}</span><span class="small num">${esc(x.telefono)}</span><span class="small muted num">${x.en ? hora(x.en) : ''}</span></div><p style="margin-top:4px">${esc(x.mensaje)}</p></div></div>`).join('') : '<div class="vacio">Todavía no se envió ningún mensaje. Pida un código desde «Dueños de mascotas».</div>'}</div>
    <button class="btn" data-a="bandeja">Actualizar</button>`
});
