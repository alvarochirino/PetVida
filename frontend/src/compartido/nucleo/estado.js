// Compartido · Estado global de la interfaz (S) y su guardado en la sesión del navegador.
// ------------------------------------------------------------------ estado
// Dentro del APK (WebView con «PetVidaApp/» en el agente de usuario) la página es sólo la app del propietario,
// a pantalla completa y con la sesión guardada entre aperturas. En el navegador nada cambia.
const NATIVO = /\bPetVidaApp\//.test(navigator.userAgent);
if (NATIVO) document.documentElement.classList.add('nativo');
const almacen = () => (NATIVO ? localStorage : sessionStorage);

const S = { modo: null, salud: null, token: null, yo: null, portal: null, vista: null, param: null, soporteClinica: null, d: {}, cajon: null,
  entrada: { tab: NATIVO ? 'app' : 'clinica', email: '', clave: '', tel: '', paso: 'telefono', error: '' }, fichaTab: 'historia', adminTab: 'equipo', notif: null, mensajes: 0 };

const guardar = () => { try { if (S.modo === 'servidor') almacen().setItem('kv', JSON.stringify({ token: S.token, soporte: S.soporteClinica })); } catch { /* sin almacenamiento */ } };

const recuperar = () => { try { return JSON.parse(almacen().getItem('kv') || 'null'); } catch { return null; } };
