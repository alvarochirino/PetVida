# Despliegue de PetVida (Kuravet 0.3.1)

Hay dos caminos, ambos probados el 30/10/2026. Para el VPS de OCORO se recomienda la **instalación nativa**: un solo servidor, menos piezas que vigilar y el mismo patrón que SmartCAT.

| | **A. Nativo en Ubuntu** (recomendado) | **B. Docker Compose** |
| --- | --- | --- |
| Cuándo | VPS dedicado de OCORO, etapa piloto y de crecimiento | Servidor que ya opera con Docker, o cuando se quiera MinIO |
| Componentes | systemd + Nginx + PostgreSQL + Redis del sistema; archivos en disco | 8 contenedores: `nginx`, `api`, `worker`, `migrar`, `db`, `redis`, `minio`, `respaldos` |
| Instalar | `sudo ./deploy/nativo/instalar.sh …` | `docker compose up -d --build` |
| Actualizar | `sudo kuravet-actualizar paquete.zip` con reversión automática | `KV_VERSION=x.y.z` en `.env` y `docker compose up -d` |
| Revertir | `sudo kuravet-revertir` | volver `KV_VERSION` |
| Respaldos | cron 01:30 diario, verificación de restauración domingos 02:30, 30 días | servicio `respaldos`, igual programación |

## 1. Antes de empezar

| Dato | Para qué |
| --- | --- |
| VPS Ubuntu 22.04 o 24.04 con acceso SSH y `sudo`; mínimo 2 vCPU, 4 GB RAM, 40 GB de disco (etapa piloto: 4 vCPU/8 GB) | Instalar |
| Nombre DNS (p. ej., `app.kuravet.bo`) apuntando al servidor, puertos 80 y 443 abiertos | Certificado TLS |
| Correo técnico de OCORO | Let's Encrypt y primer administrador |
| Destino **externo** para copiar los respaldos (otro servidor, almacenamiento de objetos) | Recuperación ante desastres |
| Proveedor de SMS o WhatsApp con una URL que reciba `{telefono, mensaje, tipo}` | Códigos de ingreso de la app y recordatorios (sin él quedan sólo en el registro) |
| Secreto compartido con el banco o agregador de pagos QR | Confirmación de pagos |

**Certificado TLS.** Con dominio público use `--tls certbot`. Con un certificado de una CA reconocida, `--tls propio`. Sin DNS público (intranet), `--tls ca-interna`: cada equipo y teléfono debe instalar una vez `https://<dominio>/ca-kuravet.crt` (en Android: *Ajustes → Seguridad → Cifrado y credenciales → Instalar certificado de CA*).

## 2. Camino A: instalación nativa

En la PC de desarrollo se genera el paquete, que incluye las dependencias (el servidor no necesita el registro npm):

```bash
npm run empaquetar                 # (o bash deploy/empaquetar.sh) → dist/kuravet-0.3.1.zip y su SHA-256, en Linux o WSL
```

En el servidor:

```bash
unzip kuravet-0.3.1.zip && cd kuravet-0.3.1
sudo ./deploy/nativo/instalar.sh --dominio app.kuravet.bo --tls certbot --email ti@ocoro.bo \
     --admin-ocoro ti@ocoro.bo --firewall
# sin acceso a deb.nodesource.com: agregue --node-tar node-v22.x-linux-x64.tar.xz
sudo cat /root/kuravet-credenciales-iniciales.txt     # ingresar, cambiar la clave y borrar el archivo
```

Qué hace, en orden:

1. Instala PostgreSQL, Redis, Nginx, Node.js 22 y utilidades; habilita *universe* si falta; fija la zona horaria de Bolivia.
2. Crea el usuario de sistema `kuravet` y las rutas `/opt/kuravet/releases/<versión>-<fecha>` (con el enlace `current`), `/var/lib/kuravet/archivos` y `/var/backups/kuravet`.
3. Genera los secretos al azar y **los conserva** si ya existían:
   - `/etc/kuravet/kuravet.env` (640 root:kuravet): lo lee la API; contiene sólo el rol `kuravet_app`, sujeto a las políticas RLS.
   - `/etc/kuravet/admin.env` (600 root): credencial del **dueño** de la base, usada sólo por root para migraciones y respaldos. Si la API fuera comprometida, no tiene cómo saltarse el aislamiento.
