// Web · Cuidado · Consejos para las familias (biblioteca y envíos).
Object.assign(CARGAS, {
  consejos: async () => { const [c, p] = await Promise.all([api('GET', '/api/consejos'), api('GET', '/api/pacientes')]); S.d.consejosPac = p.pacientes; S.d.consejos_env = c.enviados; S.d.consejos_lib = c.consejos; }
});

Object.assign(VISTAS, {
  consejos() {
    const cat = S.d.catConsejo ?? 'todos', l = S.d.consejos_lib.filter((k) => cat === 'todos' || k.categoria === cat), env = S.d.consejos_env;
    const puedeEnviar = tiene('admin_clinica', 'veterinario', 'recepcion') && !soporte();
    return cabecera('Consejos para las familias', 'Recomendaciones de alimentación, cuidado y recreación que llegan a la app de cada familia (y por SMS si es un envío personal o si aceptaron campañas).',
        tiene('admin_clinica', 'veterinario') && !soporte() ? `<button class="btn primario" data-a="cajon" data-k="nuevo-consejo">${ico('mas')}Escribir un consejo</button>` : '') +
      `<div class="kpis"><div class="kpi"><span class="ico c-pink">${ico('bombilla')}</span><div><div class="t">Enviados (últimos)</div><div class="v">${env.length}</div></div></div>
        <div class="kpi"><span class="ico c-purple">${ico('ojo')}</span><div><div class="t">Leídos</div><div class="v">${env.filter((e) => e.leido_en).length}</div></div></div>
        <div class="kpi"><span class="ico c-green">${ico('corazon')}</span><div><div class="t">«Me sirvió»</div><div class="v">${env.filter((e) => e.util).length}</div></div></div></div>
      <div class="chips-scroll">${[['todos', 'Todos', 'estrella'], ...Object.entries(CATEGORIA).map(([k, [t, i]]) => [k, t, i])].map(([k, t, i]) => `<button class="${cat === k ? 'on' : ''}" data-a="cat-consejo" data-k="${k}">${ico(i)}${t}</button>`).join('')}</div>
      <div class="consejos">${l.map((k) => `<article class="consejo cat-${k.categoria}"><span class="cat">${ico(CATEGORIA[k.categoria][1])}${CATEGORIA[k.categoria][0]}</span>
        <h3>${esc(k.titulo)}</h3><p>${esc(k.texto)}</p>
        <div class="row">${k.especie ? chipLibre(ESPECIE[k.especie]) : chipLibre('Todas las especies')}${k.etapa ? chipLibre(ETAPA[k.etapa], 'info') : ''}${k.petvida ? chipLibre('Biblioteca PetVida', 'demo') : chipLibre('De su clínica', 'acc')}${k.activo ? '' : chipLibre('Oculto', 'warn')}</div>
        <div class="row-between"><span class="small muted">${k.enviados} envíos · ${k.leidos} leídos · ${k.utiles} ♥</span>
          <span class="row">${!k.petvida && tiene('admin_clinica', 'veterinario') && !soporte() ? `<button class="btn chico fantasma" data-a="consejo-activo" data-id="${k.id}" data-k="${k.activo ? '0' : '1'}">${k.activo ? 'Ocultar' : 'Mostrar'}</button>` : ''}
          ${puedeEnviar && k.activo ? `<button class="btn chico primario" data-a="cajon" data-k="enviar-consejo" data-id="${k.id}">${ico('compartir')}Enviar</button>` : ''}</span></div></article>`).join('')}</div>
      <section class="panel"><div class="panel-cab"><h3>Últimos envíos</h3></div><div class="lista">${env.slice(0, 20).map((e) => `<div class="item"><span class="servicio-ico si-consejo">${ico(CATEGORIA[e.categoria]?.[1] ?? 'bombilla')}</span><div class="grow"><b>${esc(e.titulo)}</b><br><span class="small muted">${esc(e.mascota)} · ${esc(e.propietario)} · ${fechaHora(e.enviado_en)}${e.nota ? ` · “${esc(e.nota)}”` : ''}</span></div>
        ${e.util ? chipLibre('♥ Le sirvió', 'acc') : e.leido_en ? chipLibre('Leído', 'ok') : chipLibre('Sin leer')}</div>`).join('') || '<div class="vacio">Todavía no envió consejos.</div>'}</div></section>`;
  }
});
