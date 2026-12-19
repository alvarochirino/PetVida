// Compartido · Cuidado integral: escucha de campos que actualizan la pantalla al escribir.
document.addEventListener('input', (e) => {
  const campos = { 'urg-detalle': () => { S.d.urg.detalle = e.target.value; }, 'urg-dir': () => { S.d.urg.direccion = e.target.value; },
    'dom-dir': () => { S.d.dom.direccion = e.target.value; }, 'dom-nota': () => { S.d.dom.nota = e.target.value; }, 'tras-motivo': () => { S.d.tras.motivo = e.target.value; } };
  campos[e.target.id]?.();
});
