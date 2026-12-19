# Catálogo de interfaces (generado)

> Generado por `node herramientas/documentar-interfaces.mjs` desde `frontend/manifiesto.json`. Vuelva a generarlo cuando agregue o mueva archivos.

Columnas: **Define** = claves que el archivo registra (vista/pantalla = qué se dibuja, carga = qué datos pide antes, cajón = panel lateral, acción/formulario/cambio = eventos `data-a`, `data-f`, `data-cambio`). **API** = rutas que llama.

## Web · portal de la clínica y de OCORO

| Archivo | Qué es | Define | API |
| --- | --- | --- | --- |
| `web/estructura/portal.js` | Estructura del portal (clínica y OCORO): menú lateral por rol, marco, cabecera de pantalla. |  |  |
| `web/vistas/clinica/inicio.js` | Clínica · Panel de inicio: indicadores, gráficos, tareas pendientes y alerta de emergencias. | carga: `inicio`<br>vista: `inicio` | `GET /api/panel`<br>`GET /api/citas` |
| `web/vistas/clinica/agenda.js` | Clínica · Agenda del día y de la semana. | carga: `agenda`<br>vista: `agenda` | `GET /api/citas`<br>`GET /api/pacientes` |
| `web/vistas/clinica/pacientes.js` | Clínica · Lista y búsqueda de pacientes. | carga: `pacientes`<br>vista: `pacientes` | `GET /api/pacientes` |
| `web/vistas/clinica/ficha-paciente.js` | Clínica · Ficha del paciente: historia clínica, vacunas, citas, cobros, tratamientos y seguros. | carga: `ficha`<br>vista: `ficha` | `GET /api/pacientes/`<br>`GET /api/tratamientos`<br>`GET /api/polizas` |
| `web/vistas/clinica/caja.js` | Clínica · Caja: cobros del día, QR, efectivo y conciliación. | carga: `caja`<br>vista: `caja` | `GET /api/pagos`<br>`GET /api/pacientes` |
| `web/vistas/clinica/recordatorios.js` | Clínica · Recordatorios programados y enviados. | carga: `recordatorios`<br>vista: `recordatorios` | `GET /api/recordatorios` |
| `web/vistas/clinica/administracion.js` | Clínica · Administración: usuarios, accesos de soporte y exportación de datos. | carga: `admin`<br>vista: `admin` | `GET /api/usuarios`<br>`GET /api/accesos-soporte`<br>`GET /api/auditoria` |
| `web/vistas/ocoro/clinicas.js` | OCORO · Clínicas afiliadas: alta, estado y planes. | carga: `clinicas`<br>vista: `clinicas` | `GET /api/ocoro/clinicas` |
| `web/vistas/ocoro/soporte.js` | OCORO · Soporte: accesos autorizados por las clínicas (sólo lectura). | carga: `soporte`<br>vista: `soporte` | `GET /api/ocoro/clinicas` |
| `web/vistas/ocoro/auditoria.js` | OCORO · Auditoría de la plataforma. | carga: `auditoria`<br>vista: `auditoria` | `GET /api/ocoro/auditoria` |
| `web/componentes/graficos.js` | Gráficos SVG del panel (barras y dona) y variación porcentual. |  |  |
| `web/componentes/citas.js` | Componentes de cita: fila de la agenda y botones de acción. |  |  |
| `web/componentes/acto-y-qr.js` | Componentes: tarjeta de acto clínico (firmado o borrador) y cobro QR. |  |  |
| `web/cajones/pacientes.js` | Cajones: registrar paciente y vincular paciente con código del propietario. | cajón: `paciente` `vincular` |  |
| `web/cajones/actos-clinicos.js` | Cajones: acto clínico, firma y adenda. | cajón: `acto` `firmar` `adenda` |  |
| `web/cajones/vacunas.js` | Cajón: registrar vacuna. | cajón: `vacuna` |  |
| `web/cajones/citas.js` | Cajón: nueva cita. | cajón: `cita` |  |
| `web/cajones/ocoro-clinica.js` | Cajón: alta de clínica (OCORO). | cajón: `clinica` |  |
| `web/servicios/ordenes.js` | Servicios PetVida: pasos permitidos por tipo de orden, botones y filtros. |  |  |
| `web/vistas/servicios/teleconsultas.js` | Servicios · Teleconsultas. | carga: `teleconsultas`<br>vista: `teleconsultas` | `GET /api/ordenes` |
| `web/vistas/servicios/laboratorio.js` | Servicios · Laboratorio: solicitudes, muestras y resultados. | carga: `laboratorio`<br>vista: `laboratorio` | `GET /api/ordenes` |
| `web/vistas/servicios/planes.js` | Servicios · Planes de bienestar y seguro PetVida. | carga: `planes`<br>vista: `planes` | `GET /api/ordenes`<br>`GET /api/catalogo` |
| `web/vistas/servicios/tienda.js` | Servicios · Tienda con entrega: pedidos e inventario. | carga: `tienda`<br>vista: `tienda` | `GET /api/ordenes`<br>`GET /api/catalogo` |
| `web/vistas/servicios/reservas.js` | Servicios · Hospedaje, paseos y transporte. | carga: `reservas`<br>vista: `reservas` | `GET /api/ordenes` |
| `web/vistas/servicios/catalogo-precios.js` | Servicios · Catálogo y precios, domicilio y urgencias, y ficha pública de la clínica. | carga: `catalogo`<br>vista: `catalogo` | `GET /api/catalogo`<br>`GET /api/clinica/perfil` |
| `web/servicios/laboratorio-y-tienda.js` | Servicios: iconos de productos, plantillas de análisis de laboratorio e informe de resultados. |  |  |
| `web/cajones/servicios.js` | Cajones de servicios: resultados de laboratorio, informe, personal asignado y producto o servicio del catálogo. | cajón: `resultados` `informe` `personal` `item` |  |
| `web/cuidado/comun.js` | Cuidado integral: pasos de domicilio, emergencia y ambulancia, etiquetas, triaje y ficha pública de la clínica. |  |  |
| `web/vistas/cuidado/emergencias.js` | Cuidado · Emergencias y ambulancia: tablero en vivo con triaje. | carga: `emergencias`<br>vista: `emergencias` | `GET /api/ordenes` |
| `web/vistas/cuidado/domicilio.js` | Cuidado · Visitas a domicilio. | carga: `domicilio`<br>vista: `domicilio` | `GET /api/ordenes` |
| `web/vistas/cuidado/tratamientos.js` | Cuidado · Tratamientos ambulatorios y calendario de dosis. | carga: `tratamientos`<br>vista: `tratamientos` | `GET /api/tratamientos`<br>`GET /api/pacientes` |
| `web/vistas/cuidado/traspasos.js` | Cuidado · Traspasos de pacientes entre clínicas. | carga: `traspasos`<br>vista: `traspasos` | `GET /api/traspasos` |
| `web/vistas/cuidado/seguros-externos.js` | Cuidado · Seguros externos y reclamos. | carga: `seguros`<br>vista: `seguros` | `GET /api/polizas` |
| `web/vistas/cuidado/consejos.js` | Cuidado · Consejos para las familias (biblioteca y envíos). | carga: `consejos`<br>vista: `consejos` | `GET /api/consejos`<br>`GET /api/pacientes` |
| `web/cuidado/ficha-pestanas.js` | Cuidado integral: pestañas de tratamientos y seguros en la ficha del paciente. |  |  |
| `web/cajones/cuidado.js` | Cajones del cuidado integral: unidad de ambulancia, tratamientos, traspasos, reclamos y consejos. | cajón: `unidad` `tratamiento` `nuevo-tratamiento` `rechazar-traspaso` `reclamo` `reclamo-estado` `enviar-consejo` `nuevo-consejo` |  |
| `web/cuidado/tablero-urgencias.js` | Cuidado integral: actualización automática del tablero de urgencias (cada 8 s). |  | `GET /api/ordenes`<br>`GET /api/panel` |
| `web/eventos/acciones.js` | Acciones del portal: ficha, agenda, actos, caja, soporte, exportación y órdenes. | acción: `ficha` `ficha-tab` `admin-tab` `cita-estado` `ag-dia` `firmar` `editar-firmado` `agendar-desde-ficha` `cobrar-desde-ficha` `medio` `aviso-banco` `cerrar-qr` `ver-qr` `conciliar` `aprobar` `exportar` `copiar-export` `descargar-export` `cerrar-clave` `cerrar-clave-clinica` `entrar-soporte` `salir-soporte` `orden-estado` `ver-informe` `mas-filas` `item-activo` | `PATCH /api/citas/`<br>`POST /api/actos/:id/firmar`<br>`PATCH /api/actos/`<br>`POST /api/demo/aviso-banco`<br>`POST /api/pagos/:id/conciliar`<br>`POST /api/accesos-soporte/:id/aprobar`<br>`GET /api/clinica/exportar`<br>`GET /api/auth/yo`<br>`PATCH /api/ordenes/`<br>`PATCH /api/catalogo/` |
| `web/eventos/formularios.js` | Formularios del portal: pacientes, actos, vacunas, citas, cobros, usuarios, accesos y catálogo. | formulario: `buscar-global` `paciente` `vincular` `acto` `adenda` `vacuna` `cita` `cobro` `usuario` `clinica` `acceso` `resultados` `personal` `item` `stock` | `POST /api/pacientes`<br>`POST /api/pacientes/vincular`<br>`PATCH /api/actos/`<br>`POST /api/pacientes/:id/actos`<br>`POST /api/actos/:id/adendas`<br>`POST /api/pacientes/:id/vacunaciones`<br>`POST /api/citas`<br>`POST /api/pagos`<br>`POST /api/usuarios`<br>`POST /api/ocoro/clinicas`<br>`POST /api/ocoro/accesos-soporte`<br>`PATCH /api/ordenes/`<br>`PATCH /api/catalogo/`<br>`POST /api/catalogo` |
| `web/eventos/cambios.js` | Campos del portal que cambian la pantalla al seleccionarse (fechas, filtros, estado de clínica). | cambio: `ag-fecha` `ag-canceladas` `caja-fecha` `estado-clinica` `item-tipo` | `PATCH /api/ocoro/clinicas/` |
| `web/eventos/cuidado-acciones.js` | Cuidado integral: acciones del portal (triaje, traspasos, reclamos, dosis, consejos). | acción: `triaje` `traspaso-aceptar` `reclamo-pagado` `dosis` `trat-cerrar` `mas-meds` `cat-consejo` `consejo-activo` | `PATCH /api/ordenes/`<br>`POST /api/traspasos/:id/resolver`<br>`POST /api/reclamos/:id/estado`<br>`POST /api/dosis/`<br>`POST /api/tratamientos/:id/cerrar`<br>`PATCH /api/consejos/` |
| `web/eventos/cuidado-formularios.js` | Cuidado integral: formularios del portal (ficha pública, unidad, tratamiento, reclamos, consejos). | formulario: `perfil` `unidad` `tratamiento` `rechazar-traspaso` `reclamo` `reclamo-estado` `enviar-consejo` `nuevo-consejo` | `PATCH /api/clinica/perfil`<br>`GET /api/auth/yo`<br>`PATCH /api/ordenes/`<br>`POST /api/tratamientos`<br>`POST /api/traspasos/:id/resolver`<br>`POST /api/reclamos`<br>`POST /api/reclamos/:id/estado`<br>`POST /api/consejos/:id/enviar`<br>`POST /api/consejos` |