4. Crea los roles sin superusuario (`kuravet_owner` con CREATEDB, `kuravet_app` sin BYPASSRLS) y la base. Las contraseñas viajan por la entrada estándar de `psql`, nunca en la línea de comandos. Configura Redis sólo local y con contraseña.
5. Copia la versión, aplica las migraciones y activa el enlace `current` de forma atómica.
6. Instala los servicios systemd endurecidos (`ProtectSystem=strict`, sin capacidades, filtro de llamadas al sistema; exposición 1,6 "OK" según `systemd-analyze security`).
7. Configura Nginx: TLS 1.2/1.3, HSTS, cabeceras de seguridad, 10 intentos de ingreso por minuto por IP, 12 MB por carga, redirección de HTTP a HTTPS. La API escucha sólo en 127.0.0.1.
8. Programa respaldos y la verificación horaria; con `--firewall`, activa UFW (22, 80, 443). Un fallo del firewall queda como aviso.
9. Toma el primer respaldo, crea el administrador de OCORO y ejecuta `kuravet-verificar`.

El instalador es **idempotente**: volver a ejecutarlo repara una instalación sin perder datos ni cambiar contraseñas.

### Operación diaria

```bash
sudo kuravet-verificar                         # estado completo (código de salida = número de fallas)
sudo journalctl -u kuravet-api -f              # registro de la API (también kuravet-worker)
sudo kuravet-actualizar kuravet-0.3.1.zip      # respaldo previo + migraciones + cambio atómico + reversión automática
sudo kuravet-actualizar paquete.zip --restaurar-bd-si-falla   # además restaura la base si la versión nueva falla tras migrar
sudo kuravet-revertir --listar ; sudo kuravet-revertir          # volver a la versión anterior (no toca la base)
sudo kuravet-respaldo respaldo | verificar | listar
sudo kuravet-crear-admin otra.persona@ocoro.bo "Nombre"         # administrador de OCORO con clave temporal
```

### Activar el envío real de códigos y recordatorios

Edite `/etc/kuravet/kuravet.env`: `NOTIFICADOR=webhook`, `NOTIFICADOR_URL=https://…` y `NOTIFICADOR_TOKEN=…`; luego `sudo systemctl restart kuravet-api kuravet-worker`. La API envía `POST {telefono, mensaje, tipo}` con `Authorization: Bearer <token>`. El instalador conserva estos valores al reinstalar.

## 3. Camino B: Docker Compose

```bash
unzip kuravet-0.3.1.zip && cd kuravet-0.3.1
cp deploy/docker/.env.example .env && chmod 600 .env && nano .env      # cada secreto: openssl rand -hex 24
./deploy/docker/certificado.sh certbot app.kuravet.bo ti@ocoro.bo       # o: ca-interna <dominio> | propio <fullchain> <privkey> <dominio>
docker compose up -d --build
docker compose run --rm -T migrar node scripts/crear-admin-ocoro.js ti@ocoro.bo "TI OCORO"
```

Diseño de seguridad:

- Tres redes: `datos` (base, Redis, MinIO, API, tareas; **sin salida a internet**), `frontal` (sólo Nginx ↔ API: **Nginx no alcanza la base**) y `salida` (API y tareas hacia el proveedor de mensajería). Sólo Nginx publica 80 y 443.
- `api`, `worker` y `migrar` corren como uid 1000, con sistema de archivos de sólo lectura, sin capacidades y con `no-new-privileges`.
- La base crea los roles sin superusuario en el primer arranque (`deploy/docker/initdb/10-kuravet.sh`); las migraciones corren en el servicio `migrar` antes de que arranquen la API y las tareas.

Operación:

```bash
docker compose ps ; docker compose logs -f api
docker compose run --rm -T respaldos respaldo              # respaldo inmediato (también: verificar, listar)
# Actualizar: KV_VERSION=0.3.1 en .env, docker compose build && docker compose up -d
# Revertir: volver KV_VERSION al valor anterior y docker compose up -d
```

En servidores sin acceso a Docker Hub: `docker save ocoro/kuravet-api:0.3.1 postgres:16-bookworm redis:7-bookworm minio/minio:<etiqueta> nginx:1.27-bookworm | gzip > imagenes.tar.gz`, copiar y `docker load < imagenes.tar.gz`.

