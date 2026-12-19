# API de PetVida (Kuravet 0.3.1)

Todas las rutas usan JSON y `Authorization: Bearer <token>` (salvo ingreso, salud y aviso de pagos). Las fechas van en ISO 8601; los montos, en centavos de boliviano. Un dato que no pertenece a la clínica del usuario responde **404** (no se revela que existe).

## Roles

| Rol | Ve | Hace |
| --- | --- | --- |
| `admin_clinica` | Todo lo de su clínica, auditoría | Usuarios, aprobar soporte, exportar datos, actos clínicos |
| `veterinario` | Pacientes, historia clínica, agenda | Actos, firma, adendas, vacunas, archivos |
| `recepcion` | Pacientes (sin diagnósticos), agenda, caja | Registrar pacientes, citas, cobros |
| `finanzas` | Pacientes (sin diagnósticos), caja | Cobros, conciliación |
| `propietario` | Sus mascotas, vacunas, indicaciones firmadas, sus citas | Pedir/cancelar citas, compartir y revocar acceso |
| `ocoro_admin` | Clínicas, conteos de uso, auditoría de OCORO | Alta y estado de clínicas |
| `ocoro_soporte` | Nada clínico; con acceso aprobado, la clínica en sólo lectura (sin caja) | Solicitar acceso temporal |

## Rutas

| Método y ruta | Roles | Descripción |
| --- | --- | --- |
| `GET /api/salud` | público | Estado de base, Redis, archivos y notificador |
| `POST /api/auth/ingresar` | público | `{email, clave}` → token (12 h). Bloqueo 15 min tras 5 fallos |
| `POST /api/auth/clave` | personal | Cambio de contraseña (obligatorio con clave temporal); cierra las demás sesiones |
| `POST /api/auth/salir` · `GET /api/auth/yo` | todos | Cerrar sesión · datos de la sesión |
| `POST /api/app/codigo` | público | `{telefono}` → envía código de 6 dígitos si el número fue registrado por una clínica |
| `POST /api/app/ingresar` | público | `{telefono, codigo}` → token del propietario (30 días) |
| `GET /api/pacientes?buscar=` | personal | Lista de pacientes de la clínica |
| `POST /api/pacientes` | personal | Registra propietario (o reutiliza por teléfono) y mascota |
| `POST /api/pacientes/vincular` | personal | `{codigo}` del propietario → vincula una mascota atendida en otra clínica y ve su historial 24 h |
| `GET /api/pacientes/:id` | personal | Ficha; los actos sólo para roles clínicos |
| `POST /api/pacientes/:id/actos` · `PATCH /api/actos/:id` | clínicos | Crear y editar borrador |
| `POST /api/actos/:id/firmar` · `POST /api/actos/:id/adendas` | veterinario · clínicos | Firma (cierra el acto) · corrección posterior |
| `POST /api/pacientes/:id/vacunaciones` | clínicos | Con `proxima_en` y `recordar_dias_antes`, programa el recordatorio |
| `GET /api/recordatorios` | personal | Estado de los recordatorios |
| `GET/POST /api/citas` · `PATCH /api/citas/:id` | agenda | Agenda por rango de fechas; estados |
| `POST /api/pagos` · `GET /api/pagos?fecha=` | caja | Cobro (QR nace pendiente) · movimientos y totales |
| `POST /api/pagos/:id/conciliar` | admin, finanzas | Sólo pagos confirmados |
| `POST /api/pagos/aviso` | proveedor | Aviso del banco con cabecera `x-firma` = HMAC-SHA256 del cuerpo |
| `POST /api/pacientes/:id/archivos` · `GET /api/archivos/:id` | clínicos · clínicos y propietario | JPEG/PNG/WebP/PDF hasta 10 MB |
| `POST /api/usuarios` · `GET /api/auditoria` | admin_clinica | Alta con contraseña temporal · registro de acciones |
| `GET /api/accesos-soporte` · `POST /api/accesos-soporte/:id/aprobar` | admin_clinica | Revisar y aprobar (1–8 h) |
| `GET /api/clinica/exportar` | admin_clinica | Exportación completa en JSON (también con la cuenta suspendida) |
| `GET /api/app/mascotas` · `GET /api/app/mascotas/:id/carnet` | propietario | Mascotas y carnet |
| `POST /api/app/citas` · `POST /api/app/citas/:id/cancelar` | propietario | Solicitud en una clínica que atiende a la mascota |
| `POST /api/app/mascotas/:id/compartir` | propietario | Código de 8 caracteres, válido 15 min y de un solo uso |
| `GET /api/app/consentimientos` · `POST …/:id/revocar` | propietario | Autorizaciones vigentes |
| `GET/POST /api/ocoro/clinicas` · `PATCH /api/ocoro/clinicas/:id` | OCORO | Alta (con administrador y clave temporal), estado y contrato |
| `POST /api/ocoro/accesos-soporte` | OCORO | Solicitud con ticket y motivo |

## Servicios PetVida (003)

