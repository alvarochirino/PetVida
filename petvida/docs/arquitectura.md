# Arquitectura de PetVida

## Vista general

```mermaid
flowchart LR
  subgraph Navegador
    W[Portal web<br>clínica y OCORO] --- N[Núcleo compartido<br>estado · API · navegación]
    M[App móvil<br>propietario] --- N
    N -- sin servidor --> S[KVSim<br>simulador con datos ficticios]
  end
  N -- HTTPS /api --> X[Nginx<br>TLS, límites, cabeceras]
  X --> API[API Fastify<br>backend/src]
  API -- rol kuravet_app<br>contexto por transacción --> DB[(PostgreSQL 16<br>esquema kv + RLS)]
  API --> R[(Redis<br>límites y tareas)]
  API --> F[(Archivos<br>disco o MinIO/S3)]
  T[Proceso de tareas<br>backend/src/worker.js] --> DB
  T --> SMS[Proveedor SMS/WhatsApp<br>Fase 2]
  BANCO[Banco / agregador QR] -- aviso firmado HMAC --> X
```

| Capa | Carpeta | Tecnología | Responsabilidad |
| --- | --- | --- | --- |
| Interfaz | `frontend/` | HTML, CSS y JavaScript sin dependencias, en una sola página | Portal web, app móvil y simulador |
| API | `backend/` | Node.js 22, Fastify 5, `pg`, BullMQ | Autenticación, validación de entrada, avisos, archivos, pagos |
| Datos y reglas | `base-de-datos/` | PostgreSQL 16 | Esquema, Row-Level Security, funciones de confianza, flujos de estado, auditoría |
| Operación | `deploy/` | Bash, systemd, Nginx, Docker | Instalación, actualización con reversión, respaldos, verificación |

**La regla de negocio vive en la base de datos.** Las políticas RLS, las restricciones CHECK y las funciones `kv.*` validan cada transición (por ejemplo `kv.orden_transicion`, `kv.traspaso_resolver`, `kv.poliza_cobertura`). La API valida la forma de los datos, arma las respuestas y envía avisos. Así ningún error de la API puede saltarse el aislamiento entre clínicas ni los flujos permitidos.

## Seguridad en la base

- **Roles:**
  - `kuravet_owner`: dueño del esquema. Sólo lo usan las migraciones, los datos ficticios y los respaldos.
  - `kuravet_app`: rol de la API, sin `BYPASSRLS`.
- **Contexto de seguridad:** cada petición abre una transacción y fija `kv.clinica_id`, `kv.usuario_id`, `kv.propietario_id`, `kv.rol` y `kv.modo` con `set_config(..., true)` (ver `backend/src/db.js`, `conContexto`). Las políticas leen esos valores y el contexto se descarta al terminar la transacción.
- **Funciones de confianza:** son SECURITY DEFINER y se usan en operaciones entre clínicas o sin sesión: ingreso, códigos de un solo uso, traspasos, urgencias en viaje y avisos del banco. Cada una valida por sí misma quién llama.

## Interfaz: cómo está hecha

Toda la interfaz es una sola página. `frontend/construir.mjs` la arma uniendo los archivos en el orden de `frontend/manifiesto.json`:

1. `estilos/*.css` → `<style>`
2. `simulador/**` → `<script>` (define `KVSim`)
3. `src/**` → `<script>` dentro de una función que se ejecuta al cargar (todas las piezas comparten alcance)

El resultado es `frontend/dist/petvida-web.html` y `deploy/comun/sitio/index.html`, que es lo que sirve Nginx. No hay paso de compilación ni dependencias en el navegador.

### Registros

Cada pantalla y cada evento se **registra por nombre** en uno de estos objetos, definidos en `src/compartido/nucleo/navegacion.js` y `src/compartido/eventos/registro.js`:

| Registro | Qué guarda | Ejemplo |
| --- | --- | --- |
| `CARGAS[vista]` | Función que pide los datos antes de dibujar | `CARGAS.agenda` llama `GET /api/citas` |
| `VISTAS[vista]` | Dibujo de una pantalla del portal web (devuelve HTML) | `VISTAS.agenda()` |
| `APP[pantalla]` | Dibujo de una pantalla de la app móvil | `APP.urgencia()` |
| `APP_LISTO[pantalla]` | Condición para dibujar la pantalla móvil sin volver a cargar | `APP_LISTO.carrito` |
| `CAJONES[nombre]` | Panel lateral (formulario o detalle) | `CAJONES.vacuna` |
| `A[accion]` | Clic en un elemento con `data-a="accion"` | `A['cita-estado']` |
| `F[formulario]` | Envío de un `<form data-f="formulario">` | `F.cobro` |
| `C[campo]` | Cambio en un elemento con `data-cambio="campo"` | `C['ag-fecha']` |

