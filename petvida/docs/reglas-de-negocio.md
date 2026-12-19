# Reglas de negocio de PetVida

Cada regla se aplica en **la base de datos** (migraciones en `base-de-datos/migraciones/`). La API sólo traduce el error a un mensaje, y el simulador del navegador (`frontend/simulador/`) la reproduce para el prototipo. Si cambia una regla, cámbiela en los tres lugares, con una migración nueva, y agregue una prueba en `backend/test/`.

## Aislamiento, roles y privacidad (001, 002)

| Regla | Dónde |
| --- | --- |
| Una clínica sólo ve sus propios pacientes, citas, actos, cobros y archivos. Sin contexto de clínica no se lee ninguna fila | Políticas RLS (`002_seguridad.sql`), `kv.ctx_clinica()` |
| Recepción y finanzas no ven diagnósticos ni actos clínicos. Los veterinarios no ven la caja | Políticas por rol, `kv.ctx_rol()` |
| OCORO no ve datos clínicos ni cobros. El soporte entra con un acceso aprobado por la administración de la clínica (de 1 a 8 h), en sólo lectura, sin caja y auditado | `kv.accesos_soporte`, modo `soporte` en el contexto |
| Un acto clínico firmado no se modifica ni se borra: se corrige con una adenda | Disparador `trg_acto_inmutable` (KV001–KV003) |
| La auditoría sólo admite agregar registros, incluso para el dueño de la base | `trg_solo_agregar` (KV004) |
| El propietario comparte el historial con un código de 8 caracteres, válido 15 minutos y de un solo uso, y puede revocarlo | `kv.compartir_crear`, `kv.compartir_canjear`, `kv.consentimientos` |
| Ingreso: 5 contraseñas incorrectas bloquean la cuenta 15 minutos. Con clave temporal hay que cambiarla antes de seguir. El código SMS vence en 10 minutos | `kv.auth_*`, `backend/src/routes/auth.js` |
| Estados de la clínica: `piloto` y `activa` operan; `solo_lectura` y `suspendida` bloquean escrituras (suspendida permite exportar); `baja` impide ingresar | `kv.clinicas.estado` |

## Cobros y pagos (001, 003)

| Regla | Dónde |
| --- | --- |
| Un pago QR o hecho desde la app nace pendiente y sólo se confirma con el aviso firmado (HMAC-SHA256) del banco, por el monto exacto. Vence a los 15 minutos | `trg_pago_estado` (KV005–KV008), `kv.pagos_vencer()`, `routes/pagos.js` |
| El monto y la clínica de un pago no se cambian. Sólo se concilian pagos confirmados | `trg_pago_estado` |
| El total de una orden lo calcula la base, no el navegador | `kv.app_crear_orden` |

## Servicios PetVida (003)

| Servicio | Flujo de estados (otro paso → `KV020`) |
| --- | --- |
| Teleconsulta | `pendiente_pago → confirmada → en_curso → finalizada`. La sala de video se crea al confirmarse el pago |
| Plan de bienestar o seguro | `pendiente_pago → activa` por un mes; la renovación empieza al terminar el mes vigente |
| Análisis de laboratorio | `pendiente_pago → solicitado → muestra_tomada → en_proceso → resultado_listo`. Los resultados son obligatorios y luego inmutables (KV024). Recepción y finanzas ven «reservado» |
| Tienda | `pendiente_pago → pagado → preparando → en_camino \| listo_retiro → entregado`. El stock se reserva al comprar y vuelve si la compra se cancela o vence (KV035) |
| Hospedaje, paseo y transporte | `pendiente_pago → por_confirmar → confirmada → en_curso → finalizada`. El hospedaje cobra por noche, con un máximo de 60 |

Salir de `pendiente_pago` sin el aviso del pago → `KV021`. Un servicio por orden; en la tienda, de 1 a 20 unidades por producto (KV034).

## Cuidado integral (004)

