// Web · Cajones: acto clínico, firma y adenda.
Object.assign(CAJONES, {
  acto: (c) => {
    const m = S.d.ficha.mascota, a = c.id ? S.d.ficha.actos.find((x) => x.id === c.id) : null, k = a?.contenido ?? {};
    return `<p class="muted">${esc(m.nombre)} · ${esc(ESPECIE[m.especie])}${m.alergias ? ` · <b style="color:var(--bad)">Alergia: ${esc(m.alergias)}</b>` : ''}</p>
      <form class="stack" data-f="acto" data-id="${a?.id ?? ''}"><div class="form-grid"><label class="campo">Tipo<select name="tipo" ${a ? 'disabled' : ''}>${Object.entries(TIPO_ACTO).map(([x, t]) => `<option value="${x}" ${(a?.tipo ?? 'consulta') === x ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="campo">Motivo<input name="motivo" required minlength="2" value="${esc(a?.motivo ?? '')}" autofocus></label></div>
        ${CAMPOS_ACTO.map(([x, t]) => `<label class="campo">${t}<textarea name="${x}">${esc(k[x] ?? '')}</textarea></label>`).join('')}
        <label class="campo">Indicaciones para el propietario<textarea name="indicaciones">${esc(a?.indicaciones_propietario ?? '')}</textarea><span class="ayuda">Aparecen en la app del propietario cuando el acto se firma.</span></label>
        <button class="btn primario">${a ? 'Guardar borrador' : 'Guardar como borrador'}</button><p class="small muted">Un borrador se puede corregir. Al firmarlo queda cerrado.</p></form>`;
  },
  firmar: (c) => {
    const a = S.d.ficha.actos.find((x) => x.id === c.id);
    return `<div class="acto"><b>${esc(a.motivo)}</b><span class="small muted">${fechaHora(a.creado_en)} · ${esc(a.autor)}</span></div>
      <div class="aviso warn">Al firmar, el acto queda cerrado con su nombre, fecha y hora. No se podrá editar ni borrar; cualquier corrección se registra como adenda.</div>
      <div class="row"><button class="btn primario" data-a="firmar" data-id="${a.id}" autofocus>Firmar ahora</button><button class="btn" data-a="cerrar-cajon">Seguir editando</button></div>`;
  },
  adenda: (c) => `<p class="muted">La adenda se agrega al acto firmado con su fecha; el texto original no cambia.</p><form class="stack" data-f="adenda" data-id="${c.id}">
      <label class="campo">Texto<textarea name="texto" required minlength="3" autofocus placeholder="Ej.: Se corrige la dosis: 1 gota cada 12 h."></textarea></label><button class="btn primario">Agregar adenda</button></form>`
});
