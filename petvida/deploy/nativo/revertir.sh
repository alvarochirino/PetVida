#!/bin/bash
# Vuelve a una versión anterior SIN tocar la base de datos.
#   sudo kuravet-revertir --listar
#   sudo kuravet-revertir [nombre-de-release]   (por defecto, la anterior que no esté marcada como fallida)
# Si el destino no responde, vuelve sola a la versión de partida.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$AQUI/lib.sh"
[ "$(id -u)" = 0 ] || morir "ejecute con sudo"
ACTUAL=$(readlink -f "$KV_OPT/current")

if [ "${1:-}" = "--listar" ]; then
  for d in $(ls -1dt "$KV_OPT"/releases/*/); do
    d=${d%/}; m=""; [ "$d" = "$ACTUAL" ] && m=" (activa)"; [ -f "$d/.fallido" ] && m="$m (fallida)"
    echo "$(basename "$d")$m"
  done
  exit 0
fi

if [ -n "${1:-}" ]; then
  DESTINO="$KV_OPT/releases/$1"; [ -d "$DESTINO" ] || morir "no existe la versión $1"
else
  DESTINO=""
  for d in $(ls -1dt "$KV_OPT"/releases/*/); do
    d=${d%/}; [ "$d" = "$ACTUAL" ] && continue; [ -f "$d/.fallido" ] && continue
    DESTINO=$d; break
  done
  [ -n "$DESTINO" ] || morir "no hay una versión anterior utilizable"
fi
paso "Revirtiendo $(basename "$ACTUAL") → $(basename "$DESTINO")"
cambiar() { ln -sfn "$1" "$KV_OPT/current.nuevo" && mv -T "$KV_OPT/current.nuevo" "$KV_OPT/current"; servicio restart kuravet-api; servicio restart kuravet-worker; }
cambiar "$DESTINO"
if esperar_salud 60; then verde "En línea con $(basename "$DESTINO")"; exit 0; fi
rojo "$(basename "$DESTINO") no responde: se vuelve a $(basename "$ACTUAL")"
touch "$DESTINO/.fallido"
cambiar "$ACTUAL"
esperar_salud 60 && verde "Sistema en $(basename "$ACTUAL")" || rojo "ATENCIÓN: tampoco responde la versión de partida"
exit 1
