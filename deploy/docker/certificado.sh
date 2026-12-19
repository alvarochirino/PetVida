#!/bin/bash
# Prepara ./certificados para el Nginx de Docker.
#   ./deploy/docker/certificado.sh ca-interna app.kuravet.bo
#   ./deploy/docker/certificado.sh propio fullchain.pem privkey.pem app.kuravet.bo
#   ./deploy/docker/certificado.sh certbot app.kuravet.bo correo@ocoro.bo   (requiere certbot en el anfitrión y el puerto 80 libre)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
C=./certificados; mkdir -p "$C"; umask 077
case "${1:-}" in
  ca-interna)
    D=${2:?dominio}
    [ -f "$C/ca-kuravet.key" ] || openssl req -x509 -newkey rsa:3072 -nodes -days 3650 -subj "/CN=Kuravet CA interna $D" -keyout "$C/ca-kuravet.key" -out "$C/ca-kuravet.crt" 2>/dev/null
    openssl req -newkey rsa:2048 -nodes -subj "/CN=$D" -keyout "$C/privkey.pem" -out "$C/srv.csr" 2>/dev/null
    printf 'subjectAltName=DNS:%s\nextendedKeyUsage=serverAuth\n' "$D" > "$C/ext.cnf"
    openssl x509 -req -in "$C/srv.csr" -CA "$C/ca-kuravet.crt" -CAkey "$C/ca-kuravet.key" -CAcreateserial -days 825 -extfile "$C/ext.cnf" -out "$C/fullchain.pem" 2>/dev/null
    rm -f "$C/srv.csr" "$C/ext.cnf"
    echo "Listo. Los equipos deben instalar https://$D/ca-kuravet.crt" ;;
  propio)
    CERT=${2:?fullchain}; KEY=${3:?privkey}; D=${4:?dominio}
    [ "$(openssl x509 -in "$CERT" -noout -pubkey | openssl sha256)" = "$(openssl pkey -in "$KEY" -pubout | openssl sha256)" ] || { echo "La clave no corresponde al certificado"; exit 1; }
    openssl x509 -in "$CERT" -noout -checkhost "$D" | grep -q 'does match' || { echo "El certificado no cubre $D"; exit 1; }
    cp "$CERT" "$C/fullchain.pem"; cp "$KEY" "$C/privkey.pem"; echo "Listo." ;;
  certbot)
    D=${2:?dominio}; M=${3:?correo}
    certbot certonly --standalone -d "$D" -m "$M" --agree-tos -n
    cp -L "/etc/letsencrypt/live/$D/fullchain.pem" "$C/fullchain.pem"; cp -L "/etc/letsencrypt/live/$D/privkey.pem" "$C/privkey.pem"
    echo "Listo. Renovación: programe 'certbot renew' y copie de nuevo los archivos; luego docker compose exec nginx nginx -s reload" ;;
  *) sed -n '2,6p' "$0"; exit 2 ;;
esac
# Nginx (usuario sin privilegios en el contenedor) debe poder leer el certificado y la CA, no la clave privada de la CA.
chmod 644 "$C"/fullchain.pem; [ -f "$C/ca-kuravet.crt" ] && chmod 644 "$C/ca-kuravet.crt"; chmod 600 "$C"/privkey.pem
[ -f "$C/ca-kuravet.key" ] && chmod 600 "$C/ca-kuravet.key"
