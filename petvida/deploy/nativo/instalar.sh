#!/bin/bash
# Instalador de Kuravet en Ubuntu 22.04/24.04 (VPS de OCORO). Idempotente: volver a ejecutarlo
# completa o repara una instalación sin perder datos ni cambiar contraseñas existentes.
#
# sudo ./deploy/nativo/instalar.sh --dominio app.kuravet.bo --tls certbot --email ti@ocoro.bo \
#      --admin-ocoro ti@ocoro.bo [--firewall] [--node-tar node-v22.x-linux-x64.tar.xz]
#
# TLS: certbot (dominio público) | propio --cert fullchain.pem --clave privkey.pem | ca-interna | ninguno (sólo pruebas)
set -euo pipefail
umask 027
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PAQUETE="$(cd "$AQUI/../.." && pwd)"
. "$AQUI/lib.sh"

DOMINIO="" TLS="" EMAIL="" CERT="" CLAVE="" NODE_TAR="" FIREWALL=0 ADMIN_OCORO=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dominio) DOMINIO=$2; shift 2 ;;
    --tls) TLS=$2; shift 2 ;;
    --email) EMAIL=$2; shift 2 ;;
    --cert) CERT=$2; shift 2 ;;
    --clave) CLAVE=$2; shift 2 ;;
    --node-tar) NODE_TAR=$2; shift 2 ;;
    --firewall) FIREWALL=1; shift ;;
    --admin-ocoro) ADMIN_OCORO=$2; shift 2 ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    *) morir "opción desconocida: $1" ;;
  esac
done

[ "$(id -u)" = 0 ] || morir "ejecute con sudo"
[ -n "$DOMINIO" ] || morir "falta --dominio"
[[ "$DOMINIO" =~ ^[a-zA-Z0-9.-]+$ ]] || morir "dominio inválido"
case "$TLS" in certbot) [ -n "$EMAIL" ] || morir "certbot requiere --email" ;;
  propio) [ -f "$CERT" ] && [ -f "$CLAVE" ] || morir "--tls propio requiere --cert y --clave existentes" ;;
  ca-interna|ninguno) ;; *) morir "--tls debe ser certbot, propio, ca-interna o ninguno" ;; esac
[ -f "$PAQUETE/api/package.json" ] || morir "no se encuentra api/ en el paquete ($PAQUETE)"
[ -d "$PAQUETE/api/node_modules" ] || morir "el paquete no incluye api/node_modules: use un paquete generado con deploy/empaquetar.sh"
VERSION=$(grep -m1 '"version"' "$PAQUETE/api/package.json" | sed -E 's/.*"([0-9][^"]*)".*/\1/')

# (os-release define su propia VERSION: se lee en una subshell para no pisar la de Kuravet)
OS_VER=$(. /etc/os-release; echo "$VERSION_ID"); OS_NOMBRE=$(. /etc/os-release; echo "$PRETTY_NAME")
case "$OS_VER" in 22.04|24.04) ;; *) rojo "Aviso: probado en Ubuntu 22.04/24.04; este es $OS_NOMBRE" ;; esac
LIBRE=$(df -Pm / | awk 'NR==2{print $4}')
[ "$LIBRE" -gt 3000 ] || morir "se necesitan al menos 3 GB libres en / (hay ${LIBRE} MB)"

paso "1/9 Paquetes del sistema"
export DEBIAN_FRONTEND=noninteractive
# Habilita "universe" editando las fuentes (sin add-apt-repository, que instala decenas de paquetes).
if ! grep -rqsE '^[^#]*universe' /etc/apt/sources.list /etc/apt/sources.list.d/; then
  if [ -f /etc/apt/sources.list.d/ubuntu.sources ]; then
    sed -i -E '/^Components:/{/universe/!s/$/ universe/}' /etc/apt/sources.list.d/ubuntu.sources
  else
    sed -i -E '/^deb .*ubuntu/{/universe/!s/ main( |$)/ main universe\1/}' /etc/apt/sources.list
  fi