## Móvil · app del propietario

| Archivo | Qué es | Define | API |
| --- | --- | --- | --- |
| `movil/estructura/app.js` | Estructura de la app del propietario: datos comunes, marco de teléfono, navegación inferior y total del carrito. |  | `GET /api/app/catalogo`<br>`GET /api/app/mascotas`<br>`GET /api/app/ordenes` |
| `movil/pantallas/inicio.js` | Inicio: botón SOS, mascotas, dosis de hoy, consejos y atajos. | carga: `inicio_app`<br>pantalla: `inicio` |  |
| `movil/pantallas/mascotas.js` | Mis mascotas. | carga: `mascotas`<br>pantalla: `mascotas` |  |
| `movil/pantallas/historial.js` | Historial clínico de la mascota. | carga: `historial`<br>pantalla: `historial` | `GET /api/app/mascotas/:id/carnet` |
| `movil/pantallas/pedir-cita.js` | Pedir cita. | carga: `pedir`<br>lista: `pedir`<br>pantalla: `pedir` |  |
| `movil/pantallas/teleconsulta.js` | Teleconsulta: horario y pago. | carga: `teleconsulta`<br>lista: `teleconsulta`<br>pantalla: `teleconsulta` |  |
| `movil/pantallas/tienda.js` | Tienda. | carga: `tienda_app`<br>lista: `tienda_app`<br>pantalla: `tienda_app` | `GET /api/app/catalogo` |
| `movil/pantallas/carrito.js` | Carrito y entrega. | carga: `carrito`<br>lista: `carrito`<br>pantalla: `carrito` |  |
| `movil/pantallas/plan-bienestar.js` | Plan de bienestar y seguro PetVida. | carga: `seguro`<br>lista: `seguro`<br>pantalla: `seguro` |  |
| `movil/pantallas/laboratorio.js` | Análisis de laboratorio. | carga: `laboratorio_app`<br>lista: `laboratorio_app`<br>pantalla: `laboratorio_app` |  |
| `movil/pantallas/hospedaje-paseo-transporte.js` | Hospedaje, paseos y transporte. | carga: `servicios_app`<br>lista: `servicios_app`<br>pantalla: `servicios_app` |  |
| `movil/pantallas/compartir-historial.js` | Compartir historial con otra clínica (código temporal y revocación). | carga: `compartir`<br>pantalla: `compartir` |  |
| `movil/pantallas/actividad.js` | Actividad: órdenes, pagos y avisos. | carga: `actividad`<br>pantalla: `actividad` | `GET /api/app/mascotas/:id/carnet` |
| `movil/pantallas/perfil.js` | Perfil del propietario. | carga: `perfil`<br>pantalla: `perfil` | `GET /api/app/consentimientos` |
| `movil/pantallas/pago.js` | Pago (QR, tarjeta o billetera). | carga: `pago`<br>lista: `pago`<br>pantalla: `pago` |  |
| `movil/cuidado/comun.js` | Cuidado integral: datos, síntomas, primeros auxilios, dosis de hoy y consejos. |  | `GET /api/app/consejos`<br>`GET /api/app/tratamientos`<br>`GET /api/app/directorio`<br>`GET /api/app/polizas` |
| `movil/pantallas/cuidado/urgencia.js` | Cuidado · Emergencia y ambulancia: pedido y seguimiento. | carga: `urgencia`<br>lista: `urgencia`<br>pantalla: `urgencia` |  |
| `movil/pantallas/cuidado/visita-domicilio.js` | Cuidado · Visita a domicilio. | carga: `domicilio_app`<br>lista: `domicilio_app`<br>pantalla: `domicilio_app` |  |
| `movil/pantallas/cuidado/tratamiento.js` | Cuidado · Tratamiento en casa y dosis. | carga: `tratamiento_app`<br>lista: `tratamiento_app`<br>pantalla: `tratamiento_app` |  |
| `movil/pantallas/cuidado/consejos.js` | Cuidado · Consejos de alimentación, cuidado y recreación. | carga: `consejos_app`<br>lista: `consejos_app`<br>pantalla: `consejos_app` |  |
| `movil/pantallas/cuidado/cambio-de-clinica.js` | Cuidado · Cambiar de veterinaria (traspaso con historial). | carga: `traslado_app`<br>lista: `traslado_app`<br>pantalla: `traslado_app` | `GET /api/app/traspasos` |
| `movil/pantallas/cuidado/seguros-externos.js` | Cuidado · Seguros externos y de viaje. | carga: `polizas_app`<br>lista: `polizas_app`<br>pantalla: `polizas_app` |  |
| `movil/cuidado/seguimiento-urgencia.js` | Cuidado integral: seguimiento de la urgencia (cada 6 s) y aviso al cambiar de estado. |  | `GET /api/app/ordenes` |
| `movil/eventos/navegacion-app.js` | Navegación de la app y apertura del pago. |  |  |
| `movil/eventos/acciones.js` | Acciones de la app: mascotas, citas, teleconsulta, tienda, carrito, pagos, compartir. | acción: `mascota-sel` `app-dia` `app-hora` `tele-dia` `tele-hora` `tele-pagar` `tienda-cat` `carrito-mas` `carrito-menos` `entrega` `carrito-pagar` `plan-pagar` `lab-pagar` `reserva-tipo` `reserva-pagar` `medio-app` `confirmar-pago` `simular-pasarela` `cancelar-orden` `informe-app` `app-cancelar` `app-compartir` `generar-codigo` `revocar` | `POST /api/app/ordenes`<br>`POST /api/demo/aviso-banco`<br>`POST /api/app/ordenes/:id/cancelar`<br>`POST /api/app/citas/:id/cancelar`<br>`POST /api/app/consentimientos/:id/revocar`<br>`POST /api/app/mascotas/:id/compartir` |
| `movil/eventos/formularios.js` | Formularios de la app: pedir cita. | formulario: `app-cita` | `POST /api/app/citas` |
| `movil/eventos/cambios.js` | Campos de la app que cambian la pantalla (promociones, clínica, fechas de reserva). | cambio: `promos` `tienda-clinica` `reserva-dia` `reserva-hasta` `reserva-hora` | `PATCH /api/app/preferencias` |
| `movil/eventos/cuidado-acciones.js` | Cuidado integral: acciones de la app (urgencia, domicilio, dosis, consejos, traspaso, seguros). | acción: `urg-tipo` `urg-sintoma` `urg-clinica` `urg-pedir` `dom-item` `dom-dia` `dom-hora` `dom-pagar` `app-dosis` `cons-util` `cons-leido` `tras-mascota` `tras-modo` `tras-destino` `tras-enviar` `tras-cancelar` `pol-form` `pol-baja` | `POST /api/app/urgencias`<br>`POST /api/app/dosis/`<br>`POST /api/app/consejos/:id/leido`<br>`POST /api/app/traspasos`<br>`POST /api/app/traspasos/:id/cancelar`<br>`POST /api/app/polizas/:id/baja` |
| `movil/eventos/cuidado-formularios.js` | Cuidado integral: formulario de póliza externa. | formulario: `app-poliza` | `POST /api/app/polizas` |
| `movil/eventos/cuidado-cambios.js` | Cuidado integral: departamento y clínica en urgencia y traspaso. | cambio: `urg-depto` `tras-depto` `tras-origen` |  |

