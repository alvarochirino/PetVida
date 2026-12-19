# Interfaces de PetVida: web y móvil

Hay tres portales en una misma página. El portal se elige al ingresar:

| Portal | Quién | Plataforma | Carpeta |
| --- | --- | --- | --- |
| Clínica | Administración, veterinaria, recepción y finanzas | Web (escritorio y tableta) | `frontend/src/web/` |
| OCORO | Administración y mesa de soporte de OCORO | Web | `frontend/src/web/vistas/ocoro/` |
| App del propietario | Familias dueñas de mascotas | Móvil (celular; en escritorio se ve dentro de un marco de teléfono) | `frontend/src/movil/` |

En [interfaces-catalogo.md](interfaces-catalogo.md) está el detalle de cada archivo: qué pantallas, cajones y eventos define y qué rutas de la API llama.

## Entrada (compartida)

`src/compartido/pantallas/entrada.js` tiene tres pestañas: Veterinaria, Dueños de mascotas y OCORO.

- **Personal de la clínica y de OCORO:** ingresa con correo y contraseña. La primera vez se pide cambiar la clave temporal.
- **Propietarios:** ingresan con su celular y un código de 6 dígitos que llega por SMS. Sólo pueden entrar los números que una clínica registró.
- **Modo demostración:** muestra las cuentas ficticias, la guía y los mensajes enviados.

## Portal web de la clínica

Menú lateral definido en `src/web/estructura/portal.js` (`navsPortal`). Las columnas indican qué rol ve cada pantalla.

| Sección | Pantalla | Archivo (`src/web/vistas/`) | Admin. | Veterinaria | Recepción | Finanzas | Soporte OCORO* |
| --- | --- | --- | :-: | :-: | :-: | :-: | :-: |
| — | Inicio (panel, gráficos, tareas, alerta de urgencias) | `clinica/inicio.js` | ✓ | ✓ | ✓ | ✓ | ✓ |
| Atención | Emergencias (tablero en vivo, triaje, ambulancia) | `cuidado/emergencias.js` | ✓ | ✓ | ✓ | ✓ | |
| | Agenda | `clinica/agenda.js` | ✓ | ✓ | ✓ | | ✓ |
| | Pacientes y ficha del paciente | `clinica/pacientes.js` · `clinica/ficha-paciente.js` | ✓ | ✓ | ✓ | ✓ | ✓ |
| | Traspasos | `cuidado/traspasos.js` | ✓ | ✓ | ✓ | ✓ | |
| | Tratamientos | `cuidado/tratamientos.js` | ✓ | ✓ | | | ✓ |
| | A domicilio | `cuidado/domicilio.js` | ✓ | ✓ | ✓ | ✓ | |
| | Teleconsultas | `servicios/teleconsultas.js` | ✓ | ✓ | ✓ | ✓ | |
| | Laboratorio | `servicios/laboratorio.js` | ✓ | ✓ | ✓ | ✓ | |
| Servicios | Planes y seguros | `servicios/planes.js` | ✓ | ✓ | ✓ | ✓ | |
| | Seguros externos | `cuidado/seguros-externos.js` | ✓ | ✓ | ✓ | ✓ | |
| | Tienda | `servicios/tienda.js` | ✓ | ✓ | ✓ | ✓ | |
| | Hospedaje y paseos | `servicios/reservas.js` | ✓ | ✓ | ✓ | ✓ | |
| Gestión | Ventas y caja | `clinica/caja.js` | ✓ | | ✓ | ✓ | |
| | Recordatorios | `clinica/recordatorios.js` | ✓ | ✓ | ✓ | ✓ | |
| | Consejos | `cuidado/consejos.js` | ✓ | ✓ | ✓ | ✓ | |
| | Servicios y precios (con ficha pública) | `servicios/catalogo-precios.js` | ✓ | | | | |
| | Usuarios y seguridad | `clinica/administracion.js` | ✓ | | | | |

\* El soporte de OCORO entra a una clínica sólo con un acceso aprobado y vigente, en sólo lectura y sin caja.

El menú sólo controla lo que se muestra. Lo que cada rol puede **ver y hacer** lo imponen la API y las políticas de la base de datos. Por ejemplo, recepción ve la ficha sin diagnósticos.

### Cajones del portal (paneles laterales)