fi
apt-get update -qq
apt-get install -y -qq --no-install-recommends postgresql postgresql-contrib redis-server nginx curl ca-certificates openssl tar xz-utils unzip cron tzdata util-linux >/dev/null
[ "$TLS" = certbot ] && apt-get install -y -qq certbot >/dev/null
ln -sf /usr/share/zoneinfo/America/La_Paz /etc/localtime; echo America/La_Paz > /etc/timezone

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  if [ -n "$NODE_TAR" ]; then
    mkdir -p /usr/local/lib/nodejs && tar -xJf "$NODE_TAR" -C /usr/local/lib/nodejs
    d=$(ls -d /usr/local/lib/nodejs/node-v*-linux-x64 | sort -V | tail -n1)
    ln -sf "$d/bin/node" /usr/local/bin/node && ln -sf "$d/bin/npm" /usr/local/bin/npm
  else
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
    apt-get install -y -qq nodejs >/dev/null
  fi
fi
NODE=$(command -v node); verde "Node $($NODE -v) en $NODE"

paso "2/9 Usuario y carpetas"
id "$KV_USUARIO" >/dev/null 2>&1 || useradd --system --home "$KV_DATOS" --shell /usr/sbin/nologin "$KV_USUARIO"
install -d -m 750 -o root -g "$KV_USUARIO" "$KV_ETC" "$KV_OPT" "$KV_OPT/releases"
install -d -m 750 -o "$KV_USUARIO" -g "$KV_USUARIO" "$KV_DATOS" "$KV_DATOS/archivos"
install -d -m 700 -o root -g root "$KV_RESPALDOS"

paso "3/9 Secretos (se conservan si ya existen)"
ENV="$KV_ETC/kuravet.env" ADMIN="$KV_ETC/admin.env"
APP_CLAVE=$(leer_env "$ENV" KV_DB_APP_CLAVE); APP_CLAVE=${APP_CLAVE:-$(aleatorio)}
REDIS_CLAVE=$(leer_env "$ENV" KV_REDIS_CLAVE); REDIS_CLAVE=${REDIS_CLAVE:-$(aleatorio)}
WEBHOOK=$(leer_env "$ENV" PAGOS_WEBHOOK_SECRETO); WEBHOOK=${WEBHOOK:-$(aleatorio 32)}
PIMIENTA=$(leer_env "$ENV" KV_PIMIENTA); PIMIENTA=${PIMIENTA:-$(aleatorio 32)}
NOTIF=$(leer_env "$ENV" NOTIFICADOR); NOTIF=${NOTIF:-log}
NOTIF_URL=$(leer_env "$ENV" NOTIFICADOR_URL); NOTIF_TOKEN=$(leer_env "$ENV" NOTIFICADOR_TOKEN)
DEMO=$(leer_env "$ENV" KV_DEMO)   # se conserva al reinstalar (servidor de demostración)
DUENO_CLAVE=$(leer_env "$ADMIN" KV_DB_DUENO_CLAVE); DUENO_CLAVE=${DUENO_CLAVE:-$(aleatorio)}
cat > "$ENV.nuevo" <<EOF
# Kuravet · configuración de la API y del proceso de tareas (generado por instalar.sh)
NODE_ENV=production
TZ=America/La_Paz
HOST=127.0.0.1
PORT=$KV_PUERTO
DATABASE_URL=postgres://kuravet_app:$APP_CLAVE@127.0.0.1:5432/kuravet
KV_DB_APP_CLAVE=$APP_CLAVE
REDIS_URL=redis://:$REDIS_CLAVE@127.0.0.1:6379
KV_REDIS_CLAVE=$REDIS_CLAVE
ALMACENAMIENTO=local
ALMACENAMIENTO_DIR=$KV_DATOS/archivos
PAGOS_WEBHOOK_SECRETO=$WEBHOOK
KV_PIMIENTA=$PIMIENTA
NOTIFICADOR=$NOTIF
NOTIFICADOR_URL=$NOTIF_URL
NOTIFICADOR_TOKEN=$NOTIF_TOKEN
KV_DOMINIO=$DOMINIO
KV_TLS=$TLS
${DEMO:+KV_DEMO=$DEMO}
EOF
install -m 640 -o root -g "$KV_USUARIO" "$ENV.nuevo" "$ENV"; rm -f "$ENV.nuevo"
cat > "$ADMIN.nuevo" <<EOF
# Credenciales del DUEÑO de la base: migraciones y respaldos. Sólo root.
DATABASE_URL_ADMIN=postgres://kuravet_owner:$DUENO_CLAVE@127.0.0.1:5432/kuravet
KV_DB_DUENO_CLAVE=$DUENO_CLAVE
PGHOST=127.0.0.1
PGUSER=kuravet_owner
PGPASSWORD=$DUENO_CLAVE
PGDATABASE=kuravet
EOF
install -m 600 -o root -g root "$ADMIN.nuevo" "$ADMIN"; rm -f "$ADMIN.nuevo"

