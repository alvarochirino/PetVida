# PetVida · plataforma SaaS multiveterinaria

OCORO Software S.R.L. · versión **0.3.1** · nombre técnico interno: **Kuravet**

PetVida reúne en un solo sistema:

- el **portal web de la clínica**, con atención, servicios y gestión;
- la **app móvil del propietario**, que pide servicios, paga, sigue la salud de su mascota y pide ayuda en una emergencia;
- el **portal de OCORO**, para clínicas afiliadas, soporte y auditoría.

Esta carpeta tiene el código completo, ordenado por capas para trabajarlo en Visual Studio Code. La interfaz es **la misma del prototipo publicado**, con las mismas pantallas, colores kawaii, reglas de negocio y datos ficticios (ver «Qué garantiza esta versión»).

## Estructura

```
petvida/
├── frontend/                 Interfaz: portal web + app móvil + simulador (una sola página al armarla)
│   ├── src/
│   │   ├── compartido/       Núcleo (estado, API, navegación), componentes (iconos, marca, ilustraciones kawaii),
│   │   │                     pantalla de entrada, cajones comunes y eventos comunes
│   │   ├── web/              Portal de la clínica y de OCORO
│   │   │   ├── estructura/   Menú lateral por rol y marco del portal
│   │   │   ├── vistas/       Una pantalla por archivo: clinica/, servicios/, cuidado/, ocoro/
│   │   │   ├── cajones/      Paneles laterales (formularios) del portal
│   │   │   ├── componentes/  Gráficos, citas, actos clínicos, cobro QR
│   │   │   ├── servicios/    Flujos de órdenes, laboratorio y tienda
│   │   │   ├── cuidado/      Emergencias, tratamientos, traspasos, seguros, consejos (comunes del portal)
│   │   │   └── eventos/      Acciones, formularios y cambios del portal
│   │   └── movil/            App del propietario
│   │       ├── estructura/   Marco de teléfono y navegación inferior
│   │       ├── pantallas/    Una pantalla por archivo (y cuidado/: urgencia, domicilio, tratamiento…)
│   │       ├── cuidado/      Primeros auxilios, dosis de hoy, seguimiento de la urgencia
│   │       └── eventos/      Acciones, formularios y cambios de la app
│   ├── estilos/              Tema kawaii en 19 hojas (tokens claro/oscuro, componentes, portal, app…)
│   ├── simulador/            KVSim: reproduce la API en el navegador con los datos ficticios
│   ├── manifiesto.json       Orden de armado de todos los archivos
│   ├── plantilla.html        Página base
│   ├── construir.mjs         Arma frontend/dist/petvida-web.html y deploy/comun/sitio/index.html
│   ├── dist/                 Interfaz armada (se abre directamente en el navegador)
│   └── pruebas/recorrido.mjs Recorre las 196 pantallas de las 10 cuentas y detecta errores o cambios
├── backend/                  API Node.js 22 + Fastify
│   ├── src/                  app.js, config, db (contexto RLS), seguridad, servicios (archivos, SMS, Redis),
│   │   └── routes/           Rutas por dominio: auth, clinica, servicios, cuidado, app-propietario, ocoro, pagos…
│   ├── scripts/              migrar.js, demo.js (datos ficticios), crear-admin-ocoro.js, carga.js
│   └── test/                 38 pruebas automáticas contra PostgreSQL y Redis reales
├── base-de-datos/
│   ├── migraciones/          001 esquema · 002 seguridad (RLS) · 003 servicios · 004 cuidado integral
│   ├── modelo-de-datos.md    Diagrama entidad-relación, diccionario, políticas y funciones (generado)
│   ├── diagrama-er.svg       Diagrama entidad-relación en imagen
│   └── desarrollo/           Roles y bases para el entorno local
├── deploy/                   Instalación nativa en Ubuntu, Docker, Nginx, respaldos y empaquetado
├── docs/                     Arquitectura, interfaces, reglas de negocio, datos ficticios, API, despliegue, guía
├── herramientas/             Servidor de desarrollo, pruebas, generadores de documentación
├── docker-compose.yml        Producción con Docker (se ejecuta desde el paquete de instalación)
├── docker-compose.dev.yml    PostgreSQL y Redis para desarrollo local
└── petvida.code-workspace    Espacio de trabajo de Visual Studio Code
```

## Empezar

### 1. Ver el prototipo, sin instalar nada

Abra `frontend/dist/petvida-web.html` en el navegador. Si no hay servidor, la página usa el simulador con los datos ficticios. La contraseña común de las cuentas de demostración es `KuravetDemo2026`.

### 2. Trabajar en Visual Studio Code

Requisitos: Node.js 22 o superior. Para la API y las pruebas también necesita Docker Desktop, o PostgreSQL 16 y Redis instalados.

1. Abra `petvida.code-workspace` y acepte las extensiones recomendadas.
2. En una terminal, ejecute:

   ```bash
   npm run instalar                                   # dependencias de la raíz y del backend
   docker compose -f docker-compose.dev.yml up -d     # PostgreSQL :5433 y Redis :6380
   cp backend/.env.ejemplo backend/.env               # en Windows: copy backend\.env.ejemplo backend\.env
   npm run bd:migrar                                  # crea el esquema (4 migraciones)
   npm run bd:demo                                    # carga los datos ficticios
   npm run api                                        # API en http://127.0.0.1:3000 (déjela abierta)
   npm run dev                                        # en otra terminal: interfaz en http://localhost:8080
   ```

3. Al editar la interfaz, deje corriendo `npm run web:vigilar`: vuelve a armar la página cada vez que guarda un archivo, y basta con recargar el navegador.

