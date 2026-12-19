  const TZ = -4; // America/La_Paz, sin horario de verano
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  const ahora = () => new Date();
  const iso = (d) => new Date(d).toISOString();
  const diaLP = (d = ahora()) => new Date(new Date(d).getTime() + TZ * 3600e3).toISOString().slice(0, 10);
  const inicioDiaLP = (dia) => new Date(dia + 'T00:00:00Z').getTime() - TZ * 3600e3;
  const enLP = (dias, hh, mm = 0) => iso(inicioDiaLP(diaLP()) + dias * 864e5 + (hh * 60 + mm) * 6e4);
  const sumarDias = (dia, n) => new Date(new Date(dia + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
  const CLAVE = 'KuravetDemo2026';
  const STAFF = ['admin_clinica', 'veterinario', 'recepcion', 'finanzas'];
  const CLINICO = ['admin_clinica', 'veterinario'];
  const CAJA = ['admin_clinica', 'recepcion', 'finanzas'];
  const AGENDA = ['admin_clinica', 'veterinario', 'recepcion'];
  const ALF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  class E extends Error { constructor(status, error, mensaje) { super(mensaje); this.status = status; this.error = error; } }
  const falla = (s, e, m) => { throw new E(s, e, m); };