paso "4/9 PostgreSQL y Redis"
servicio start postgresql
for i in $(seq 1 30); do runuser -u postgres -- psql -qAt -c 'select 1' >/dev/null 2>&1 && break; sleep 1; done
# Contraseñas por variables psql en la entrada estándar: no aparecen en `ps` ni en los registros.
runuser -u postgres -- psql -q -v ON_ERROR_STOP=1 -v dueno="$DUENO_CLAVE" -v app="$APP_CLAVE" <<'SQL'
SELECT format('CREATE ROLE kuravet_owner LOGIN CREATEDB PASSWORD %L', :'dueno') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kuravet_owner') \gexec
SELECT format('CREATE ROLE kuravet_app LOGIN PASSWORD %L', :'app') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kuravet_app') \gexec
ALTER ROLE kuravet_owner WITH LOGIN CREATEDB NOSUPERUSER NOBYPASSRLS PASSWORD :'dueno';
ALTER ROLE kuravet_app WITH LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE PASSWORD :'app';
SELECT 'CREATE DATABASE kuravet OWNER kuravet_owner' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'kuravet') \gexec
\c kuravet
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO kuravet_owner;
GRANT USAGE ON SCHEMA public TO kuravet_app;
SQL
# Redis: sólo local y con contraseña (archivo incluido, 640 redis)
cat > /etc/redis/kuravet.conf <<EOF
bind 127.0.0.1 -::1
requirepass $REDIS_CLAVE
maxmemory 256mb
maxmemory-policy noeviction
appendonly yes
EOF
chown redis:redis /etc/redis/kuravet.conf; chmod 640 /etc/redis/kuravet.conf
grep -q '^include /etc/redis/kuravet.conf' /etc/redis/redis.conf || echo 'include /etc/redis/kuravet.conf' >> /etc/redis/redis.conf
servicio restart redis-server
for i in $(seq 1 20); do redis-cli -a "$REDIS_CLAVE" --no-auth-warning ping 2>/dev/null | grep -q PONG && break; sleep 0.5; done

paso "5/9 Versión $VERSION"
RELEASE="$KV_OPT/releases/$VERSION-$(date +%Y%m%d%H%M%S)"
mkdir -p "$RELEASE"
cp -a "$PAQUETE/api" "$RELEASE/api"
cp -a "$PAQUETE/deploy" "$RELEASE/deploy"
chown -R root:"$KV_USUARIO" "$RELEASE"; chmod -R u=rwX,g=rX,o= "$RELEASE"
como_dueno "$RELEASE" scripts/migrar.js
ln -sfn "$RELEASE" "$KV_OPT/current.nuevo" && mv -T "$KV_OPT/current.nuevo" "$KV_OPT/current"

paso "6/9 Comandos de operación"
for c in actualizar revertir verificar; do install -m 750 "$PAQUETE/deploy/nativo/$c.sh" "/usr/local/sbin/kuravet-$c"; done
install -m 640 "$PAQUETE/deploy/nativo/lib.sh" "$KV_OPT/lib.sh"
install -m 750 "$PAQUETE/deploy/comun/respaldo.sh" "$KV_OPT/respaldo.sh"
cat > /usr/local/sbin/kuravet-respaldo <<EOF
#!/bin/bash
# Respaldos con las credenciales del dueño (admin.env). Uso: kuravet-respaldo respaldo | verificar [dump] | listar
set -a; . $KV_ETC/admin.env; set +a
export KV_DIR_RESPALDOS=$KV_RESPALDOS KV_DIR_ARCHIVOS=$KV_DATOS/archivos KV_RESPALDO_DIAS=\${KV_RESPALDO_DIAS:-30}
exec $KV_OPT/respaldo.sh "\$@"
EOF
cat > /usr/local/sbin/kuravet-crear-admin <<EOF
#!/bin/bash
# Crea o reinicia un administrador de OCORO: kuravet-crear-admin correo@ocoro.bo "Nombre"
. $KV_OPT/lib.sh
como_dueno $KV_OPT/current scripts/crear-admin-ocoro.js "\$@"
EOF
chmod 750 /usr/local/sbin/kuravet-respaldo /usr/local/sbin/kuravet-crear-admin
sed -i "s#^AQUI=.*#AQUI=$KV_OPT#; s#^\. \"\$AQUI/lib.sh\"#. $KV_OPT/lib.sh#" /usr/local/sbin/kuravet-actualizar /usr/local/sbin/kuravet-revertir /usr/local/sbin/kuravet-verificar

