# Guía de desarrollo: cómo modificar PetVida sin romperlo

## Antes de empezar

Prepare el entorno como indica el [README](../README.md#2-trabajar-en-visual-studio-code). Para el día a día use tres terminales (o las tareas de VS Code):

```bash
npm run api          # API con la base local y los datos ficticios
npm run web:vigilar  # vuelve a armar la interfaz al guardar
npm run dev          # http://localhost:8080
```

Sin la API, `npm run dev` funciona igual con el simulador. Sirve para cambios sólo visuales.

> **Archivos que no se editan a mano:**
> - `frontend/dist/` y `deploy/comun/sitio/index.html`: los arma `construir.mjs`.
> - `base-de-datos/modelo-de-datos.md` y `docs/interfaces-catalogo.md`: son generados.
>
> VS Code los marca como de sólo lectura.

## Encontrar dónde está algo

1. Busque la pantalla en [interfaces.md](interfaces.md), o el archivo y sus claves en [interfaces-catalogo.md](interfaces-catalogo.md).
2. Si conoce el texto de un botón, búsquelo en VS Code (`Ctrl+Shift+F`) dentro de `frontend/src`.
3. Siga el evento: un botón con `data-a="x"` se atiende en `A['x']` o `A.x`; un formulario con `data-f="x"`, en `F.x`; un campo con `data-cambio="x"`, en `C.x`. Están en `src/*/eventos/`.

## Cambiar una pantalla existente

Cada archivo de pantalla tiene hasta tres partes:

```js
// Web · Clínica · Agenda del día y de la semana.
Object.assign(CARGAS, { agenda: async () => { … } });      // datos que pide a la API antes de dibujar
Object.assign(VISTAS, { agenda() { return `…html…`; } });    // lo que se dibuja (APP en móvil)
```

- Para el texto o la disposición, edite la plantilla HTML dentro de `VISTAS.x()` o `APP.x()`. Use siempre `esc()` para los datos que vienen del usuario o de la API.
- Para mostrar un dato nuevo, verifique primero que la API lo devuelve, tanto en `backend/src/routes/` como en `frontend/simulador/rutas/`.
- Para los estados y etiquetas (colores de los chips, nombres de los estados), use los catálogos de `src/compartido/nucleo/catalogos.js`.

## Agregar una pantalla nueva

1. Cree el archivo en la carpeta que corresponda, por ejemplo `frontend/src/web/vistas/clinica/inventario.js`, con su `CARGAS.inventario` y su `VISTAS.inventario`. Use `cabecera(título, subtítulo, acciones)` para la cabecera del portal.
2. Agréguelo a `frontend/manifiesto.json`, en `app.archivos`, **después** de `src/compartido/nucleo/navegacion.js` (donde nacen los registros) y **antes** de `src/compartido/arranque.js`. Un buen lugar es junto a las pantallas de su misma sección.
3. Agregue la entrada al menú:
   - **Web:** en `navsPortal()` (`src/web/estructura/portal.js`), con el rol que corresponda: `tiene('admin_clinica')`, `tiene(...CLINICO)`, `tiene(...CAJA)` o `tiene(...AGENDA)`.
   - **Móvil:** en la navegación de `src/movil/estructura/app.js` o como atajo en `src/movil/pantallas/inicio.js`.
4. Registre en `LISTAS` (`src/web/estructura/portal.js`) qué dato de `S.d` indica que la pantalla ya cargó. En móvil se usa `APP_LISTO.x`.
5. Si necesita eventos, agréguelos con `Object.assign(A, {...})` en `src/web/eventos/` o `src/movil/eventos/`. Si el archivo es nuevo, va en el manifiesto **después** de `src/compartido/eventos/registro.js`.
6. Si necesita estilos, agréguelos en la hoja de `frontend/estilos/` que corresponda, usando los tokens de color (`var(--…)`). Así funciona en los temas claro y oscuro.
7. Si la pantalla llama rutas nuevas de la API, impleméntelas también en el simulador (`frontend/simulador/rutas/`). Así el prototipo sigue funcionando sin servidor.

**Respete el orden del manifiesto.** Todas las piezas comparten un mismo alcance y se ejecutan en ese orden. Una constante (`const`) debe estar declarada antes de que otra pieza la use al cargar. Dentro de funciones el orden no importa.

## Cambiar colores, tipografías o el estilo kawaii

- **Colores:** edite los tokens de `frontend/estilos/01-tema-y-tokens.css`. Cambie el valor en los tres bloques: claro (`:root`), oscuro automático (`@media (prefers-color-scheme: dark)`) y oscuro elegido (`[data-theme="dark"]`).
- **Tipografías:** se cargan en `frontend/plantilla.html` y se aplican con `--f` y `--f-display`.
- **Iconos:** se agregan en `TRAZOS`, en `src/compartido/componentes/iconos.js` (trazo SVG de 24×24).
- **Ilustraciones:** están en `src/compartido/componentes/ilustraciones-kawaii.js`.

## Cambiar una regla de negocio

Las reglas viven en la base de datos, y el orden importa:

1. **Escriba una migración nueva**, `base-de-datos/migraciones/005_<tema>.sql`. **Nunca modifique 001–004**: los servidores guardan la huella SHA-256 de cada migración aplicada, y `migrar.js` se niega a arrancar si un archivo ya aplicado cambió. Cada migración se aplica una vez, en orden, dentro de una transacción. Para cambiar una función, use `CREATE OR REPLACE FUNCTION` en la migración nueva.
2. Ajuste la API en `backend/src/routes/` si cambian la entrada o la respuesta.
3. Reproduzca la regla en el simulador (`frontend/simulador/`), para que el prototipo se comporte igual.
4. Agregue una prueba en `backend/test/`; los ejemplos están en `cuidado.test.js` y `servicios.test.js`. Ejecute `npm run pruebas`.
5. Aplique la migración en su base local y regenere la documentación: `npm run bd:migrar` y `npm run bd:documentar`.
6. Actualice [reglas-de-negocio.md](reglas-de-negocio.md) y [api.md](api.md).

## Cambiar los datos ficticios

Modifique `backend/scripts/demo.js` **y** el archivo equivalente en `frontend/simulador/datos/`. Para recargar la base local, bórrela y vuelva a crearla:

```bash
psql -h 127.0.0.1 -p 5433 -U postgres -c "DROP DATABASE kuravet" -c "CREATE DATABASE kuravet OWNER kuravet_owner"
psql -h 127.0.0.1 -p 5433 -U postgres -d kuravet -c "REVOKE ALL ON SCHEMA public FROM PUBLIC; GRANT ALL ON SCHEMA public TO kuravet_owner; GRANT USAGE ON SCHEMA public TO kuravet_app;"
npm run bd:migrar && npm run bd:demo
```

## Verificar antes de entregar

| Comprobación | Orden | Qué detecta |
| --- | --- | --- |
| Pruebas de la API | `npm run pruebas` | Reglas, aislamiento, roles, pagos, urgencias, traspasos, seguros (38 pruebas) |
| Recorrido de la interfaz con el simulador | `npm run pruebas:interfaz -- --referencia` | Errores de JavaScript en las 196 pantallas y **qué pantallas cambiaron** respecto de la referencia |
| Recorrido con el servidor real | `npm run api`, `npm run dev` y `node frontend/pruebas/recorrido.mjs --url http://localhost:8080` | Errores con la API y la base real |

Si cambió una pantalla a propósito, el recorrido la marcará como distinta. Revise las capturas en `frontend/pruebas/capturas/`. Si están bien, guarde la nueva referencia con `node frontend/pruebas/recorrido.mjs --guardar-referencia`. La referencia que viene en el código corresponde a la 0.3.1, idéntica al prototipo.

## Versionar y desplegar

1. Suba la versión en `backend/package.json` (la API la informa en `/api/salud`), en `package.json` y en el valor por defecto de `KV_VERSION` de `docker-compose.yml`.
2. Ejecute `npm run empaquetar`, en Linux o en WSL. Genera `dist/kuravet-<versión>.zip` con las dependencias incluidas.
3. En el servidor, ejecute `sudo kuravet-actualizar kuravet-<versión>.zip`. Toma un respaldo, aplica las migraciones nuevas, cambia de versión de forma atómica y revierte solo si la versión nueva no arranca. Más detalles en [despliegue.md](despliegue.md).

El paquete conserva la disposición que esperan los servidores instalados: `api/` con `db/migraciones`, y `deploy/`. No cambie esa disposición en `deploy/empaquetar.sh` sin actualizar también `deploy/nativo/*.sh` y `deploy/docker/Dockerfile`.

## Reglas de oro

1. No edite las migraciones aplicadas; agregue una nueva.
2. Toda regla nueva va en la base, en la API, en el simulador y en una prueba.
3. Respete el orden de `frontend/manifiesto.json`.
4. Use los tokens de color y `esc()` en todo dato mostrado.
5. Ejecute `npm run pruebas` y el recorrido antes de empaquetar.
