// Web · Cajones de servicios: resultados de laboratorio, informe, personal asignado y producto o servicio del catálogo.
Object.assign(CAJONES, {
  resultados: (c) => {
    const o = S.d.ordenes_analisis.find((x) => x.id === c.id);
    const filas = Array.isArray(o.resultados) && o.resultados.length ? o.resultados.map((r) => [r.parametro, r.unidad, r.ref_min, r.ref_max, r.valor]) : plantillaLab(o.items[0]?.nombre).map((p) => [...p, '']);
    const extra = c.filas ?? 0;
    const todas = [...filas, ...Array.from({ length: extra }, () => ['', '', null, null, ''])];
    return `<p class="muted">${esc(o.mascota)} · ${esc(o.items.map((i) => i.nombre).join(', '))} · pedido ${fechaHora(o.creado_en)}</p>
      <form class="stack" data-f="resultados" data-id="${o.id}">
        ${todas.map((f, i) => `<div class="fila-param"><label class="campo">Parámetro<input name="p${i}" value="${esc(f[0])}"></label><label class="campo">Valor<input name="v${i}" value="${esc(f[4] ?? '')}" ${i === 0 ? 'autofocus' : ''}></label>
          <label class="campo">Unidad<input name="u${i}" value="${esc(f[1] ?? '')}"></label><label class="campo">Ref. mín.<input name="a${i}" inputmode="decimal" value="${f[2] ?? ''}"></label><label class="campo">Ref. máx.<input name="b${i}" inputmode="decimal" value="${f[3] ?? ''}"></label></div>`).join('')}
        <input type="hidden" name="n" value="${todas.length}">
        <div class="row"><button type="button" class="btn chico fantasma" data-a="mas-filas" data-id="${o.id}">${ico('mas')}Agregar parámetro</button></div>
        <div class="aviso warn">Al validar, el informe se publica en la app de la familia y ya no se puede modificar.</div>
        <div class="row"><button class="btn" name="accion" value="borrador">Guardar sin publicar</button><button class="btn primario" name="accion" value="validar">Validar y publicar</button></div></form>`;
  },
  informe: (c) => informeLab(c.orden, c.orden.clinica),
  personal: (c) => {
    const o = [...(S.d.ordenes_reservas ?? []), ...(S.d.ordenes_domicilio ?? []), ...(S.d.ordenes_urg ?? [])].find((x) => x.id === c.id);
    return `<p class="muted">${esc(o.mascota)} · ${esc(o.items[0]?.nombre)} · ${cuandoOrden(o)}</p>
      <form class="stack" data-f="personal" data-id="${o.id}"><label class="campo">Personal asignado<input name="personal" value="${esc(o.datos?.personal ?? '')}" placeholder="Nombre del cuidador, paseador o chofer" autofocus></label>
      <label class="campo">Reporte para la familia<textarea name="reporte" placeholder="${['emergencia', 'ambulancia'].includes(o.tipo) ? 'Estable. Se indujo el vómito y quedó en observación 4 h. Control mañana.' : 'Comió bien, paseó 40 minutos, sin novedades.'}">${esc(o.datos?.reporte ?? '')}</textarea><span class="ayuda">La familia lo ve en la app, en el detalle de la reserva.</span></label>
      <button class="btn primario">Guardar</button></form>`;
  },
  item: (c) => {
    const it = c.id ? S.d.catalogo?.find((x) => x.id === c.id) ?? S.d.cat_producto?.find((x) => x.id === c.id) : null, tipo = it?.tipo ?? c.tipo;
    return `<form class="stack" data-f="item" data-id="${it?.id ?? ''}">
      ${it ? `<p class="muted">${esc(SERVICIO[tipo].nombre)}</p>` : `<label class="campo">Tipo<select name="tipo" data-cambio="item-tipo">${Object.entries(SERVICIO).map(([k, v]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${v.nombre}</option>`).join('')}</select></label>`}
      <label class="campo">Nombre<input name="nombre" required minlength="2" maxlength="120" value="${esc(it?.nombre ?? '')}" autofocus></label>
      <div class="form-grid"><label class="campo">Precio (Bs)<input name="precio" type="number" min="0.5" step="0.5" required value="${it ? it.precio_centavos / 100 : ''}"><span class="ayuda">${tipo === 'plan' ? 'por mes' : tipo === 'hospedaje' ? 'por noche' : 'por unidad o servicio'}</span></label>
        ${tipo === 'producto' ? `<label class="campo">Categoría<select name="categoria">${['Alimentos', 'Medicamentos', 'Juguetes', 'Higiene', 'Accesorios'].map((x) => `<option ${it?.categoria === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
          <label class="campo">Stock<input name="stock" type="number" min="0" required value="${it?.stock ?? 10}"></label>` : ''}
        ${tipo === 'analisis' ? `<label class="campo">Muestra<input name="muestra" value="${esc(it?.detalle?.muestra ?? '')}" placeholder="Sangre, heces, orina…"></label>` : ''}</div>
      ${tipo === 'plan' ? `<label class="campo">Coberturas (una por línea)<textarea name="coberturas">${esc((it?.detalle?.coberturas ?? []).join('\n'))}</textarea></label>` : ''}
      <label class="campo">Descripción para la app<textarea name="descripcion">${esc(it?.descripcion ?? '')}</textarea></label>
      <button class="btn primario">${it ? 'Guardar cambios' : 'Publicar en la app'}</button></form>`;
  }
});
