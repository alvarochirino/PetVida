// Compartido · Utilidades: selección del DOM, escape de HTML, fechas en hora de Bolivia, montos en bolivianos y edad.
// ------------------------------------------------------------------ utilidades
const $ = (s, r = document) => r.querySelector(s);

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fDia = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

const diaDe = (v) => (v == null ? null : /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : fDia.format(new Date(v)));

const hoy = () => diaDe(new Date());

const sumarDias = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

const fecha = (v) => { const d = diaDe(v); if (!d) return '—'; const [a, m, dd] = d.split('-'); return `${dd}/${m}/${a}`; };

const hora = (v) => new Intl.DateTimeFormat('es-BO', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(v));

const fechaHora = (v) => (v ? `${fecha(v)} ${hora(v)}` : '—');

const diaLargo = (dia) => new Intl.DateTimeFormat('es-BO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(dia + 'T12:00:00Z'));

const diaCorto = (dia) => new Intl.DateTimeFormat('es-BO', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(dia + 'T12:00:00Z'));

const mesCorto = (ym) => new Intl.DateTimeFormat('es-BO', { timeZone: 'UTC', month: 'short' }).format(new Date(ym + '-15T12:00:00Z')).replace('.', '');

const capital = (t) => String(t).replace(/^./, (x) => x.toUpperCase());

const bs = (c) => 'Bs ' + (Number(c || 0) / 100).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const bsCorto = (c) => 'Bs ' + Math.round(Number(c || 0) / 100).toLocaleString('es-BO');

const enLaPaz = (dia, hhmm) => new Date(`${dia}T${hhmm}:00-04:00`).toISOString();

const edad = (nac) => {
  const d = diaDe(nac); if (!d) return null;
  const meses = Math.floor((Date.now() - Date.parse(d + 'T12:00:00Z')) / (30.44 * 864e5));
  return meses < 24 ? `${meses} meses` : `${Math.floor(meses / 12)} años`;
};

const sinDemo = (t) => String(t ?? '').replace(' (demostración)', '');