| Regla | Dónde |
| --- | --- |
| **Urgencias sin pago previo:** emergencia y ambulancia se piden con el botón SOS y se cobran en la clínica (pago `en_clinica`). Una sola urgencia abierta por mascota (KV041). Hay que describir qué le pasa (KV042) | `kv.app_solicitar_urgencia` |
| **Emergencia en viaje:** una clínica que no atiende a la mascota sólo recibe la urgencia si atiende 24 h (KV040). Al pedirla, esa clínica ve el historial durante 72 h | `kv.app_solicitar_urgencia`, `kv.vincular_paciente` |
| Flujos: domicilio `por_confirmar → confirmada → en_camino → en_curso → finalizada`; ambulancia `solicitada → asignada → en_camino → en_sitio → (trasladando) → finalizada`; emergencia `alerta → recibida → en_atencion → finalizada \| derivada`. El triaje sólo lo marca el personal clínico | `kv.orden_transicion` |
| La visita a domicilio se paga en línea y exige dirección (KV037) | `kv.app_crear_orden` |
| **Tratamiento ambulatorio:** sólo un veterinario lo indica (KV070), para un paciente activo de su clínica (KV071), con 1 a 8 indicaciones, una frecuencia de 4 a 168 h y 1 a 90 días (KV072). La base genera el calendario de dosis y los recordatorios de las dosis en casa | `kv.tratamiento_crear` |
| La familia marca sólo las dosis en casa, y desde 2 h antes de la hora (KV073–KV076) | `kv.dosis_registrar` |
| **Traspaso:** lo pide el propietario y lo acepta la clínica destino, que recibe el historial permanente. Con «trasladar», la clínica de origen queda en sólo lectura (`pacientes_clinica.estado = 'trasladado'`) y se cancelan sus recordatorios pendientes. También se puede sumar una segunda clínica sin dejar la primera (KV050–KV053) | `kv.app_solicitar_traspaso`, `kv.traspaso_resolver`, `kv.clinica_atiende` |
| **Seguros externos:** la póliza cubre si está activa, vigente ese día, incluye el departamento de la clínica y le queda saldo (tope). Autorizar un reclamo exige el número de autorización (KV060–KV065) | `kv.poliza_cobertura`, `kv.reclamo_crear`, `kv.reclamo_estado` |
| **Consejos:** biblioteca global de 18 consejos (clínica nula) más los propios de cada clínica. Un mismo consejo no se repite a una mascota antes de 30 días. El envío masivo por SMS sólo llega a quien aceptó promociones. Un consejo inexistente o inactivo responde KV080 | `kv.consejos_enviar`, `kv.app_consejo_leido` |
| **Ficha pública de la clínica:** departamento, ciudad, teléfono, emergencias 24 h y aparición en el directorio. Sin departamento, las pólizas limitadas a ciertos departamentos figuran como «no cubre» | `kv.clinica_actualizar_perfil`, `kv.directorio_clinicas` |

## Catálogo de códigos de error

Generado a partir de las migraciones. La API responde con `{ error, mensaje }` y el código al inicio del mensaje.

