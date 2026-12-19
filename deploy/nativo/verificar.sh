#!/bin/bash
# Verificación del estado de Kuravet. Código de salida = número de FALLAS (0 = todo bien).
#   sudo kuravet-verificar [--silencioso]
set -uo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$AQUI/lib.sh"
SIL=0; [ "${1:-}" = "--silencioso" ] && SIL=1
F=0 A=0
ok() { [ $SIL = 1 ] || printf '  \033[32mOK\033[0m     %s\n' "$*"; }
aviso() { A=$((A + 1)); [ $SIL = 1 ] || printf '  \033[33mAVISO\033[0m  %s\n' "$*"; }
falla() { F=$((F + 1)); printf '  \033[31mFALLA\033[0m  %s\n' "$*"; }
sql() { runuser -u postgres -- psql -d kuravet -qAt -c "$1" 2>/dev/null; }

[ $SIL = 1 ] || echo "Kuravet · verificación $(date '+%Y-%m-%d %H:%M')"
DOMINIO=$(leer_env "$KV_ETC/kuravet.env" KV_DOMINIO)
TLS=$(leer_env "$KV_ETC/kuravet.env" KV_TLS)

for s in postgresql redis-server nginx kuravet-api kuravet-worker; do
  servicio is-active "$s" >/dev/null 2>&1 && ok "servicio $s activo" || falla "servicio $s detenido"
done

S=$(curl -fs "http://127.0.0.1:$KV_PUERTO/api/salud" 2>/dev/null)
if [ -n "$S" ] && echo "$S" | grep -q '"estado":"ok"'; then
  ok "API saludable ($(echo "$S" | grep -o '"version":"[^"]*"' | cut -d'"' -f4), $(echo "$S" | grep -o '"migracion":"[^"]*"' | cut -d'"' -f4))"
else
  falla "API sin respuesta o degradada: ${S:-sin respuesta}"
fi
echo "$S" | grep -q '"demo":true' && falla "MODO DEMOSTRACIÓN activo (KV_DEMO=1): sólo para datos ficticios; quítelo de $KV_ETC/kuravet.env antes de cargar clínicas reales"
echo "$S" | grep -q '"tipo":"log"' && aviso "notificador en modo 'log': los códigos y recordatorios no llegan a los teléfonos (configure NOTIFICADOR=webhook)"

if [ -n "$DOMINIO" ] && [ "$TLS" != ninguno ]; then
  CA=(); [ "$TLS" = ca-interna ] && CA=(--cacert /etc/nginx/certificados/ca-kuravet.crt)
  [ "$TLS" = certbot ] || [ "$TLS" = propio ] || [ "$TLS" = ca-interna ] || CA=(-k)
  if curl -fs "${CA[@]}" --resolve "$DOMINIO:443:127.0.0.1" "https://$DOMINIO/api/salud" >/dev/null; then ok "HTTPS válido para $DOMINIO"
  else falla "HTTPS no responde o el certificado no es válido para $DOMINIO"; fi
  FIN=$(openssl x509 -enddate -noout -in /etc/nginx/certificados/fullchain.pem 2>/dev/null | cut -d= -f2)
  if [ -n "$FIN" ]; then
    DIAS=$(( ($(date -d "$FIN" +%s) - $(date +%s)) / 86400 ))
    [ "$DIAS" -gt 14 ] && ok "certificado vence en $DIAS días" || falla "el certificado vence en $DIAS días"
  fi
  [ "$TLS" = ca-interna ] && aviso "CA interna: cada teléfono y equipo debe instalar https://$DOMINIO/ca-kuravet.crt"
  CN=$(openssl x509 -issuer -noout -in /etc/nginx/certificados/fullchain.pem 2>/dev/null)
  [ "$TLS" = certbot ] && echo "$CN" | grep -q "CN *= *$DOMINIO" && aviso "certificado provisional autofirmado: certbot aún no emitió el definitivo"
fi

R=$(sql "SELECT CASE WHEN rolsuper OR rolbypassrls OR rolcreaterole THEN 'peligro' ELSE 'ok' END FROM pg_roles WHERE rolname = 'kuravet_app'")
[ "$R" = "ok" ] && ok "rol de la API sin superusuario, BYPASSRLS ni CREATEROLE" || falla "el rol kuravet_app tiene privilegios peligrosos (${R:-no existe})"
O=$(sql "SELECT count(*) FROM pg_tables WHERE schemaname = 'kv' AND tableowner = 'kuravet_app'")
[ "$O" = "0" ] && ok "la API no es dueña de ninguna tabla" || falla "kuravet_app es dueño de $O tablas (las políticas no le aplicarían)"
N=$(sql "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'kv' AND c.relkind = 'r' AND NOT c.relrowsecurity AND c.relname NOT IN ('sesiones', 'otp', 'codigos_compartir')")
[ "$N" = "0" ] && ok "aislamiento por clínica (RLS) activo en todas las tablas" || falla "$N tablas sin RLS"

U=$(ls -1t "$KV_RESPALDOS"/kuravet_*.dump 2>/dev/null | head -n1)
if [ -z "$U" ]; then falla "no hay respaldos"
else
  H=$(( ($(date +%s) - $(stat -c %Y "$U")) / 3600 ))
  [ "$H" -le 26 ] && ok "último respaldo hace $H h ($(basename "$U"))" || falla "el último respaldo tiene $H horas"
fi
V="$KV_RESPALDOS/.ultima-verificacion-ok"
if [ -f "$V" ]; then
  D=$(( ($(date +%s) - $(stat -c %Y "$V")) / 86400 ))
  [ "$D" -le 8 ] && ok "restauración verificada hace $D días" || aviso "la última verificación de restauración tiene $D días"
else aviso "todavía no se verificó una restauración (se hace los domingos 02:30, o: kuravet-respaldo verificar)"; fi
aviso_copia=1; [ -f "$KV_ETC/copia-externa" ] && aviso_copia=0
[ $aviso_copia = 1 ] && aviso "configure la copia de respaldos FUERA del servidor (ver docs) y luego: touch $KV_ETC/copia-externa"

P=$(stat -c %a "$KV_ETC/admin.env" 2>/dev/null)
[ "$P" = "600" ] && ok "credenciales del dueño de la base protegidas (600)" || falla "admin.env con permisos $P (deben ser 600)"
P=$(stat -c '%a %U:%G' "$KV_ETC/kuravet.env" 2>/dev/null)
[ "$P" = "640 root:kuravet" ] && ok "configuración de la API protegida (640 root:kuravet)" || falla "kuravet.env con permisos $P"

USO=$(df -P / | awk 'NR==2{gsub("%","",$5); print $5}')
[ "$USO" -lt 85 ] && ok "disco al $USO %" || falla "disco al $USO %"
[ -f /root/kuravet-credenciales-iniciales.txt ] && aviso "borre /root/kuravet-credenciales-iniciales.txt después de cambiar la contraseña"

[ $SIL = 1 ] || echo "Resultado: $F falla(s), $A aviso(s)"
exit $F
