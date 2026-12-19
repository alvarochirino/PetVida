  // ------------------------------------------------------------------ rutas
  const R = [];
  const ruta = (metodo, patron, roles, fn) => R.push({ metodo, re: new RegExp('^' + patron.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), roles, fn });

  ruta('GET', '/api/salud', null, () => ({ estado: 'ok', version: '0.1.0', demo: true, simulacion: true, componentes: {
    base_datos: { ok: true, migracion: '002_seguridad.sql (simulada)' }, redis: { ok: true, configurado: false }, almacenamiento: { ok: true, tipo: 'memoria' }, notificador: { ok: true, tipo: 'log' } } }));

