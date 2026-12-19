// Web · Cajones del cuidado integral: unidad de ambulancia, tratamientos, traspasos, reclamos y consejos.
Object.assign(CAJONES, {
  unidad: (c) => { const o = S.d.ordenes_urg.find((x) => x.id === c.id);
    return `<p class="muted">${esc(o.mascota)} · ${esc(o.direccion ?? '')}</p><form class="stack" data-f="unidad" data-id="${o.id}">
      <label class="campo">Unidad y chofer<input name="unidad" required maxlength="120" placeholder="Unidad 1 · chofer Juan Pérez" autofocus></label>
      <label class="campo">Llegada estimada (minutos)<input name="eta" type="number" min="1" max="240" value="15"></label>
      <div class="aviso"><span>La familia recibe un aviso con la unidad y el tiempo estimado, y lo ve en su app.</span></div><button class="btn primario">${ico('ambulancia')}Asignar y avisar</button></form>`; },
  tratamiento: (c) => { const t = tratPorId(c.id), p = progresoTrat(t), clin = t.propio && tiene(...CLINICO) && !soporte() && t.estado === 'activo';
    return `<div class="row">${carita(t.especie, t.mascota)}<div><b style="font-size:17px">${esc(t.mascota)}</b><br><span class="small muted">${esc(t.diagnostico)}</span></div></div>${p.html}
      ${t.indicaciones ? `<div class="indicacion">${esc(t.indicaciones)}</div>` : ''}
      <div>${t.dosis.map((d) => { const e = estadoDosis(d); return `<div class="dosis ${['aplicada', 'omitida'].includes(e) ? 'hecha' : ''} ${e === 'vencida' ? 'vencida' : ''}"><span class="cuando">${esc(capital(diaCorto(diaDe(d.programada_para))).replace(/ de \w+$/, ''))} ${hora(d.programada_para)}</span>
        <span><b>${esc(d.medicamento)}</b> ${esc(d.dosis)}${d.via ? ` <span class="small muted">· ${esc(d.via)}</span>` : ''}<br><span class="small muted">${ico(LUGAR[d.lugar][1])} ${LUGAR[d.lugar][0]}${d.registrado_por ? ` · ${esc(d.registrado_por)} ${fechaHora(d.registrado_en)}` : ''}${d.nota ? ` · “${esc(d.nota)}”` : ''}</span></span>
        <span class="row">${chip(DOSIS, e)}${clin && d.estado === 'programada' ? `<button class="btn chico primario" data-a="dosis" data-id="${d.id}" data-k="aplicada">Aplicada</button><button class="btn chico fantasma" data-a="dosis" data-id="${d.id}" data-k="omitida">Omitir</button>` : ''}</span></div>`; }).join('')}</div>
      ${clin ? `<div class="row"><button class="btn" data-a="trat-cerrar" data-id="${t.id}" data-k="finalizado">${ico('check')}Dar por finalizado</button><button class="btn peligro" data-a="trat-cerrar" data-id="${t.id}" data-k="suspendido">Suspender</button></div>` : ''}`; },
  'nuevo-tratamiento': (c) => {
    const pac = S.d.tratPacientes ?? [], fija = c.id ? S.d.ficha?.mascota : null, n = c.filas ?? 2;
    return `<form class="stack" data-f="tratamiento">${fija ? `<input type="hidden" name="mascota_id" value="${fija.id}"><div class="row">${carita(fija.especie, fija.nombre)}<b>${esc(fija.nombre)}</b></div>`
        : `<label class="campo">Paciente<select name="mascota_id" required><option value="">Elija…</option>${pac.filter((p) => p.estado !== 'trasladado').map((p) => `<option value="${p.id}">${esc(p.nombre)} · ${esc(p.propietario)}</option>`).join('')}</select></label>`}
      <label class="campo">Diagnóstico<input name="diagnostico" required minlength="2" maxlength="300" placeholder="Otitis externa bacteriana"></label>
      <label class="campo">Indicaciones para la familia<textarea name="indicaciones" maxlength="2000" placeholder="Reposo, alimentación, señales de alarma…"></textarea></label>
      <span class="eyebrow">Medicamentos y sesiones</span>${Array.from({ length: n }, (_, i) => filaMed(i)).join('')}<input type="hidden" name="n" value="${n}">
      <div class="row"><button type="button" class="btn chico fantasma" data-a="mas-meds">${ico('mas')}Agregar otro</button></div>
      <div class="aviso"><span>PetVida genera cada dosis y programa un recordatorio por SMS o WhatsApp para las que se dan en casa. Las alergias registradas en la ficha siguen bajo su criterio clínico.</span></div>
      <button class="btn primario">Indicar tratamiento</button></form>`;
  },
  'rechazar-traspaso': (c) => `<form class="stack" data-f="rechazar-traspaso" data-id="${c.id}"><label class="campo">Motivo para la familia<textarea name="nota" maxlength="500" required placeholder="Por ahora no tenemos cupo para nuevos pacientes felinos." autofocus></textarea></label><button class="btn peligro">Rechazar solicitud</button></form>`,
  reclamo: (c) => { const p = polizaPorId(c.id);
    return `<div class="poliza-card"><b>${esc(p.aseguradora)}</b><span class="numero">${esc(p.numero)}</span><span class="small">${esc(p.mascota ?? S.d.ficha?.mascota?.nombre ?? '')} · ${TIPO_POLIZA[p.tipo]}</span></div>
      <div class="cubre si">${ico('check')}Cubre hoy en ${esc(p.cobertura.departamento ?? '')} · disponible ${bs(p.cobertura.disponible_centavos)} · deducible ${bs(p.cobertura.deducible_centavos)}</div>
      <form class="stack" data-f="reclamo" data-id="${p.id}"><label class="campo">Atención realizada<input name="descripcion" required minlength="3" maxlength="500" placeholder="Atención de emergencia por golpe de calor, hidratación" autofocus></label>
        <label class="campo">Monto a reclamar (Bs)<input name="monto" type="number" min="1" step="0.5" required></label>
        <p class="small muted">Envíe la factura y el informe a la aseguradora por su canal habitual; aquí queda el seguimiento y el saldo de la póliza.</p><button class="btn primario">Presentar reclamo</button></form>`; },
  'reclamo-estado': (c) => `<form class="stack" data-f="reclamo-estado" data-id="${c.id}"><div class="segmentos" role="radiogroup"><label class="check" style="padding:6px 10px"><input type="radio" name="estado" value="autorizado" checked> Autorizado</label><label class="check" style="padding:6px 10px"><input type="radio" name="estado" value="rechazado"> Rechazado</label></div>
    <label class="campo">N.º de autorización de la aseguradora<input name="autorizacion" maxlength="60" placeholder="AUT-00000"><span class="ayuda">Obligatorio si fue autorizado.</span></label>
    <label class="campo">Nota<input name="nota" maxlength="300" placeholder="Reembolso en 5 días hábiles"></label><button class="btn primario">Guardar respuesta</button></form>`,
  'enviar-consejo': (c) => { const k = S.d.consejos_lib.find((x) => x.id === c.id), pac = (S.d.consejosPac ?? []).filter((p) => p.estado !== 'trasladado' && (!k.especie || p.especie === k.especie));
    return `<article class="consejo cat-${k.categoria}"><span class="cat">${ico(CATEGORIA[k.categoria][1])}${CATEGORIA[k.categoria][0]}</span><h3>${esc(k.titulo)}</h3><p>${esc(k.texto)}</p></article>
      <form class="stack" data-f="enviar-consejo" data-id="${k.id}"><span class="eyebrow">¿A quién?</span>
        <label class="check"><input type="radio" name="destino" value="uno" checked> A un paciente</label><select class="buscar" name="mascota">${pac.map((p) => `<option value="${p.id}">${esc(p.nombre)} · ${esc(p.propietario)}</option>`).join('')}</select>
        ${k.especie ? `<label class="check"><input type="radio" name="destino" value="especie"> A todos los ${k.especie === 'felino' ? 'gatos' : k.especie === 'canino' ? 'perros' : 'pacientes de esa especie'} (${pac.length})</label>` : `<label class="check"><input type="radio" name="destino" value="todos"> A todos los pacientes activos</label>`}
        <label class="campo">Nota personal (opcional)<input name="nota" maxlength="300" placeholder="Esta semana se esperan 38 °C."></label>
        <div class="aviso"><span>Llega a la app de la familia. El SMS sólo se envía en los mensajes personales o a quienes aceptaron campañas. No se repite el mismo consejo a una mascota en 30 días.</span></div>
        <button class="btn primario">${ico('compartir')}Enviar consejo</button></form>`; },
  'nuevo-consejo': () => `<form class="stack" data-f="nuevo-consejo"><div class="form-grid"><label class="campo">Categoría<select name="categoria">${Object.entries(CATEGORIA).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label class="campo">Especie<select name="especie"><option value="">Todas</option>${Object.entries(ESPECIE).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label class="campo">Etapa<select name="etapa"><option value="">Todas</option>${Object.entries(ETAPA).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label></div>
    <label class="campo">Título<input name="titulo" required minlength="3" maxlength="120" autofocus></label><label class="campo">Consejo<textarea name="texto" required minlength="10" maxlength="1200"></textarea></label>
    <button class="btn primario">Guardar en la biblioteca de la clínica</button></form>`
});
