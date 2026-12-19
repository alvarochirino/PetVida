// Compartido · Encabezado de la app, zona horaria y grupos de roles (igual que en la API).
// PetVida · interfaz web (portal de la clínica, app del propietario y portal OCORO).
// Habla con la API real (/api) cuando la sirve el servidor; si no encuentra uno, usa KVSim, que reproduce
// la API en el navegador con datos de demostración. Partes: 01 base · 02 portal · 03 servicios · 04 app · 05 eventos.
'use strict';

const TZ = 'America/La_Paz';

const STAFF = ['admin_clinica', 'veterinario', 'recepcion', 'finanzas'];

const CLINICO = ['admin_clinica', 'veterinario'];

const CAJA = ['admin_clinica', 'recepcion', 'finanzas'];

const AGENDA = ['admin_clinica', 'veterinario', 'recepcion'];

const DEMO_CLAVE = 'KuravetDemo2026';
