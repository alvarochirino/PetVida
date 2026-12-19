// Móvil · Cuidado · Seguros externos y de viaje.
Object.assign(CARGAS, {
  polizas_app: async () => { await Promise.all([S.d.mascotas ? null : cargarMascotas(), cargarPolizas()]); }
});

Object.assign(APP_LISTO, {
  polizas_app: () => S.d.polizasApp && S.d.mascotas
});

Object.assign(APP, {
  polizas_app() {
    const { polizas, reclamos } = S.d.polizasApp, f = S.d.polForm;
    const tarjeta = (p) => `<div class="poliza-card ${p.activa ? '' : 'baja'}"><div class="row-between"><span class="eyebrow" style="color:#5E4A66">${esc(TIPO_POLIZA[p.tipo])} · ${esc(p.mascota)}</span>${p.activa ? '' : chipLibre('De baja')}</div>
      <b style="font-size:17px">${esc(p.aseguradora)}</b><span class="numero">${esc(p.numero)}</span>
      <span class="small">Vigente ${fecha(p.vigente_desde)} → ${fecha(p.vigente_hasta)} · tope ${bs(p.tope_centavos)}${p.deducible_centavos ? ` · deducible ${bs(p.deducible_centavos)}` : ''}</span>
      <div class="deptos">${(p.departamentos.length ? p.departamentos : ['Todo el país']).map((d) => chipLibre(d)).join('')}</div>
      ${p.telefono_asistencia ? `<span class="small">Asistencia: <b class="num" style="user-select:all">${esc(p.telefono_asistencia)}</b></span>` : ''}
      ${p.activa ? `<div class="row" style="position:relative;z-index:1"><button class="btn chico fantasma" data-a="pol-baja" data-id="${p.id}">Dar de baja</button></div>` : ''}</div>`;
    if (f) return `<form class="stack" data-f="app-poliza"><label class="campo">Mascota<select name="mascota_id">${(S.d.mascotas ?? []).map((m) => `<option value="${m.id}">${esc(m.nombre)}</option>`).join('')}</select></label>
      <label class="campo">Aseguradora<input name="aseguradora" required minlength="2" maxlength="120" placeholder="Nombre de la compañía"></label><label class="campo">Número de póliza<input name="numero" required minlength="2" maxlength="60" class="mono"></label>
      <label class="campo">Tipo<select name="tipo"><option value="viaje">Seguro de viaje</option><option value="salud">Seguro de salud</option><option value="accidentes">Accidentes</option></select></label>
      <div class="form-grid"><label class="campo">Desde<input name="vigente_desde" type="date" required value="${hoy()}"></label><label class="campo">Hasta<input name="vigente_hasta" type="date" required value="${sumarDias(hoy(), 30)}"></label></div>
      <div class="form-grid"><label class="campo">Tope (Bs)<input name="tope" type="number" min="1" required value="3000"></label><label class="campo">Deducible (Bs)<input name="deducible" type="number" min="0" value="0"></label></div>
      <span class="eyebrow">¿En qué departamentos cubre?</span><div class="check-deptos">${DEPARTAMENTOS.map((d) => `<label><input type="checkbox" name="dep_${d}"> ${d}</label>`).join('')}</div><span class="small muted">Si no marca ninguno, se considera válida en todo el país.</span>
      <label class="campo">Coberturas (separadas por coma)<input name="coberturas" placeholder="Emergencias, ambulancia, hospitalización"></label>
      <label class="campo">Teléfono de asistencia<input name="telefono_asistencia" maxlength="30" inputmode="tel"></label>
      <div class="aviso"><span>PetVida no vende ni gestiona este seguro: guarda sus datos para que la clínica verifique la cobertura y presente el reclamo a la aseguradora.</span></div>
      <button class="btn primario ancho">Guardar póliza</button><button type="button" class="btn ancho fantasma" data-a="pol-form" data-k="0">Cancelar</button></form>`;
    return `${polizas.map(tarjeta).join('') || `<div class="tarjeta" style="align-items:center;text-align:center"><span style="width:96px">${KAWAII.duo()}</span><b>¿Viaja con su mascota?</b><span class="small muted">Registre su seguro de viaje o de salud. Si necesita una clínica en otro departamento, sabrán al instante si la atención está cubierta.</span></div>`}
      <button class="btn primario ancho" data-a="pol-form" data-k="1">${ico('mas')}Registrar una póliza</button>
      ${reclamos.length ? `<span class="eyebrow">Reclamos de las clínicas</span>${reclamos.map((r) => `<div class="tarjeta"><div class="row-between"><b>${esc(r.descripcion)}</b>${chip(RECLAMO, r.estado)}</div><span class="small muted">${esc(r.mascota)} · ${esc(sinDemo(r.clinica ?? ''))} · ${fecha(r.creado_en)} · ${bs(r.monto_centavos)}${r.autorizacion ? ` · autorización <span class="mono">${esc(r.autorizacion)}</span>` : ''}</span></div>`).join('')}` : ''}`;
  }
});
