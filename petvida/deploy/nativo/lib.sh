#!/bin/bash
# Funciones comunes de los scripts nativos de Kuravet.
KV_OPT=/opt/kuravet
KV_ETC=/etc/kuravet
KV_DATOS=/var/lib/kuravet
KV_RESPALDOS=/var/backups/kuravet
KV_USUARIO=kuravet
KV_PUERTO=3000

rojo() { printf '\033[31m%s\033[0m\n' "$*"; }
verde() { printf '\033[32m%s\033[0m\n' "$*"; }
paso() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
morir() { rojo "ERROR: $*" >&2; exit 1; }

hay_systemd() { [ -d /run/systemd/system ]; }

# Lee una variable de un archivo env sin ejecutarlo.
leer_env() { [ -f "$1" ] && grep -E "^$2=" "$1" | tail -n1 | cut -d= -f2- || true; }

aleatorio() { openssl rand -hex "${1:-24}"; }

# Arranca/reinicia servicios del sistema con o sin systemd (sin systemd: contenedores o chroot de pruebas).
servicio() {
  local accion=$1 nombre=$2
  if hay_systemd; then systemctl "$accion" "$nombre"; return; fi
  case "$nombre" in
    postgresql)
      local v; v=$(ls /etc/postgresql | sort -V | tail -n1)
      case "$accion" in
        start) pg_lsclusters -h | grep -q online || pg_ctlcluster "$v" main start ;;
        restart|reload) pg_ctlcluster "$v" main "$accion" ;;
        stop) pg_ctlcluster "$v" main stop || true ;;
        is-active) pg_lsclusters -h | grep -q online ;;
      esac ;;
    redis-server)
      case "$accion" in
        start|restart) redis-cli -a "$(leer_env "$KV_ETC/kuravet.env" KV_REDIS_CLAVE)" --no-auth-warning shutdown nosave >/dev/null 2>&1 || true
                       sleep 0.5; redis-server /etc/redis/redis.conf --daemonize yes ;;
        is-active) pgrep -x redis-server >/dev/null ;;
      esac ;;
    nginx)
      case "$accion" in
        start|restart) nginx -s quit 2>/dev/null || true; sleep 0.5; nginx ;;
        reload) nginx -s reload ;;
        is-active) pgrep -x nginx >/dev/null ;;
      esac ;;
    kuravet-api|kuravet-worker)
      /usr/local/sbin/kuravet-sin-systemd "$accion" "$nombre" ;;
  esac
}

esperar_salud() {
  local seg=${1:-60} i
  for ((i = 0; i < seg; i++)); do
    if curl -fs "http://127.0.0.1:$KV_PUERTO/api/salud" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  return 1
}

# Ejecuta un script de la versión indicada como dueño de la base (migraciones, alta de administradores).
# Las credenciales del dueño están en admin.env (600, root): el proceso de la API nunca las ve.
como_dueno() {
  local release=$1; shift
  ( set -a; . "$KV_ETC/kuravet.env"; . "$KV_ETC/admin.env"; set +a
    cd "$release/api" && "$(command -v node)" "$@" )
}
