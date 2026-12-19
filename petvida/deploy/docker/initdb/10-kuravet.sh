#!/bin/bash
# Se ejecuta una sola vez, al crear el volumen de la base.
# Crea el rol dueño (migraciones, respaldos) y el rol de la API, ambos SIN superusuario.
# Las contraseñas se pasan por variables psql, nunca en la línea de comandos visible en `ps`.
set -euo pipefail
psql -v ON_ERROR_STOP=1 --username postgres --dbname postgres \
  -v dueno="$KV_DB_DUENO_CLAVE" -v app="$KV_DB_APP_CLAVE" <<'SQL'
CREATE ROLE kuravet_owner LOGIN CREATEDB PASSWORD :'dueno';
CREATE ROLE kuravet_app LOGIN PASSWORD :'app';
CREATE DATABASE kuravet OWNER kuravet_owner;
\c kuravet
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO kuravet_owner;
GRANT USAGE ON SCHEMA public TO kuravet_app;
SQL
echo "kuravet: roles y base creados"