### Servidor de demostración (un solo comando)

Para presentar la plataforma con datos ficticios en un VPS propio:

1. VPS Ubuntu 24.04 o 22.04 (2 vCPU, 4 GB de RAM, 40 GB de disco) con los puertos 22, 80 y 443 abiertos.
2. Un registro DNS tipo A, por ejemplo `demo.kuravet.bo` → IP del VPS. Espere a que resuelva (`ping demo.kuravet.bo`).
3. Copie el paquete y ejecute:

```bash
scp kuravet-0.3.1.zip root@IP-DEL-VPS:/root/
ssh root@IP-DEL-VPS
apt-get update && apt-get install -y unzip
unzip kuravet-0.3.1.zip && cd kuravet-0.3.1
./deploy/nativo/publicar-demo.sh --dominio demo.kuravet.bo --email ti@ocoro.bo
```

En unos minutos queda en `https://demo.kuravet.bo` con certificado de Let's Encrypt, firewall, respaldos diarios, las dos clínicas ficticias, OCORO, los propietarios de prueba y el modo demostración (guía, **Mensajes enviados** y **Simular aviso del banco**). Al final imprime las cuentas y la contraseña común, que también quedan en `/root/kuravet-demo.txt`. Con `--clave-demo` puede fijar esa contraseña.

- Sin dominio todavía: `--tls ca-interna` con un nombre interno, y cada equipo instala `https://<dominio>/ca-kuravet.crt`.
- Volver a ejecutarlo no duplica datos. `kuravet-verificar` marca «MODO DEMOSTRACIÓN activo» como falla a propósito: este servidor no es para clínicas reales.
- Nginx limita los ingresos a 10 por minuto por IP (más 5 de margen). Al presentar, cambie de cuenta con calma.
- Con Docker: `docker compose run --rm -e DEMO_CLAVE=ElijaUnaClave2026 migrar node scripts/demo.js`, luego `KV_DEMO=1` en `.env` y `docker compose up -d api`.

### Actualizar un servidor que ya tiene 0.3.0

`sudo kuravet-actualizar kuravet-0.3.1.zip`. La 0.3.1 reorganiza el código fuente sin cambiar el funcionamiento: no trae migraciones nuevas («Base al día») y las huellas de 001–004 son las mismas que ya tiene el servidor. El paquete conserva la disposición `api/` + `deploy/`, así que el actualizador instalado lo acepta sin cambios.

**Docker Compose se ejecuta desde el paquete** (`dist/kuravet-0.3.1/` o el zip descomprimido), no desde la carpeta del código fuente: el `Dockerfile` copia `api/`, que sólo existe en el paquete.

### Actualizar un servidor que ya tiene 0.2.0

`sudo kuravet-actualizar kuravet-0.3.1.zip`: toma un respaldo, aplica la migración `004_cuidado_integral.sql` y cambia de versión con reversión automática. Probado sobre una base con datos de 0.2.0 (31/10/2026): migración aplicada, pacientes conservados, biblioteca de 18 consejos cargada.

Después de actualizar, cada clínica debe completar su **ficha pública** (Servicios y precios → departamento, ciudad, teléfono y si atiende emergencias 24 h) y publicar sus tarifas de **domicilio, ambulancia y emergencia** en la pestaña «Domicilio y urgencias». Sin departamento registrado, los seguros con cobertura por departamento figuran como «no cubre».

## 4. Lista de control después de instalar

- [ ] `kuravet-verificar` sin fallas.
- [ ] Ingreso como administrador de OCORO, cambio de contraseña y borrado de `/root/kuravet-credenciales-iniciales.txt`.
- [ ] Alta de la primera clínica desde la API de OCORO; su administrador cambia la clave temporal.
- [ ] Notificador configurado (`NOTIFICADOR=webhook`) antes de entregar la app a propietarios.
- [ ] Secreto de pagos entregado al banco o agregador por un canal seguro.
- [ ] **Copia de respaldos fuera del servidor**, por ejemplo `rsync -a /var/backups/kuravet/ respaldo@otro-servidor:/kuravet/` a las 02:15 en `/etc/cron.d/kuravet`; luego `sudo touch /etc/kuravet/copia-externa`.
- [ ] Monitoreo externo de `https://<dominio>/api/salud` (código 200 y `"estado":"ok"`).
- [ ] Restauración ensayada (sección 5).

