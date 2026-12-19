#!/bin/bash
# Respaldos de Kuravet (nativo y Docker). Usa las variables estándar de libpq (PGHOST, PGUSER,
# PGPASSWORD o ~/.pgpass, PGDATABASE) con el rol DUEÑO: no requiere superusuario.
#
#   respaldo.sh respaldo                 base (pg_dump -Fc) + archivos (tar.gz) + SHA-256; borra los de más de N días
#   respaldo.sh verificar [archivo.dump] restaura en una base temporal y comprueba estructura, políticas y conteos
#   respaldo.sh restaurar archivo.dump   restaura sobre la base indicada en PGDATABASE (debe estar vacía)
#   respaldo.sh listar
#
# Variables: KV_DIR_RESPALDOS (destino), KV_DIR_ARCHIVOS (archivos clínicos; vacío = no respaldar),
#            KV_RESPALDO_DIAS (retención, 30 por defecto)
set -euo pipefail
umask 077

DIR="${KV_DIR_RESPALDOS:-/var/backups/kuravet}"
DIAS="${KV_RESPALDO_DIAS:-30}"
ARCH="${KV_DIR_ARCHIVOS:-}"
mkdir -p "$DIR"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') respaldo: $*"; }
sha_ok() { (cd "$(dirname "$1")" && sha256sum --status -c "$(basename "$1").sha256"); }

respaldo() {
  local marca dump tmp
  marca=$(date +%Y%m%d_%H%M%S)
  dump="$DIR/kuravet_${marca}.dump"
  tmp="$dump.parcial"
  pg_dump --format=custom --compress=6 --no-owner --file="$tmp"
  mv "$tmp" "$dump"
  (cd "$DIR" && sha256sum "$(basename "$dump")" > "$(basename "$dump").sha256")
  log "base: $(basename "$dump") ($(du -h "$dump" | cut -f1))"

  if [ -n "$ARCH" ] && [ -d "$ARCH" ]; then
    local tgz="$DIR/archivos_${marca}.tar.gz"
    tar -C "$ARCH" -czf "$tgz.parcial" . && mv "$tgz.parcial" "$tgz"
    (cd "$DIR" && sha256sum "$(basename "$tgz")" > "$(basename "$tgz").sha256")
    log "archivos: $(basename "$tgz") ($(du -h "$tgz" | cut -f1))"
  fi

  find "$DIR" -maxdepth 1 -type f \( -name 'kuravet_*.dump*' -o -name 'archivos_*.tar.gz*' \) -mtime +"$DIAS" -print -delete \
    | sed 's/^/  borrado por antigüedad: /' || true
}

ultimo() { ls -1t "$DIR"/kuravet_*.dump 2>/dev/null | head -n1; }

verificar() {
  local dump="${1:-$(ultimo)}"
  [ -n "$dump" ] && [ -f "$dump" ] || { log "no hay respaldos para verificar"; return 2; }
  sha_ok "$dump" || { log "FALLA: SHA-256 no coincide en $(basename "$dump")"; return 1; }
  local tmpdb="kuravet_verif_$$"
  local base="${PGDATABASE:-kuravet}"
  trap 'PGDATABASE=postgres psql -q -c "DROP DATABASE IF EXISTS $tmpdb" >/dev/null 2>&1 || true' RETURN
  PGDATABASE=postgres psql -q -v ON_ERROR_STOP=1 -c "CREATE DATABASE $tmpdb" >/dev/null
  PGDATABASE="$tmpdb" pg_restore --no-owner --exit-on-error --dbname="$tmpdb" "$dump"
  local r
  r=$(PGDATABASE="$tmpdb" psql -qAt -v ON_ERROR_STOP=1 -c "
    SELECT (SELECT max(nombre) FROM public.kuravet_migraciones) || '|' ||
           (SELECT count(*) FROM pg_policies WHERE schemaname = 'kv') || '|' ||
           (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'kv' AND c.relkind = 'r' AND c.relrowsecurity) || '|' ||
           (SELECT count(*) FROM kv.clinicas) || '|' || (SELECT count(*) FROM kv.mascotas) || '|' ||
           (SELECT count(*) FROM kv.actos_clinicos) || '|' || (SELECT count(*) FROM kv.auditoria)")
  IFS='|' read -r mig pol rls cl ma ac au <<<"$r"
  if [ "${pol:-0}" -lt 30 ] || [ "${rls:-0}" -lt 15 ]; then
    log "FALLA: la copia restaurada perdió políticas de aislamiento (políticas=$pol, tablas con RLS=$rls)"; return 1
  fi
  log "OK $(basename "$dump"): migración $mig · $pol políticas · $rls tablas con RLS · clínicas $cl · mascotas $ma · actos $ac · auditoría $au"
  date -Is > "$DIR/.ultima-verificacion-ok"
  : "$base"
}

restaurar() {
  local dump="$1"
  [ -f "$dump" ] || { log "no existe $dump"; return 2; }
  sha_ok "$dump" || { log "FALLA: SHA-256 no coincide"; return 1; }
  local n
  n=$(psql -qAt -c "SELECT count(*) FROM pg_tables WHERE schemaname = 'kv'" 2>/dev/null || echo 0)
  [ "$n" = "0" ] || { log "la base $PGDATABASE no está vacía ($n tablas en kv); recree la base antes de restaurar"; return 1; }
  pg_restore --no-owner --exit-on-error --dbname="$PGDATABASE" "$dump"
  log "restaurado $(basename "$dump") en $PGDATABASE"
}

case "${1:-}" in
  respaldo) respaldo ;;
  verificar) verificar "${2:-}" ;;
  restaurar) restaurar "${2:?indique el archivo .dump}" ;;
  listar) ls -lh "$DIR" ;;
  *) echo "Uso: $0 respaldo | verificar [archivo.dump] | restaurar archivo.dump | listar"; exit 2 ;;
esac
