#!/bin/bash
# Actualiza Kuravet a una nueva versión con respaldo previo, migraciones, cambio atómico y
# reversión automática si la nueva versión no responde.
#   sudo kuravet-actualizar kuravet-0.3.1.zip [--restaurar-bd-si-falla]
# --restaurar-bd-si-falla: si la versión nueva aplicó migraciones y luego falla, restaura la base
#                          al respaldo tomado justo antes (se pierden los datos escritos entretanto).
set -euo pipefail
umask 027
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$AQUI/lib.sh"

PAQ="${1:-}"; RESTAURAR=0
[ "${2:-}" = "--restaurar-bd-si-falla" ] && RESTAURAR=1
[ "$(id -u)" = 0 ] || morir "ejecute con sudo"
[ -n "$PAQ" ] && [ -e "$PAQ" ] || morir "uso: kuravet-actualizar paquete.zip|carpeta [--restaurar-bd-si-falla]"

TMP=$(mktemp -d); NUEVO=""; COMPLETO=0
# Si el proceso se interrumpe por cualquier causa, la versión nueva queda marcada como fallida
# para que kuravet-revertir nunca la elija.
trap 'rm -rf "$TMP"; [ -n "$NUEVO" ] && [ "$COMPLETO" = 0 ] && [ -d "$NUEVO" ] && touch "$NUEVO/.fallido"' EXIT
if [ -d "$PAQ" ]; then cp -a "$PAQ/." "$TMP/"; else unzip -q "$PAQ" -d "$TMP"; fi
RAIZ="$TMP"; [ -f "$RAIZ/api/package.json" ] || RAIZ=$(dirname "$(find "$TMP" -maxdepth 3 -path '*/api/package.json' | head -n1)")/..
RAIZ=$(cd "$RAIZ" && pwd)
[ -f "$RAIZ/api/package.json" ] && [ -d "$RAIZ/api/node_modules" ] || morir "el paquete no contiene api/ con node_modules"
VERSION=$(grep -m1 '"version"' "$RAIZ/api/package.json" | sed -E 's/.*"([0-9][^"]*)".*/\1/')
ANTERIOR=$(readlink -f "$KV_OPT/current")
paso "Actualizando $(basename "$ANTERIOR") → $VERSION"

paso "1/5 Respaldo previo"
/usr/local/sbin/kuravet-respaldo respaldo
DUMP=$(ls -1t "$KV_RESPALDOS"/kuravet_*.dump | head -n1)
MIG_ANTES=$(runuser -u postgres -- psql -d kuravet -qAt -c "SELECT count(*) FROM public.kuravet_migraciones")

paso "2/5 Nueva versión"
NUEVO="$KV_OPT/releases/$VERSION-$(date +%Y%m%d%H%M%S)"
mkdir -p "$NUEVO"; cp -a "$RAIZ/api" "$NUEVO/api"; cp -a "$RAIZ/deploy" "$NUEVO/deploy"
chown -R root:"$KV_USUARIO" "$NUEVO"; chmod -R u=rwX,g=rX,o= "$NUEVO"

paso "3/5 Migraciones"
if ! como_dueno "$NUEVO" scripts/migrar.js; then
  rojo "Las migraciones fallaron (cada una es transaccional: la base queda como estaba). Se mantiene $(basename "$ANTERIOR")."
  touch "$NUEVO/.fallido"; exit 1
fi
MIG_DESPUES=$(runuser -u postgres -- psql -d kuravet -qAt -c "SELECT count(*) FROM public.kuravet_migraciones")

paso "4/5 Cambio de versión"
cambiar() { ln -sfn "$1" "$KV_OPT/current.nuevo" && mv -T "$KV_OPT/current.nuevo" "$KV_OPT/current"; servicio restart kuravet-api; servicio restart kuravet-worker; }
cambiar "$NUEVO"
if esperar_salud 60; then
  verde "Versión $VERSION en línea"
else
  rojo "La versión $VERSION no responde: se vuelve a $(basename "$ANTERIOR")"
  touch "$NUEVO/.fallido"
  if [ "$MIG_DESPUES" != "$MIG_ANTES" ]; then
    if [ "$RESTAURAR" = 1 ]; then
      rojo "Restaurando la base al respaldo previo $(basename "$DUMP")"
      servicio stop kuravet-api; servicio stop kuravet-worker
      runuser -u postgres -- psql -q -c "DROP DATABASE kuravet WITH (FORCE)" -c "CREATE DATABASE kuravet OWNER kuravet_owner"
      runuser -u postgres -- psql -q -d kuravet -c "REVOKE ALL ON SCHEMA public FROM PUBLIC" -c "GRANT ALL ON SCHEMA public TO kuravet_owner" -c "GRANT USAGE ON SCHEMA public TO kuravet_app"
      /usr/local/sbin/kuravet-respaldo restaurar "$DUMP"
    else
      rojo "Aviso: la versión nueva aplicó migraciones ($MIG_ANTES → $MIG_DESPUES). Si la versión anterior no funciona con ellas, repita con --restaurar-bd-si-falla o restaure $(basename "$DUMP")."
    fi
  fi
  cambiar "$ANTERIOR"
  esperar_salud 60 && verde "Sistema en $(basename "$ANTERIOR")" || rojo "ATENCIÓN: la versión anterior tampoco responde"
  exit 1
fi

COMPLETO=1
paso "5/5 Limpieza"
# Comandos de operación de la versión nueva
for c in actualizar revertir verificar; do
  install -m 750 "$NUEVO/deploy/nativo/$c.sh" "/usr/local/sbin/kuravet-$c"
  sed -i "s#^AQUI=.*#AQUI=$KV_OPT#; s#^\. \"\$AQUI/lib.sh\"#. $KV_OPT/lib.sh#" "/usr/local/sbin/kuravet-$c"
done
install -m 640 "$NUEVO/deploy/nativo/lib.sh" "$KV_OPT/lib.sh"
install -m 750 "$NUEVO/deploy/comun/respaldo.sh" "$KV_OPT/respaldo.sh"
# conservar las 5 versiones más recientes (además de la activa)
ls -1dt "$KV_OPT"/releases/*/ | tail -n +6 | while read -r d; do [ "$(readlink -f "$d")" = "$(readlink -f "$KV_OPT/current")" ] || rm -rf "$d"; done
/usr/local/sbin/kuravet-verificar || true