paso "7/9 Servicios"
for s in api worker; do
  sed "s#@NODE@#$NODE#g" "$PAQUETE/deploy/nativo/systemd/kuravet-$s.service" > "/etc/systemd/system/kuravet-$s.service"
  chmod 644 "/etc/systemd/system/kuravet-$s.service"
done
install -m 750 "$PAQUETE/deploy/nativo/sin-systemd.sh" /usr/local/sbin/kuravet-sin-systemd
sed -i "s#@NODE@#$NODE#g" /usr/local/sbin/kuravet-sin-systemd
if hay_systemd; then
  systemctl daemon-reload
  systemctl enable --now kuravet-api kuravet-worker
  systemctl restart kuravet-api kuravet-worker
else
  rojo "Aviso: systemd no está activo (contenedor o chroot). Se usa kuravet-sin-systemd; en un VPS normal no debería ocurrir."
  servicio restart kuravet-api; servicio restart kuravet-worker
fi
esperar_salud 60 || { rojo "La API no respondió; revise: journalctl -u kuravet-api -n 50"; exit 1; }
verde "API en línea"

paso "8/9 Nginx y certificado ($TLS)"
install -d -m 755 /etc/nginx/certificados /usr/share/nginx/kuravet
cp -a "$PAQUETE/deploy/comun/sitio/." /usr/share/nginx/kuravet/
install -m 644 "$PAQUETE/deploy/comun/nginx-comun.conf" /etc/nginx/kuravet-comun.conf
install -m 644 "$PAQUETE/deploy/comun/kuravet-proxy.conf" /etc/nginx/kuravet-proxy.conf
C=/etc/nginx/certificados
case "$TLS" in
  propio)
    openssl x509 -in "$CERT" -noout >/dev/null 2>&1 || morir "el certificado no es válido"
    [ "$(openssl x509 -in "$CERT" -noout -pubkey | openssl sha256)" = "$(openssl pkey -in "$CLAVE" -pubout | openssl sha256)" ] || morir "la clave no corresponde al certificado"
    openssl x509 -in "$CERT" -noout -checkhost "$DOMINIO" | grep -q 'does match' || morir "el certificado no cubre $DOMINIO"
    install -m 644 "$CERT" "$C/fullchain.pem"; install -m 600 "$CLAVE" "$C/privkey.pem" ;;
  ca-interna)
    if [ ! -f "$C/ca-kuravet.key" ]; then
      openssl req -x509 -newkey rsa:3072 -nodes -days 3650 -subj "/CN=Kuravet CA interna $DOMINIO" -keyout "$C/ca-kuravet.key" -out "$C/ca-kuravet.crt" 2>/dev/null
      chmod 600 "$C/ca-kuravet.key"
    fi
    if [ ! -f "$C/fullchain.pem" ] || ! openssl x509 -in "$C/fullchain.pem" -noout -checkhost "$DOMINIO" | grep -q 'does match'; then
      openssl req -newkey rsa:2048 -nodes -subj "/CN=$DOMINIO" -keyout "$C/privkey.pem" -out "$C/servidor.csr" 2>/dev/null
      printf 'subjectAltName=DNS:%s\nextendedKeyUsage=serverAuth\n' "$DOMINIO" > "$C/ext.cnf"
      openssl x509 -req -in "$C/servidor.csr" -CA "$C/ca-kuravet.crt" -CAkey "$C/ca-kuravet.key" -CAcreateserial -days 825 -extfile "$C/ext.cnf" -out "$C/fullchain.pem" 2>/dev/null
      rm -f "$C/servidor.csr" "$C/ext.cnf"; chmod 600 "$C/privkey.pem"
    fi
    chmod 644 "$C/ca-kuravet.crt" "$C/fullchain.pem" ;;
  certbot|ninguno)
    # certificado provisional para poder arrancar Nginx; certbot lo reemplaza
    if [ ! -f "$C/fullchain.pem" ]; then
      openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=$DOMINIO" -keyout "$C/privkey.pem" -out "$C/fullchain.pem" 2>/dev/null
      chmod 600 "$C/privkey.pem"; chmod 644 "$C/fullchain.pem"
    fi ;;
