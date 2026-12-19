// Móvil · Cuidado integral: departamento y clínica en urgencia y traspaso.
Object.assign(C, {
  'urg-depto': (el) => { S.d.urg.depto = el.value; render(); },
  'tras-depto': (el) => { S.d.tras.depto = el.value; render(); },
  'tras-origen': (el) => { S.d.tras.origen = el.value; }
});