## Compartido · base común de web y móvil

| Archivo | Qué es | Define | API |
| --- | --- | --- | --- |
| `compartido/nucleo/constantes.js` | Encabezado de la app, zona horaria y grupos de roles (igual que en la API). |  |  |
| `compartido/nucleo/formatos.js` | Utilidades: selección del DOM, escape de HTML, fechas en hora de Bolivia, montos en bolivianos y edad. |  |  |
| `compartido/nucleo/catalogos.js` | Catálogos de etiquetas y estados: especies, roles, actos, citas, pagos, vacunas, servicios, órdenes, departamentos y consejos. |  |  |
| `compartido/componentes/chips-y-avatares.js` | Chips de estado, avatares, estado de vacunas y planes, y verificación de rol del usuario. |  |  |
| `compartido/componentes/iconos.js` | Iconos de trazo propio (24×24) e icono de cada servicio. |  |  |
| `compartido/componentes/marca.js` | Marca PetVida: huella con almohadilla en forma de corazón. |  |  |
| `compartido/componentes/ilustraciones-kawaii.js` | Ilustraciones kawaii dibujadas en SVG: caritas de mascotas por especie, escenas y decoraciones. |  |  |
| `compartido/nucleo/estado.js` | Estado global de la interfaz (S) y su guardado en la sesión del navegador. |  |  |
| `compartido/nucleo/api.js` | Cliente de la API: usa el servidor real (/api) o el simulador KVSim; avisos y manejo de errores. |  |  |
| `compartido/nucleo/sesion.js` | Arranque, detección de servidor o simulación, inicio y fin de sesión. |  | `GET /api/auth/yo`<br>`POST /api/auth/salir` |
| `compartido/nucleo/navegacion.js` | Registros de pantallas (CARGAS, VISTAS, APP, CAJONES), navegación y dibujo general (render). |  |  |
| `compartido/pantallas/entrada.js` | Pantalla de entrada: cuentas de demostración, ingreso con contraseña o código, y cambio de clave. |  |  |
| `compartido/componentes/qr-ilustrativo.js` | Dibujo del QR ilustrativo de cobro (patrón determinista, no pagable). |  |  |
| `compartido/nucleo/reloj-y-sondeos.js` | Reloj de la interfaz y sondeos periódicos (cobro QR en caja, pagos en la app y TIC_EXTRA). |  | `GET /api/pagos`<br>`GET /api/app/ordenes` |
| `compartido/demo/mensajes-de-prueba.js` | Modo demostración: lectura de los SMS/WhatsApp simulados, notificaciones en pantalla y copiar. |  | `GET /api/demo/mensajes` |
| `compartido/cajones/mensajes-enviados.js` | Cajón «Mensajes enviados» del modo demostración. | cajón: `bandeja` |  |
| `compartido/cajones/guia-demostracion.js` | Cajón de la guía de demostración (recorrido paso a paso por las cuentas). | cajón: `guia` |  |
| `compartido/eventos/registro.js` | Registros de eventos: A (clic en [data-a]), F (envío de form[data-f]) y C (cambio en [data-cambio]). |  |  |
| `compartido/eventos/acciones.js` | Acciones comunes: entrada, cuentas, navegación, pestañas, cajones, guía y copiar. | acción: `entrada-tab` `cuenta` `cuenta-guia` `otro-tel` `reenviar` `salir` `guia` `bandeja` `cerrar-cajon` `nada` `nav` `tab` `cajon` `copiar` `app-ir` | `POST /api/auth/salir` |
| `compartido/eventos/sesion.js` | Ingreso a cuentas de demostración, con contraseña o con código por SMS. |  | `POST /api/auth/ingresar`<br>`POST /api/app/codigo` |
| `compartido/eventos/utilidades-formularios.js` | Conversión de números escritos en formularios (coma o punto decimal). |  |  |
| `compartido/eventos/formularios.js` | Formularios de ingreso, código de un solo uso y cambio de clave. | formulario: `ingresar` `codigo` `otp` `clave` | `POST /api/app/ingresar`<br>`POST /api/auth/clave` |
| `compartido/eventos/escuchas.js` | Escuchas del documento (clic, envío, cambio, búsqueda y Escape) que despachan a A, F y C. |  |  |
| `compartido/arranque.js` | Arranque de la interfaz. |  |  |
| `compartido/eventos/cuidado-envolturas.js` | Cuidado integral: títulos de cajones nuevos, mensajes al avanzar órdenes y acceso directo a la urgencia. |  | `PATCH /api/ordenes/` |
| `compartido/eventos/cuidado-escuchas.js` | Cuidado integral: escucha de campos que actualizan la pantalla al escribir. |  |  |