| Método y ruta | Roles | Descripción |
| --- | --- | --- |
| `GET /api/panel` | personal | Indicadores del panel: citas, pacientes, ingresos (sólo caja y administración), atendidos por mes, servicios en 90 días, más vendidos, pendientes |
| `GET /api/catalogo?tipo=` · `POST /api/catalogo` · `PATCH /api/catalogo/:id` | personal · admin_clinica | Lo que la clínica ofrece en la app: teleconsulta, planes, análisis, productos (con stock), hospedaje, paseos y transporte |
| `GET /api/ordenes?tipo=&mascota_id=` | personal | Órdenes de la clínica con ítems y pago. Recepción y finanzas ven `resultados: "reservado"` |
| `PATCH /api/ordenes/:id` | personal | `{estado}` según el flujo del servicio; `{resultados}` sólo veterinario o administración; `{personal, reporte}` en reservas |
| `GET /api/app/catalogo?tipo=` | propietario | Catálogo de las clínicas que atienden a sus mascotas (sin stock exacto) |
| `POST /api/app/ordenes` | propietario | `{clinica_id, tipo, mascota_id, items:[{catalogo_id, cantidad}], inicio, fin, entrega, direccion, nota, medio}` → `{ordenId, pagoId, total_centavos, vence_en}`. El total lo calcula la base |
| `GET /api/app/ordenes` · `POST /api/app/ordenes/:id/cancelar` | propietario | Sus órdenes (resultados sólo validados; sala de video sólo con pago confirmado) · desistir antes de pagar |

Flujos (la base rechaza cualquier otro paso con `409 KV020`; salir de `pendiente_pago` sin aviso del pago, `KV021`):

- Teleconsulta: `pendiente_pago → confirmada → en_curso → finalizada`. Al confirmarse el pago se crea la sala de video.
- Plan: `pendiente_pago → activa` (un mes; la renovación empieza al terminar el mes vigente).
- Análisis: `pendiente_pago → solicitado → muestra_tomada → en_proceso → resultado_listo` (requiere resultados; luego son inmutables, `KV024`).
- Producto: `pendiente_pago → pagado → preparando → en_camino | listo_retiro → entregado`. El stock se reserva al comprar y vuelve si se cancela o vence (`KV035` sin stock).
- Hospedaje, paseo y transporte: `pendiente_pago → por_confirmar → confirmada → en_curso → finalizada`. Hospedaje cobra por noche.

Un pago hecho desde la app nace pendiente (`origen = app`) con cualquier medio y vence a los 15 minutos; el aviso firmado del proveedor (`/api/pagos/aviso`) lo confirma y activa la orden.

## Cuidado integral (004)

| Ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET/PATCH /api/clinica/perfil` | personal / admin | Ficha pública: departamento, ciudad, teléfono, emergencias 24 h, directorio |
| `GET /api/directorio`, `GET /api/app/directorio` | personal / propietario | Clínicas PetVida con sus servicios (traspasos y emergencias en viaje) |
| `POST /api/app/urgencias` | propietario | Emergencia o ambulancia **sin pago previo**; a una clínica ajena sólo si es 24 h (historial 72 h) |
| `GET /api/ordenes?tipo=emergencia,ambulancia,domicilio` · `PATCH /api/ordenes/:id` | personal | Flujo de urgencias y visitas; `triage` (sólo veterinario/admin), `unidad`, `eta_min`; avisa a la familia |
| `GET/POST /api/tratamientos`, `POST /api/tratamientos/:id/cerrar`, `POST /api/dosis/:id` | veterinario (crear), clínico | Calendario de dosis generado por la base; recordatorio para dosis en casa |
| `GET /api/app/tratamientos`, `POST /api/app/dosis/:id` | propietario | Marca sólo dosis de casa, desde 2 h antes |
| `GET /api/traspasos`, `POST /api/traspasos/:id/resolver` | personal de la clínica destino | Acepta (recibe historial permanente) o rechaza |
| `GET/POST /api/app/traspasos`, `POST /api/app/traspasos/:id/cancelar` | propietario | Trasladar (el origen queda en sólo lectura) o sumar una segunda clínica |
| `GET /api/polizas`, `POST /api/reclamos`, `POST /api/reclamos/:id/estado` | personal | Cobertura por vigencia, departamento y saldo; respuesta de la aseguradora con N.º de autorización |
| `GET/POST /api/app/polizas`, `POST /api/app/polizas/:id/baja` | propietario | Registro de seguros externos (viaje, salud, accidentes) |
| `GET/POST /api/consejos`, `PATCH /api/consejos/:id`, `POST /api/consejos/:id/enviar` | personal | Biblioteca PetVida + de la clínica; envío individual o masivo (no repite en 30 días) |
| `GET /api/app/consejos`, `POST /api/app/consejos/:id/leido` | propietario | Recibidos y sugeridos por especie y edad; «Me sirvió» |

Errores nuevos: `KV040`–`KV042` urgencias, `KV050`–`KV053` traspasos, `KV060`–`KV065` seguros, `KV070`–`KV076` tratamientos, `KV080` consejos.

## Estados de una clínica

`piloto` y `activa` operan normalmente · `solo_lectura` bloquea escrituras · `suspendida` (mora) bloquea escrituras pero **permite exportar** · `baja` impide ingresar.

## Integración de pagos QR (para el proveedor)

1. Kuravet crea el cobro (`POST /api/pagos`, medio `qr`) y entrega `referenciaCobro` (el id del pago) al banco o agregador para generar el QR.
2. Al acreditarse, el proveedor envía `POST /api/pagos/aviso` con `{pago_id, referencia, monto_centavos}` y `x-firma` = HMAC-SHA256 hexadecimal del cuerpo exacto con el secreto `PAGOS_WEBHOOK_SECRETO`.
3. Respuestas: `200 confirmado` o `200 repetido` (idempotente) · `401` firma inválida · `409` monto distinto, vencido (15 min) o estado no pendiente.
