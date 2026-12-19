// Móvil · Campos de la app que cambian la pantalla (promociones, clínica, fechas de reserva).
Object.assign(C, {
  promos: async (el) => { if (await hacer(() => api('PATCH', '/api/app/preferencias', { acepta_promociones: el.checked }), 'Preferencia guardada')) S.d.promos = el.checked; },
  'tienda-clinica': (el) => { S.d.tiendaClinica = el.value; render(); },
  'reserva-dia': (el) => { if (el.value) { S.d.reserva.dia = el.value; if (S.d.reserva.hasta <= el.value) S.d.reserva.hasta = sumarDias(el.value, 1); render(); } },
  'reserva-hasta': (el) => { if (el.value) { S.d.reserva.hasta = el.value; render(); } },
  'reserva-hora': (el) => { S.d.reserva.hora = el.value; render(); }
});