## 5. Recuperación ante desastres (nativo)

1. Servidor nuevo: `instalar.sh` con los mismos parámetros, sin `--admin-ocoro`.
2. Detener: `sudo systemctl stop kuravet-api kuravet-worker`.
3. Base vacía: `sudo -u postgres psql -c "DROP DATABASE kuravet" -c "CREATE DATABASE kuravet OWNER kuravet_owner"` y luego `sudo -u postgres psql -d kuravet -c "REVOKE ALL ON SCHEMA public FROM PUBLIC" -c "GRANT ALL ON SCHEMA public TO kuravet_owner" -c "GRANT USAGE ON SCHEMA public TO kuravet_app"`.
4. Restaurar: `sudo kuravet-respaldo restaurar /ruta/kuravet_AAAAMMDD_HHMMSS.dump` (valida el SHA-256 y exige una base vacía).
5. Archivos: `sudo tar -xzf archivos_AAAAMMDD_HHMMSS.tar.gz -C /var/lib/kuravet/archivos && sudo chown -R kuravet:kuravet /var/lib/kuravet/archivos`.
6. `sudo systemctl start kuravet-api kuravet-worker && sudo kuravet-verificar`.

## 6. Problemas frecuentes

| Síntoma | Causa y solución |
| --- | --- |
| La app no recibe el código | `NOTIFICADOR=log`: configure el proveedor (sección 2) |
| `429` al ingresar | Límite de Nginx (10 por minuto por IP) o de la API (20 cada 10 min por IP); esperar |
| `423 bloqueado` | 5 contraseñas incorrectas: la cuenta se libera sola a los 15 minutos |
| `403 cambiar_clave` | Clave temporal: llame a `POST /api/auth/clave` |
| `certbot` falla | El DNS no apunta al servidor o el puerto 80 está cerrado; use `--tls propio` o `ca-interna` |
| Equipos de la clínica ven "conexión no segura" | CA interna sin instalar en ese equipo |
| PgBouncer en modo *transaction* | No compatible: el contexto de seguridad se fija por transacción con `set_config`; use conexión directa o modo *session* |
| En Docker con puertos distintos de 80/443, la redirección HTTP→HTTPS pierde el puerto | Use 80 y 443 en producción, o ajuste `deploy/docker/nginx/kuravet.conf` |

## 7. Evidencia de las pruebas (30/10/2026)

**API (24 pruebas automáticas contra PostgreSQL 16 y Redis reales, todas aprobadas).** Aislamiento entre clínicas por la API y directamente en la base con el rol de la API; sin contexto no se ve ninguna fila; inserción a nombre de otra clínica rechazada; recepción y finanzas sin acceso clínico; veterinario sin acceso a caja; OCORO sin datos clínicos; soporte con aprobación, sólo lectura y auditado; auditoría inmutable incluso para el dueño; bloqueo tras 5 intentos; clave temporal obligatoria y revocación de sesiones; acto firmado inmutable con adendas; recordatorio de vacuna enviado por el proceso de tareas; ingreso de propietarios con código de un solo uso; compartir y revocar historial entre clínicas; pagos QR confirmados sólo con aviso firmado, monto verificado, vencimiento a 15 minutos, conciliación; archivos en disco y en S3; clínica suspendida con exportación permitida.

**Rendimiento de las políticas** (`scripts/carga.js`, 50 clínicas × 1.000 pacientes, 150.000 actos): búsqueda de pacientes 15 ms (p50), ficha 9 ms, historia 0,4 ms, recorrido de todos los actos de una clínica 19 ms. La primera versión de las políticas tardaba 391 ms y 1,8 s: se reescribieron para evaluar el contexto una vez por consulta.

**Instalación nativa en Ubuntu 24.04 recién creado** (debootstrap, sólo el repositorio *main*):