| Código | Mensajes | Función (migración) |
| --- | --- | --- |
| `KV001` | los actos clínicos no se eliminan · las órdenes no se eliminan | `trg_acto_inmutable` (001), `trg_orden` (003) |
| `KV002` | acto firmado; registre una adenda | `trg_acto_inmutable` (001) |
| `KV003` | no se puede cambiar la clínica ni la mascota de un acto | `trg_acto_inmutable` (001) |
| `KV004` | … es de sólo agregar | `trg_solo_agregar` (001) |
| `KV005` | un pago QR nace pendiente · un pago en línea o QR nace pendiente | `trg_pago_estado` (001), `trg_pago_estado` (003) |
| `KV006` | transición de pago no permitida: … -> … | `trg_pago_estado` (001), `trg_pago_estado` (003) |
| `KV007` | un pago QR sólo se confirma con el aviso del proveedor · este pago sólo se confirma con el aviso del proveedor | `trg_pago_estado` (001), `trg_pago_estado` (003) |
| `KV008` | no se puede cambiar el monto ni la clínica de un pago | `trg_pago_estado` (001), `trg_pago_estado` (003) |
| `KV010` | mascota ajena | `compartir_crear` (002), `app_crear_orden` (003), `app_crear_orden` (004), `app_solicitar_urgencia` (004) … |
| `KV011` | sólo personal de una clínica · sólo la administración de la clínica · sin permiso · sólo administración, veterinaria o recepción … | `compartir_canjear` (002), `clinica_actualizar_perfil` (004), `directorio_clinicas` (004), `traspasos_clinica` (004) … |
| `KV012` | código inválido o vencido | `compartir_canjear` (002) |
| `KV020` | paso no permitido para …: … -> … | `trg_orden` (003) |
| `KV021` | la orden se activa sólo cuando el banco confirma el pago | `trg_orden` (003) |
| `KV022` | no se puede cambiar el tipo, la clínica, el cliente, la mascota ni el total de una orden | `trg_orden` (003) |
| `KV023` | sólo los análisis llevan resultados · sólo veterinarios o administración registran resultados | `trg_orden` (003) |
| `KV024` | resultados validados; no se modifican | `trg_orden` (003) |
| `KV025` | cargue los resultados antes de validarlos | `trg_orden` (003) |
| `KV026` | orden no encontrada · la orden ya fue pagada; pida la cancelación a su clínica · la clínica ya está atendiendo la urgencia; llámela para cancelar | `app_cancelar_orden` (003), `app_cancelar_orden` (004) |
| `KV030` | sólo propietarios | `app_crear_orden` (003), `app_crear_orden` (004), `app_solicitar_urgencia` (004) |
| `KV031` | servicio desconocido · elija la mascota · las urgencias se piden con el botón de emergencia y se pagan en la clínica · tipo de urgencia desconocido | `app_crear_orden` (003), `app_crear_orden` (004), `app_solicitar_urgencia` (004) |
| `KV032` | esa clínica no atiende a su mascota | `app_crear_orden` (003), `app_crear_orden` (004) |
| `KV033` | la clínica no está recibiendo pedidos | `app_crear_orden` (003), `app_crear_orden` (004), `app_solicitar_urgencia` (004) |
| `KV034` | un producto o servicio no está disponible · cantidad entre 1 y 20 · un servicio por orden · la orden está vacía … | `app_crear_orden` (003), `app_crear_orden` (004) |
| `KV035` | sin stock suficiente de … | `app_crear_orden` (003), `app_crear_orden` (004) |
| `KV036` | elija una fecha y hora futuras · la salida debe ser posterior al ingreso · máximo 60 noches | `app_crear_orden` (003), `app_crear_orden` (004) |
| `KV037` | elija delivery o retiro en la clínica · indique la dirección de entrega · indique la dirección de la visita · indique dónde recoger a su mascota | `app_crear_orden` (003), `app_crear_orden` (004), `app_solicitar_urgencia` (004) |
| `KV038` | medio de pago no válido | `app_crear_orden` (003), `app_crear_orden` (004) |
| `KV040` | esa clínica no ofrece … por PetVida · esa clínica no atiende a su mascota; elija una con emergencias 24 h | `app_solicitar_urgencia` (004) |
| `KV041` | ya hay una urgencia abierta para esta mascota | `app_solicitar_urgencia` (004) |
| `KV042` | cuéntenos brevemente qué le pasa | `app_solicitar_urgencia` (004) |
| `KV050` | modo no válido · esa clínica no está recibiendo pacientes por PetVida · esa clínica ya atiende a su mascota | `app_solicitar_traspaso` (004) |
| `KV051` | ya hay un traspaso pendiente para esta mascota | `app_solicitar_traspaso` (004) |
| `KV052` | elija la clínica actual de la que se traslada | `app_solicitar_traspaso` (004) |
| `KV053` | solicitud no encontrada o ya resuelta | `app_cancelar_traspaso` (004), `traspaso_resolver` (004) |
| `KV060` | la póliza no cubre esta atención: … | `reclamo_crear` (004) |
| `KV062` | el monto supera el saldo disponible de la póliza | `reclamo_crear` (004), `reclamo_estado` (004) |
| `KV063` | registre el número de autorización de la aseguradora | `reclamo_estado` (004) |
| `KV064` | póliza no encontrada · la atención indicada no corresponde · reclamo no encontrado | `poliza_cobertura` (004), `reclamo_crear` (004), `reclamo_estado` (004) |
| `KV065` | paso no permitido: … -> … | `reclamo_estado` (004) |
| `KV070` | sólo un veterinario indica tratamientos | `tratamiento_crear` (004) |
| `KV071` | la mascota no es paciente activo de su clínica | `tratamiento_crear` (004) |
| `KV072` | indique entre 1 y 8 medicamentos o procedimientos · cada indicación necesita medicamento y dosis · frecuencia entre 4 y 168 horas y duración entre 1 y 90 días · lugar no válido … | `tratamiento_crear` (004) |
| `KV073` | estado no válido · dosis no encontrada · sólo el equipo clínico de la clínica que indicó el tratamiento · esta dosis ya fue registrada … | `dosis_registrar` (004), `tratamiento_cerrar` (004) |
| `KV074` | el tratamiento ya no está activo · estado no válido | `dosis_registrar` (004), `tratamiento_cerrar` (004) |
| `KV075` | esta dosis la aplica la clínica | `dosis_registrar` (004) |
| `KV076` | todavía no es la hora de esta dosis | `dosis_registrar` (004) |
| `KV080` | consejo no disponible · consejo no encontrado | `consejos_enviar` (004), `app_consejo_leido` (004) |
