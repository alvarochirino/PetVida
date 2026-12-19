// Compartido · Chips de estado, avatares, estado de vacunas y planes, y verificación de rol del usuario.
const chip = (mapa, k) => { const [t, c] = mapa[k] ?? [k, '']; return `<span class="chip ${c}">${esc(t)}</span>`; };

const chipLibre = (t, c = '') => `<span class="chip ${c}">${esc(t)}</span>`;

const estadoVacuna = (prox) => { const p = diaDe(prox); if (!p) return 'sin_refuerzo'; const h = hoy(); return p < h ? 'vencida' : p <= sumarDias(h, 7) ? 'por_vencer' : 'al_dia'; };

const estadoPlan = (o) => (o.estado !== 'activa' ? o.estado : new Date(o.fin) < new Date() ? 'vencido' : new Date(o.fin) - Date.now() < 7 * 864e5 ? 'por_vencer' : 'activa');

const PLAN = { activa: ['Activo', 'ok'], por_vencer: ['Por vencer', 'warn'], vencido: ['Vencido', 'bad'], cancelada: ['Cancelado', ''], pendiente_pago: ['Esperando pago', 'warn'] };

const inicial = (n) => esc((n || '?').trim()[0].toUpperCase());

const avatar = (nombre, tam = '') => { let h = 0; for (const ch of String(nombre)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return `<span class="avatar ${tam} av-${h % 6}" aria-hidden="true">${inicial(nombre)}</span>`; };

const tiene = (...roles) => roles.includes(S.yo?.rol);

const soporte = () => S.yo?.modo === 'soporte';