| Prueba | Resultado |
| --- | --- |
| Instalación desde cero con CA interna, firewall y administrador inicial | 43 s · `kuravet-verificar`: 0 fallas, 5 avisos esperados |
| Reinstalación sobre una instalación existente | 0 fallas; secretos y datos conservados |
| Flujo por HTTPS a través de Nginx | clave temporal 403 → cambio → 200; alta de clínica; registro de paciente; OCORO no ve la ficha (403); HTTP → 301; 3 cabeceras de seguridad; 14 ingresos seguidos → 429 desde el tercero |
| Contraseñas visibles en `ps` | ninguna |
| Procesos de la API y de tareas | usuario `kuravet` |
| Respaldo y verificación de restauración con el rol sin superusuario | 41 políticas y 15 tablas con RLS restauradas; un respaldo alterado se rechaza por SHA-256 |
| Actualización 0.1.0 → 0.1.1 con migración | aplicada; datos conservados |
| Actualización a una versión que no arranca, con migración y `--restaurar-bd-si-falla` | reversión automática; base restaurada (la tabla de la versión rota desapareció, los datos se conservaron) |
| `kuravet-revertir` a la anterior y hacia una versión rota | vuelve sola a la de partida |
| `systemd-analyze verify` / `security` | sin errores / exposición 1,6 "OK" |

**Docker Compose:** arranque completo con todos los servicios sanos; migraciones en `migrar`; flujo por HTTPS idéntico al nativo; archivo guardado y leído del almacenamiento S3; contenedor de la API con uid 1000, sistema de archivos de sólo lectura y capacidades en cero; la red de datos sin salida a internet; Nginx sin acceso a la base; respaldo manual, verificación y **respaldo programado** a la hora indicada en hora de Bolivia; actualización a 0.1.1 y reversión a 0.1.0 por etiqueta; datos conservados tras `down`/`up`.

**Defectos encontrados y corregidos durante estas pruebas:** políticas RLS lentas con volumen; cálculo de la hora del recordatorio (precedencia de `AT TIME ZONE`); *universe* no detectado en un sistema nuevo; falta de `xz` en imágenes mínimas; `/etc/os-release` pisaba la variable de versión; reinicio de Nginx y PostgreSQL que abortaba sin systemd; perfil `OpenSSH` inexistente en UFW; comillas desbalanceadas en el actualizador; versión informada fija en 0.1.0; release interrumpida no marcada como fallida; Nginx con acceso a la red de la base en Docker; consulta de verificación del rol mal formada.

**Cuidado integral 0.3.0 (31/10/2026).** 38 pruebas de la API aprobadas (7 nuevas): urgencias sin pago previo y avisos a la familia; emergencia en viaje sólo en clínicas 24 h con historial por 72 h; visita a domicilio con dirección obligatoria; tratamiento con calendario y recordatorios de dosis en casa, que la familia marca sólo desde 2 h antes; traspaso con historial completo y la clínica de origen en sólo lectura; seguro externo con cobertura por vigencia, departamento y saldo; consejos sin repetición en 30 días. Recorridos en el navegador sin errores, contra el servidor y en la simulación: los 14 flujos anteriores y 9 nuevos.

**No se pudo probar en este entorno; debe confirmarse en el servidor real:**

- Arranque con systemd (aquí PID 1 no es systemd; las unidades se validaron con `systemd-analyze`).
- Emisión con `certbot` contra un DNS público.
- Imágenes oficiales `node`, `postgres`, `redis`, `minio` y `nginx`: sin acceso a Docker Hub se usaron sustitutos locales con la misma interfaz. El `Dockerfile` y el `docker-compose.yml` son los que se entregan. **Verifique que la etiqueta de MinIO indicada siga publicada** antes de instalar.
- Envío real de SMS/WhatsApp, pagos QR con un banco y facturación electrónica del SIN: dependen de convenios de la Fase 2.

**Reorganización 0.3.1 (18/12/2026).**

- **Interfaz:** se comparó el armado original con el nuevo en el navegador. Las 211 capturas de las 10 cuentas son idénticas píxel por píxel, y los registros de pantallas y eventos son idénticos.
- **API y paquete:** las 38 pruebas pasan. El paquete tiene los mismos archivos que el 0.3.0.
- **Base de datos:** las migraciones aplicadas desde el paquete nuevo en una base vacía tienen las mismas huellas que las de 0.3.0. La API arrancó desde el paquete y los datos ficticios se cargaron.
- **Servidor real:** el recorrido por las 196 pantallas, con la API y la base reales, terminó sin errores.
