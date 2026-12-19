# Despliegue en Railway

PetVida en Railway usa **un servicio de aplicación** y dos bases administradas:

| Servicio Railway | Qué es | Origen |
| --- | --- | --- |
| `petvida` | API + proceso de tareas + interfaz (portal web y app móvil en la misma página) | este repositorio (`Dockerfile` y `railway.json` de la raíz) |
| `Postgres` | PostgreSQL | plantilla *Database → PostgreSQL* |
| `Redis` | Redis | plantilla *Database → Redis* |

No hace falta Nginx ni MinIO. Railway pone el HTTPS; la API sirve la página (`KV_SITIO_DIR`) con las mismas cabeceras de seguridad que ponía Nginx, y los archivos clínicos se guardan en un volumen.

## Cómo arranca

`node scripts/railway-iniciar.js` (lo ejecuta el contenedor), en cada despliegue:

1. Con el superusuario de Railway (`PG_SUPER_URL`) crea o actualiza los roles `kuravet_owner` y `kuravet_app` (sin superusuario y sin BYPASSRLS) y la base `kuravet`. **La API nunca usa el superusuario**: si lo hiciera, se saltaría el aislamiento entre clínicas.
2. Aplica las migraciones pendientes con `kuravet_owner` (`Base al día` si no hay nuevas).
3. Si se pidió, crea el primer administrador de OCORO y carga los datos de demostración. Ambas cosas ocurren una sola vez.
4. Arranca la API con `kuravet_app` y, con `KV_WORKER_INTEGRADO=1`, también el proceso de tareas.

## Pasos

1. Suba el contenido de la carpeta `petvida/` a un repositorio de GitHub. Sin GitHub, puede usar la CLI: `npm i -g @railway/cli`, luego `railway login` y `railway up` desde `petvida/`.
2. En Railway, cree un proyecto con **Deploy from GitHub repo** y elija el repositorio. Si `petvida/` no es la raíz del repositorio, ponga `petvida` en *Settings → Root Directory*.
3. En el mismo proyecto, agregue **+ New → Database → PostgreSQL** y **+ New → Database → Redis**.
4. En el servicio `petvida`, agregue un volumen en *Settings → Volumes* con la ruta de montaje **`/data`**.
5. Cargue las variables en *Variables → Raw Editor*. Genere cada secreto con `openssl rand -hex 24`.

   ```env
   PG_SUPER_URL=${{Postgres.DATABASE_URL}}
   REDIS_URL=${{Redis.REDIS_URL}}
   KV_DB_DUENO_CLAVE=<secreto>
   KV_DB_APP_CLAVE=<secreto>
   PAGOS_WEBHOOK_SECRETO=<secreto>
   KV_PIMIENTA=<secreto>          # no la cambie después: invalida códigos de un solo uso
   TRUST_PROXY=1                  # IP real del cliente detrás del borde de Railway (límites de ingreso)
   KV_WORKER_INTEGRADO=1          # recordatorios y vencimiento de cobros QR en el mismo servicio
   KV_ADMIN_OCORO=ti@ocoro.bo     # primer administrador; su clave temporal sale en el registro
   NOTIFICADOR=log                # webhook + NOTIFICADOR_URL + NOTIFICADOR_TOKEN para SMS/WhatsApp reales
   ```

   Sólo para un **servidor de demostración** con datos ficticios, agregue también:

   ```env
   KV_DEMO=1
   KV_DEMO_CARGAR=1
   DEMO_CLAVE=KuravetDemo2026
   ```

6. En *Settings → Networking*, use **Generate Domain** (puerto 3000) o asigne su dominio propio.
7. Abra **Deploy Logs**. Debe ver, en orden: `roles_listos`, `aplicada 00x…` o `Base al día`, `worker_iniciado`, `api_iniciada`. Copie la contraseña temporal del administrador de OCORO, que aparece una sola vez.
8. Compruebe `https://<dominio>/api/salud`: debe responder `"estado":"ok"`. Luego compruebe `https://<dominio>/`.

## Web y móvil

- **Personal de la clínica y OCORO:** entran en `https://<dominio>/` desde la computadora.
- **Propietarios:** abren la misma dirección en el navegador del celular y eligen la app. La app necesita HTTPS para la cámara y la ubicación de urgencias, y Railway ya lo pone.
- Todavía no hay app nativa instalable: está pendiente para la Fase 2.

## Diferencias con el VPS (nativo o Docker Compose)

| Tema | VPS | Railway |
| --- | --- | --- |
| Límite de ingresos por IP | Nginx (10/min) y la API (20 cada 10 min) | Sólo la API (20 cada 10 min), con `TRUST_PROXY=1` |
| Respaldos | `kuravet-respaldo`, diario y con verificación | Activar los *Backups* del servicio Postgres en Railway, y respaldar el volumen `/data` |
| Archivos clínicos | disco o MinIO | volumen `/data/archivos` (`ALMACENAMIENTO=local`). También puede usar S3 con `ALMACENAMIENTO=s3` y las variables `S3_*` |
| Usuario del proceso | `kuravet` / uid 1000 | root dentro del contenedor, porque Railway monta los volúmenes como root |

## Problemas frecuentes

| Síntoma | Causa y solución |
| --- | --- |
| `falta la variable PG_SUPER_URL` | Falta la referencia `${{Postgres.DATABASE_URL}}`: el nombre debe coincidir con el del servicio Postgres |
| `esperando_base` repetido | Postgres todavía no arrancó o la referencia apunta a otro servicio |
| `/api/salud` responde 503, con `redis` en `ok:false` | Revise `REDIS_URL`. El script agrega `family=0`, que la red privada IPv6 necesita |
| Falla el healthcheck al desplegar | Mire *Deploy Logs*. Si la base está vacía, la primera migración tarda unos segundos (el límite es 120 s) |
| El worker como servicio aparte | Opcional: un segundo servicio del mismo repositorio, con *Start Command* `node scripts/railway-iniciar.js worker`, las mismas variables, sin healthcheck y `KV_WORKER_INTEGRADO` sin definir en la API |

## Prueba local equivalente

Se probó el 18/12/2026 con `postgres:16` (sólo el superusuario `postgres`, como en Railway), Redis con contraseña y la imagen de la raíz:

- Se crearon los roles y la base, se aplicaron las 4 migraciones y se cargaron el administrador y los datos de demostración.
- `/api/salud` respondió `ok`. La API se conecta como `kuravet_app`, sin superusuario y sin BYPASSRLS.
- El recorrido por las **196 pantallas** (web y app móvil, 10 cuentas) contra el contenedor terminó sin errores de JavaScript.
- Al reiniciar, la base quedó «al día» y no se duplicaron datos.
- Las 38 pruebas de la API pasan.
