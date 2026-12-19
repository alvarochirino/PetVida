-- Roles y bases para DESARROLLO local (lo usa docker-compose.dev.yml; también puede ejecutarse con psql como superusuario).
-- En producción los crea el instalador con contraseñas aleatorias: deploy/nativo/instalar.sh o deploy/docker/initdb/10-kuravet.sh.
CREATE ROLE kuravet_owner LOGIN PASSWORD 'dueno' CREATEDB;     -- dueño del esquema: migraciones y datos de demostración
CREATE ROLE kuravet_app LOGIN PASSWORD 'app';                  -- rol de la API: sin BYPASSRLS, sujeto a las políticas
CREATE DATABASE kuravet OWNER kuravet_owner;                   -- desarrollo (npm run bd:migrar, npm run bd:demo, npm run api)
CREATE DATABASE kuravet_test OWNER kuravet_owner;              -- pruebas automáticas (npm run pruebas)
\connect kuravet
REVOKE ALL ON SCHEMA public FROM PUBLIC; GRANT ALL ON SCHEMA public TO kuravet_owner; GRANT USAGE ON SCHEMA public TO kuravet_app;
\connect kuravet_test
REVOKE ALL ON SCHEMA public FROM PUBLIC; GRANT ALL ON SCHEMA public TO kuravet_owner; GRANT USAGE ON SCHEMA public TO kuravet_app;