Todas estas órdenes también están en el menú **Terminal → Ejecutar tarea…**. Las configuraciones de depuración de la API y de las pruebas están en **Ejecutar y depurar**.

### 3. Desplegar

```bash
npm run empaquetar        # → dist/kuravet-0.3.1.zip (Linux o WSL)
```

Para instalar en un VPS nuevo, actualizar un servidor que ya tiene 0.3.0 (`sudo kuravet-actualizar kuravet-0.3.1.zip`) o usar Docker, siga [docs/despliegue.md](docs/despliegue.md).

## Órdenes disponibles

| Orden | Qué hace |
| --- | --- |
| `npm run web:construir` | Arma la interfaz |
| `npm run web:vigilar` | Vuelve a armar la interfaz al guardar |
| `npm run dev` | Sirve la interfaz en :8080 y envía `/api` a la API local (si no responde, usa el simulador) |
| `npm run api` · `npm run api:tareas` | API y proceso de tareas (recordatorios y vencimiento de cobros QR) |
| `npm run bd:migrar` · `npm run bd:demo` | Migraciones y datos ficticios |
| `npm run bd:documentar` | Regenera `base-de-datos/modelo-de-datos.md` desde la base |
| `npm run pruebas` | 38 pruebas de la API (base `kuravet_test`) |
| `npm run pruebas:interfaz -- --referencia` | Recorre las 196 pantallas e informa errores y pantallas que cambiaron. La primera vez ejecute `npx playwright install chromium` |
| `npm run empaquetar` | Paquete de instalación para el servidor |

## Documentación

| Documento | Contenido |
| --- | --- |
| [docs/arquitectura.md](docs/arquitectura.md) | Capas, flujo de una pantalla, seguridad, cómo se arma la interfaz |
| [docs/interfaces.md](docs/interfaces.md) | Pantallas web y móviles por rol y navegación |
| [docs/interfaces-catalogo.md](docs/interfaces-catalogo.md) | Cada archivo de la interfaz con lo que define y la API que llama (generado) |
| [docs/reglas-de-negocio.md](docs/reglas-de-negocio.md) | Reglas de negocio y dónde se aplican |
| [docs/datos-demo.md](docs/datos-demo.md) | Clínicas, cuentas, mascotas y escenarios ficticios |
| [base-de-datos/README.md](base-de-datos/README.md) · [modelo-de-datos.md](base-de-datos/modelo-de-datos.md) | Base de datos |
| [docs/api.md](docs/api.md) | Rutas de la API, roles y reglas de seguridad |
| [docs/guia-desarrollo.md](docs/guia-desarrollo.md) | Cómo modificar sin romper: pantallas, estilos, reglas, pruebas, versiones |
| [docs/despliegue.md](docs/despliegue.md) | Instalación, actualización, respaldos y operación |
| [docs/despliegue-railway.md](docs/despliegue-railway.md) | Despliegue en Railway (API, interfaz, PostgreSQL y Redis administrados) |
| [docs/apk-movil.md](docs/apk-movil.md) | APK instalable de la app del propietario (carpeta `movil/`, Expo + EAS) |

## Qué garantiza esta versión

La 0.3.1 **reorganiza el código de la 0.3.0 sin cambiar su funcionamiento**. Se comprobó así:

- **Interfaz:**
  - Se compararon el armado original y el nuevo en el navegador, con la hora fija.
  - Las **211 capturas** de las 10 cuentas son idénticas píxel por píxel.
  - El contenido de los 11 registros de pantallas y eventos también es idéntico: 42 cargas, 22 vistas web, 20 pantallas móviles, 22 cajones y 133 manejadores de eventos.
  - Los estilos y el simulador son idénticos byte por byte.
- **Base de datos:** las migraciones se copiaron sin tocar un byte. Su huella SHA-256 coincide con la que ya registran los servidores, así que `kuravet-actualizar` las acepta.
- **API:**
  - Las 38 pruebas pasan.
  - El código es el mismo de la 0.3.0. Sólo cambió `scripts/migrar.js`, que ahora encuentra las migraciones en su nueva carpeta.
- **Servidor real:** el recorrido por las 196 pantallas, con la API y la base de datos reales, terminó sin errores de JavaScript.
- **Paquete de instalación:**
  - Tiene los mismos archivos y la misma disposición que el 0.3.0 (`api/`, `deploy/`, `docker-compose.yml`).
  - Los instaladores y el actualizador no cambiaron.

Lo que la base de datos garantiza, por encima de la API:

- **Aislamiento entre clínicas:** ninguna clínica ve datos de otra. Lo imponen las políticas RLS aunque el código tenga un error.
- **Separación de roles:** recepción y finanzas no ven diagnósticos, y los veterinarios no ven la caja.
- **OCORO no ve historias clínicas ni cobros:** su soporte entra sólo con autorización de la clínica, por tiempo limitado, en sólo lectura y queda auditado.
- **Actos clínicos:** un acto firmado no se modifica ni se borra; se corrige con una adenda.
- **Pagos QR:** sólo se confirman con el aviso firmado (HMAC) del banco.
- **Auditoría:** sólo admite agregar registros.
- **Historial:** el propietario decide quién lo ve.
- **Urgencias:** se atienden sin pago previo.
- **Cambio de clínica:** el historial pasa a la clínica nueva y la anterior queda en sólo lectura.
- **Seguros externos:** cubren según la vigencia, el departamento y el saldo.

Pendiente para la Fase 2 (convenios con terceros): envío real de SMS o WhatsApp, pasarela QR del banco, facturación electrónica del SIN, conexión con aseguradoras y app nativa instalable. Hoy la app del propietario es una aplicación web con forma de teléfono que funciona en el navegador del celular.