## Estilos (`frontend/estilos/`, en este orden)

- `01-tema-y-tokens.css`
- `02-huellitas-decorativas.css`
- `03-marca.css`
- `04-barra-demostracion.css`
- `05-controles.css`
- `06-estados.css`
- `07-superficies.css`
- `08-portal.css`
- `09-graficos.css`
- `10-ficha-y-actos.css`
- `11-laboratorio.css`
- `12-caja-y-qr.css`
- `13-entrada.css`
- `14-app-propietario.css`
- `15-urgencias.css`
- `16-tratamientos.css`
- `17-seguros-externos.css`
- `18-consejos.css`
- `19-capas-y-cajones.css`

## Simulador (`frontend/simulador/`, en este orden)

- `00-encabezado.js`
- `nucleo/utilidades.js`
- `datos/demo-base.js`
- `nucleo/reglas-de-acceso.js`
- `nucleo/enrutador.js`
- `rutas/autenticacion.js`
- `rutas/pacientes.js`
- `rutas/actos-clinicos.js`
- `rutas/vacunas-y-recordatorios.js`
- `rutas/agenda.js`
- `rutas/cobros.js`
- `rutas/administracion-clinica.js`
- `rutas/app-propietario.js`
- `rutas/ocoro.js`
- `rutas/herramientas-demo.js`
- `nucleo/ordenes-de-servicio.js`
- `rutas/servicios.js`
- `datos/demo-servicios.js`
- `nucleo/cuidado-integral.js`
- `rutas/cuidado/ficha-publica.js`
- `rutas/cuidado/urgencias.js`
- `rutas/cuidado/tratamientos.js`
- `rutas/cuidado/traspasos.js`
- `rutas/cuidado/seguros-externos.js`
- `rutas/cuidado/consejos.js`
- `datos/demo-cuidado.js`
- `nucleo/despacho.js`
