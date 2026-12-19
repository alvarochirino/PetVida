#!/bin/bash
# Publica un SERVIDOR DE DEMOSTRACIÓN de PetVida (Kuravet) en un VPS Ubuntu 22.04/24.04, con un solo comando:
# instala la plataforma (HTTPS, firewall, respaldos), carga las dos clínicas ficticias, OCORO y los
# propietarios de prueba, y activa el modo demostración (guía, bandeja de mensajes, simulador del banco).
#
#   sudo ./deploy/nativo/publicar-demo.sh --dominio demo.kuravet.bo --email ti@ocoro.bo
#   opciones: --tls certbot|ca-interna|ninguno (por defecto certbot)  --clave-demo Clave2026demo
#             --node-tar node-v22.x-linux-x64.tar.xz   --sin-firewall
#
# Es idempotente: si se vuelve a ejecutar, no duplica datos ni cambia contraseñas.
# NO use este servidor para clínicas reales: los datos y la contraseña común son de prueba.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$AQUI/lib.sh"

DOMINIO="" EMAIL="" TLS="certbot" CLAVE_DEMO="" NODE_TAR="" FIREWALL="--firewall"
while [ $# -gt 0 ]; do
  case "$1" in
    --dominio) DOMINIO=$2; shift 2 ;;
    --email) EMAIL=$2; shift 2 ;;
    --tls) TLS=$2; shift 2 ;;
    --clave-demo) CLAVE_DEMO=$2; shift 2 ;;
    --node-tar) NODE_TAR=$2; shift 2 ;;
    --sin-firewall) FIREWALL=""; shift ;;
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    *) morir "opción desconocida: $1" ;;
  esac
done
[ "$(id -u)" = 0 ] || morir "ejecute con sudo"
[ -n "$DOMINIO" ] || morir "falta --dominio (p. ej. demo.kuravet.bo, ya apuntando a la IP de este servidor)"

ARGS=(--dominio "$DOMINIO" --tls "$TLS")
[ -n "$EMAIL" ] && ARGS+=(--email "$EMAIL")
[ -n "$NODE_TAR" ] && ARGS+=(--node-tar "$NODE_TAR")
[ -n "$FIREWALL" ] && ARGS+=("$FIREWALL")
paso "Instalación de la plataforma"
"$AQUI/instalar.sh" "${ARGS[@]}"

paso "Datos de demostración"
ARCH=/root/kuravet-demo.txt
if [ "$(runuser -u postgres -- psql -d kuravet -qAt -c "SELECT count(*) FROM kv.clinicas WHERE subdominio = 'demo'")" = 0 ]; then
  CLAVE_DEMO=${CLAVE_DEMO:-Demo$(openssl rand -hex 5)k}
  ( umask 077; DEMO_CLAVE="$CLAVE_DEMO" como_dueno "$KV_OPT/current" scripts/demo.js > "$ARCH" )
  verde "Datos ficticios cargados"
else
  verde "Los datos de demostración ya existían: no se modifican"
fi

paso "Modo demostración"
ENV="$KV_ETC/kuravet.env"
if grep -q '^KV_DEMO=' "$ENV"; then sed -i 's/^KV_DEMO=.*/KV_DEMO=1/' "$ENV"; else echo 'KV_DEMO=1' >> "$ENV"; fi
servicio restart kuravet-api
esperar_salud 60 || morir "la API no respondió tras activar el modo demostración (revise: journalctl -u kuravet-api)"
curl -fs "http://127.0.0.1:$KV_PUERTO/api/salud" | grep -q '"demo":true' || morir "la API no quedó en modo demostración"
verde "Modo demostración activo"

echo
verde "PetVida (demostración) publicado en https://$DOMINIO"
[ -f "$ARCH" ] && { echo "Cuentas y contraseña común (guardadas en $ARCH):"; sed 's/^/  /' "$ARCH"; }
[ "$TLS" = ca-interna ] && echo "Instale https://$DOMINIO/ca-kuravet.crt en los equipos que abrirán la demo."
echo "kuravet-verificar marcará «MODO DEMOSTRACIÓN activo» como falla: es esperado en este servidor."