| Cajón | Archivo |
| --- | --- |
| Nuevo paciente, vincular paciente con código | `src/web/cajones/pacientes.js` |
| Acto clínico, firma, adenda | `src/web/cajones/actos-clinicos.js` |
| Vacuna · cita · alta de clínica (OCORO) | `src/web/cajones/vacunas.js` · `citas.js` · `ocoro-clinica.js` |
| Resultados de laboratorio, informe, personal asignado, producto o servicio | `src/web/cajones/servicios.js` |
| Unidad de ambulancia, tratamiento, traspaso rechazado, reclamo, consejo | `src/web/cajones/cuidado.js` |
| Mensajes enviados · guía de demostración | `src/compartido/cajones/` |

## Portal de OCORO

| Pantalla | Archivo | Rol |
| --- | --- | --- |
| Clínicas (alta, estado, plan) | `src/web/vistas/ocoro/clinicas.js` | Administración y soporte |
| Acceso de soporte (pedir acceso temporal y entrar en sólo lectura) | `src/web/vistas/ocoro/soporte.js` | Administración y soporte |
| Auditoría | `src/web/vistas/ocoro/auditoria.js` | Sólo administración |

## App móvil del propietario

El marco y la navegación inferior (**Inicio · Mis mascotas · Actividad · Perfil**) están en `src/movil/estructura/app.js`. Las demás pantallas se abren desde el inicio, las mascotas o los avisos.

| Pantalla | Clave | Archivo (`src/movil/pantallas/`) |
| --- | --- | --- |
| Inicio: botón SOS, mascotas, dosis de hoy, consejos, atajos | `inicio` | `inicio.js` |
| Mis mascotas | `mascotas` | `mascotas.js` |
| Historial clínico y carnet | `historial` | `historial.js` |
| Pedir cita | `pedir` | `pedir-cita.js` |
| Teleconsulta | `teleconsulta` | `teleconsulta.js` |
| Tienda · carrito | `tienda_app` · `carrito` | `tienda.js` · `carrito.js` |
| Plan de bienestar y seguro PetVida | `seguro` | `plan-bienestar.js` |
| Laboratorio | `laboratorio_app` | `laboratorio.js` |
| Hospedaje, paseos y transporte | `servicios_app` | `hospedaje-paseo-transporte.js` |
| Pago (QR, tarjeta, billetera) | `pago` | `pago.js` |
| Compartir historial (código temporal, revocación) | `compartir` | `compartir-historial.js` |
| Actividad · perfil | `actividad` · `perfil` | `actividad.js` · `perfil.js` |
| **Cuidado integral** | | `cuidado/` |
| Emergencia y ambulancia (pedido, seguimiento, primeros auxilios) | `urgencia` | `cuidado/urgencia.js` |
| Visita a domicilio | `domicilio_app` | `cuidado/visita-domicilio.js` |
| Tratamiento en casa (dosis) | `tratamiento_app` | `cuidado/tratamiento.js` |
| Consejos de alimentación, cuidado y recreación | `consejos_app` | `cuidado/consejos.js` |
| Cambiar de veterinaria (traspaso con historial) | `traslado_app` | `cuidado/cambio-de-clinica.js` |
| Seguros externos y de viaje | `polizas_app` | `cuidado/seguros-externos.js` |

## Diseño kawaii

| Pieza | Dónde |
| --- | --- |
| Colores (tokens), modo claro y modo oscuro «ciruela» | `frontend/estilos/01-tema-y-tokens.css` (`:root`, `@media (prefers-color-scheme: dark)` y `[data-theme="dark"]`) |
| Huellitas de fondo | token `--patron` en `01-tema-y-tokens.css` (una versión por tema) y huellita decorativa en `02-huellitas-decorativas.css` |
| Tipografías | `frontend/plantilla.html` (Fredoka para títulos, Nunito para el texto, JetBrains Mono para códigos) |
| Iconos de trazo propio | `src/compartido/componentes/iconos.js` (`TRAZOS`, `ico()`) |
| Marca (huella con corazón) | `src/compartido/componentes/marca.js` |
| Caritas por especie, escenas, gatito dormido | `src/compartido/componentes/ilustraciones-kawaii.js` (`carita()`, `KAWAII`) |

Para cambiar un color en todo el sistema, edite el token en `01-tema-y-tokens.css`. Cambie el valor en los tres bloques (claro, oscuro automático y oscuro elegido) para que los dos temas sigan legibles.
