#!/bin/bash
# Programador del contenedor de respaldos: respaldo diario a KV_RESPALDO_HORA (hora de Bolivia)
# y verificación de restauración los domingos una hora después.
# También acepta órdenes directas: docker compose run --rm respaldos respaldo | verificar [dump] | listar
set -uo pipefail
R=/respaldos/respaldo.sh
if [ $# -gt 0 ]; then exec bash "$R" "$@"; fi

HORA="${KV_RESPALDO_HORA:-01:30}"
H=${HORA%%:*}; M=${HORA##*:}
VH=$(printf '%02d' $(( (10#$H + 1) % 24 )))
echo "programador: respaldo diario ${HORA} y verificación los domingos ${VH}:${M} (TZ=${TZ:-UTC})"
ultimo=""
while true; do
  ahora=$(date +%H:%M); dia=$(date +%u); hoy=$(date +%F)
  if [ "$ahora" = "$HORA" ] && [ "$ultimo" != "r$hoy" ]; then
    bash "$R" respaldo || echo "programador: FALLA del respaldo"
    ultimo="r$hoy"
  fi
  if [ "$dia" = "7" ] && [ "$ahora" = "${VH}:${M}" ] && [ "$ultimo" != "v$hoy" ]; then
    bash "$R" verificar || echo "programador: FALLA de la verificación"
    ultimo="v$hoy"
  fi
  sleep 20
done
