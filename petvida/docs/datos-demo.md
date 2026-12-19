# Datos ficticios de demostración

Los mismos datos están en dos lugares, que deben mantenerse iguales:

| Dónde | Para qué | Archivo |
| --- | --- | --- |
| Base de datos real | Servidor de demostración y desarrollo local (`npm run bd:demo`) | `backend/scripts/demo.js` |
| Simulador del navegador | Prototipo publicado y `frontend/dist/petvida-web.html` sin servidor | `frontend/simulador/datos/demo-base.js`, `demo-servicios.js`, `demo-cuidado.js` |

- **Fechas:** se calculan a partir del día en que se cargan («hoy», «mañana», «hace 3 días»), así la demostración siempre parece actual.
- **Contraseña común:** en desarrollo es `KuravetDemo2026` (variable `DEMO_CLAVE` en `backend/.env`). En un servidor de demostración, `publicar-demo.sh` permite elegir otra.
- **Recarga:** `demo.js` se niega a ejecutarse si la clínica de demostración ya existe. Para empezar de nuevo, borre y vuelva a crear la base de desarrollo, o use un volumen nuevo de `docker-compose.dev.yml`.

Todos los nombres, teléfonos y casos son inventados.

## Clínicas

| Clínica | Subdominio | Plan | Estado | Ubicación | Emergencias 24 h |
| --- | --- | --- | --- | --- | --- |
| Clínica Los Pinos (demostración) | `demo` | profesional | piloto | Santa Cruz de la Sierra, Santa Cruz | sí |
| Veterinaria San Martín (demostración) | `demo-sanmartin` | esencial | activa | Cochabamba | sí |

## Cuentas

| Cuenta | Nombre | Rol | Para mostrar |
| --- | --- | --- | --- |
| `admin@demo.kuravet.bo` | Lucía Paz | Administración (Los Pinos) | Catálogo y precios, ficha pública, equipo, auditoría, aprobar soporte, exportar |
| `vet@demo.kuravet.bo` | Dra. Paola Rivero | Veterinaria (Los Pinos) | Consultas, firma y adendas, laboratorio, teleconsulta, tratamientos, triaje |
| `recepcion@demo.kuravet.bo` | Andrés Vaca | Recepción (Los Pinos) | Agenda, pedidos, reservas, caja (sin diagnósticos) |
| `caja@demo.kuravet.bo` | Rosa Justiniano | Finanzas (Los Pinos) | Cobros y conciliación |
| `vet@sanmartin.demo.kuravet.bo` | Dr. Jorge Áñez | Veterinaria (San Martín) | Emergencia en viaje, traspaso de Rocky, aislamiento entre clínicas |
| `ocoro@demo.kuravet.bo` | Administración OCORO | `ocoro_admin` | Clínicas, contratos, auditoría |
| `soporte@demo.kuravet.bo` | Mesa de soporte OCORO | `ocoro_soporte` | Acceso temporal aprobado por la clínica, en sólo lectura |
| `+59170000021` (app) | Carla Méndez | Propietaria | Toby y Pelusa: seguro de viaje, urgencia en otro departamento, consejos |
| `+59170000055` (app) | Diego Rojas | Propietario | Mishi: visita a domicilio |
| `+59170000077` (app) | María Flores | Propietaria | Canela en tratamiento y traslado de Rocky |

Los propietarios ingresan con un código de 6 dígitos. En modo demostración el código aparece en pantalla y en **Mensajes enviados**.

## Propietarios y mascotas

| Propietario | Teléfono | Mascotas |
| --- | --- | --- |
| Carla Méndez | +59170000021 | Toby (perro, golden retriever) · Pelusa (gata, mestiza) |
| Diego Rojas | +59170000055 | Mishi (gato, mestizo) |
| María Flores | +59170000077 | Canela (perra, cocker spaniel) · Rocky (perro, pastor alemán; atendido antes en San Martín) |
| Ana Torres | +59170000101 | Max (perro, golden retriever) |
| Luis Peña | +59170000102 | Luna (gata, siamés) |
| Pedro Rojas | +59170000103 | Nala (perra, labrador) |
| Javier Pinto | +59170000104 | Milo (gato, persa) |
| Carla Suárez | +59170000105 | Simba (gato, mestizo) |
| Ana López | +59170000106 | Kira (perra, husky) |
| María Cruz | +59170000107 | Rex (perro, bulldog francés) |
| Jorge Vaca | +59170000108 | Bruno (perro, beagle) |
| Lucía Arteaga | +59170000109 | Lola (perra, poodle) |
| Rocío Saavedra | +59170000110 | Coco (ave, cotorra) |
| Hugo Medina | +59170000111 | Michi (gata, mestiza) |
| Sara Claure | +59170000112 | Thor (perro, rottweiler) |

## Escenarios cargados

| Escenario | Qué muestra |
| --- | --- |
| Agenda de hoy y mañana, cobros del día, una solicitud de cita desde la app, un borrador de consulta sin firmar | Atención diaria, firma, caja |
| Rocky atendido en San Martín y todavía no visible en Los Pinos | Aislamiento entre clínicas y código para compartir el historial |
| Max: emergencia en estado `alerta` | Tablero de urgencias y triaje |
| Thor: ambulancia `en_camino` con la unidad 2 | Seguimiento de la ambulancia en la app |
| Mishi: visita a domicilio | Flujo de domicilio |
| Canela: meloxicam en casa más láser en la clínica | Tratamiento con calendario de dosis y recordatorios |
| Rocky: traspaso pedido de San Martín a Los Pinos | Aceptar o rechazar un traspaso con historial |
| Toby: seguro de viaje (Santa Cruz, Cochabamba y La Paz) con un reclamo autorizado `AUT-55821` | Cobertura por departamento y reclamos |
| Canela: seguro de salud (Santa Cruz) | Póliza limitada a un departamento |
| Consejos enviados, uno leído y marcado «Me sirvió» | Consejos de alimentación, cuidado y recreación |
| Catálogo: teleconsulta, planes, análisis, productos con stock, hospedaje, paseos, transporte, domicilio, ambulancia y emergencia | Servicios pagados desde la app |

## Guía de la demostración

El botón **Guía de la demostración** (`src/compartido/cajones/guia-demostracion.js`) recorre estos escenarios paso a paso. El primero es la emergencia de Carla con Toby en Cochabamba.