esac
cat > /etc/nginx/conf.d/kuravet-limites.conf <<'EOF'
limit_req_zone $binary_remote_addr zone=kv_ingreso:10m rate=10r/m;
limit_req_zone $binary_remote_addr zone=kv_api:10m rate=20r/s;
EOF
V6=""; [ -f /proc/net/if_inet6 ] && V6=1
{
  echo "upstream kuravet_api { server 127.0.0.1:$KV_PUERTO; keepalive 16; }"
  echo "server {"
  echo "  listen 80;"; [ -n "$V6" ] && echo "  listen [::]:80;"
  echo "  server_name $DOMINIO;"
  echo "  location /.well-known/acme-challenge/ { root /usr/share/nginx/kuravet; }"
  if [ "$TLS" = ninguno ]; then echo "  include /etc/nginx/kuravet-comun.conf;"; else echo "  location / { return 301 https://\$host\$request_uri; }"; fi
  echo "}"
  if [ "$TLS" != ninguno ]; then
    echo "server {"
    echo "  listen 443 ssl;"; [ -n "$V6" ] && echo "  listen [::]:443 ssl;"
    echo "  server_name $DOMINIO;"
    echo "  ssl_certificate $C/fullchain.pem;"
    echo "  ssl_certificate_key $C/privkey.pem;"
    echo "  include /etc/nginx/kuravet-comun.conf;"
    echo "}"
  fi
} > /etc/nginx/sites-available/kuravet
ln -sf /etc/nginx/sites-available/kuravet /etc/nginx/sites-enabled/kuravet
rm -f /etc/nginx/sites-enabled/default
nginx -t -q
servicio restart nginx
if [ "$TLS" = certbot ]; then
  certbot certonly --webroot -w /usr/share/nginx/kuravet -d "$DOMINIO" -m "$EMAIL" --agree-tos -n
  ln -sf "/etc/letsencrypt/live/$DOMINIO/fullchain.pem" "$C/fullchain.pem"
  ln -sf "/etc/letsencrypt/live/$DOMINIO/privkey.pem" "$C/privkey.pem"
  echo 'deploy-hook = nginx -s reload' >> /etc/letsencrypt/cli.ini
  servicio reload nginx
fi

paso "9/9 Respaldos, monitoreo y firewall"
cat > /etc/cron.d/kuravet <<'EOF'
# Kuravet: respaldo diario, verificación de restauración semanal y verificación horaria (hora de Bolivia)
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 1 * * * root kuravet-respaldo respaldo >> /var/log/kuravet-respaldo.log 2>&1
30 2 * * 0 root kuravet-respaldo verificar >> /var/log/kuravet-respaldo.log 2>&1
5 * * * * root kuravet-verificar --silencioso || logger -t kuravet "kuravet-verificar detectó fallas"
EOF
chmod 644 /etc/cron.d/kuravet
hay_systemd && systemctl enable --now cron >/dev/null 2>&1 || true
if [ "$FIREWALL" = 1 ]; then
  # Un fallo del firewall no interrumpe la instalación: queda como aviso.
  if apt-get install -y -qq ufw >/dev/null \
     && ufw allow 22/tcp >/dev/null && ufw allow 80/tcp >/dev/null && ufw allow 443/tcp >/dev/null \
     && ufw --force enable >/dev/null 2>&1; then
    verde "Firewall activo: 22, 80 y 443"
  else
    rojo "Aviso: no se pudo configurar UFW (continúa sin firewall; revíselo a mano)"
  fi
fi
[ -f "$KV_RESPALDOS/.primer-respaldo" ] || { /usr/local/sbin/kuravet-respaldo respaldo && touch "$KV_RESPALDOS/.primer-respaldo"; }

if [ -n "$ADMIN_OCORO" ]; then
  EXISTE=$(runuser -u postgres -- psql -d kuravet -qAt -c "SELECT count(*) FROM kv.usuarios WHERE rol = 'ocoro_admin'")
  if [ "$EXISTE" = 0 ]; then
    umask 077
    /usr/local/sbin/kuravet-crear-admin "$ADMIN_OCORO" "Administración OCORO" > /root/kuravet-credenciales-iniciales.txt
    verde "Credencial inicial en /root/kuravet-credenciales-iniciales.txt: léala, cámbiela al ingresar y borre el archivo."
  fi
fi

/usr/local/sbin/kuravet-verificar || true
verde "Kuravet $VERSION instalado en https://$DOMINIO"
[ "$TLS" = ca-interna ] && echo "Instale https://$DOMINIO/ca-kuravet.crt en los equipos y teléfonos de las clínicas."
exit 0