Ejemplo con la agenda, `src/web/vistas/clinica/agenda.js`:

```js
Object.assign(CARGAS, { agenda: async () => { /* GET /api/citas … */ } });
Object.assign(VISTAS, { agenda() { return cabecera('Agenda de citas', …) + `…<button data-a="ag-dia" data-k="1">▶</button>…`; } });
```

El botón `data-a="ag-dia"` lo atiende `A['ag-dia']`, en `src/web/eventos/acciones.js`. La escucha general de clics, envíos y cambios está en `src/compartido/eventos/escuchas.js`.

### Flujo de una pantalla

```mermaid
sequenceDiagram
  participant U as Usuario
  participant E as escuchas.js
  participant A as A / F / C
  participant N as navegacion.js (ir, render)
  participant K as CARGAS[vista]
  participant API as api() → /api o KVSim
  participant V as VISTAS / APP
  U->>E: clic en [data-a="nav"]
  E->>A: A.nav(dataset)
  A->>N: ir(portal, vista)
  N->>K: carga de datos
  K->>API: GET …
  API-->>K: JSON
  N->>V: dibujar
  V-->>N: HTML
  N-->>U: pantalla actualizada
```

### Web y móvil

- **Web** (`src/web/`): portal de la clínica para administración, veterinaria, recepción y finanzas, y portal de OCORO. Tiene menú lateral y está pensado para escritorio, aunque se adapta a tableta y teléfono.
- **Móvil** (`src/movil/`): app del propietario, dibujada dentro de un marco de teléfono con navegación inferior. En un celular ocupa toda la pantalla. Hoy es una aplicación web; la app nativa (Flutter) está prevista para la Fase 2 y usará la misma API.
- **Compartido** (`src/compartido/`): estado, cliente de la API, sesión, navegación, iconos, marca, ilustraciones kawaii, catálogos de etiquetas, entrada, eventos comunes y modo demostración.

### Simulador

`frontend/simulador/` reproduce en el navegador **las mismas rutas, respuestas y reglas** que la API. Incluye roles, aislamiento, actos firmados, cobro QR, urgencias, traspasos, pólizas y consejos, con los mismos datos ficticios que `backend/scripts/demo.js`.

- **Cuándo se usa:** cuando la página no encuentra un servidor (`GET /api/salud`), por ejemplo al abrir `frontend/dist/petvida-web.html` como archivo o en la vista previa publicada. Los datos viven en memoria y se reinician al recargar.
- **Al cambiar una regla de la API,** cambie también la ruta equivalente en `simulador/rutas/`. Si no, el prototipo y el servidor se comportarán distinto.

## Backend

| Archivo | Contenido |
| --- | --- |
| `src/server.js` · `src/app.js` | Arranque, autenticación por token, contexto de soporte, manejo de errores |
| `src/config.js` | Variables de entorno |
| `src/db.js` | Conexión, `conContexto`, auditoría |
| `src/seguridad.js` | Hash de contraseñas y códigos, HMAC de pagos |
| `src/servicios.js` | Archivos (disco o S3), notificador (registro o webhook), Redis |
| `src/worker.js` · `src/recordatorios.js` | Envío de recordatorios y vencimiento de cobros QR (cada minuto) |
| `src/routes/auth.js` | Ingreso del personal (contraseña) y de propietarios (código por SMS), cambio de clave |
| `src/routes/clinica.js` | Pacientes, actos clínicos, vacunas, recordatorios, citas, cobros, archivos, usuarios, auditoría, soporte, exportación |
| `src/routes/servicios.js` | Panel, catálogo, órdenes de servicios (teleconsulta, plan, laboratorio, tienda, hospedaje, paseo, transporte, domicilio, ambulancia, emergencia) |
| `src/routes/cuidado.js` | Ficha pública, directorio, urgencias, tratamientos y dosis, traspasos, pólizas y reclamos, consejos |
| `src/routes/app-propietario.js` | Mascotas, carnet, citas, compartir historial, consentimientos, preferencias |
| `src/routes/ocoro.js` | Clínicas afiliadas, accesos de soporte, auditoría |
| `src/routes/pagos.js` | Aviso firmado del banco |
| `src/routes/demo.js` | Sólo con `KV_DEMO=1`: mensajes enviados y simulación del aviso del banco |

Rutas detalladas en [api.md](api.md).
