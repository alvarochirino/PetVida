#!/bin/bash
# Genera el paquete de instalación dist/kuravet-<versión>.zip con las dependencias de producción
# incluidas (el servidor no necesita acceso al registro npm).
#
# El código fuente está ordenado por capas (backend/, base-de-datos/, frontend/). El paquete conserva la
# disposición que esperan los servidores ya instalados y los instaladores: api/ (backend + db/migraciones),
# deploy/ (con la interfaz armada en deploy/comun/sitio) y docker-compose.yml. Así un servidor con 0.3.0
# se actualiza con «kuravet-actualizar» sin cambios.
set -euo pipefail
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION=$(node -p "require('$RAIZ/backend/package.json').version")
NOMBRE="kuravet-$VERSION"
SAL="$RAIZ/dist/$NOMBRE"
rm -rf "$SAL" "$RAIZ/dist/$NOMBRE.zip"; mkdir -p "$SAL/api/db"
node "$RAIZ/frontend/construir.mjs" >/dev/null   # interfaz web -> deploy/comun/sitio/index.html
cp -a "$RAIZ/backend/package.json" "$RAIZ/backend/package-lock.json" "$RAIZ/backend/src" "$RAIZ/backend/scripts" "$RAIZ/backend/test" "$SAL/api/"
cp -a "$RAIZ/base-de-datos/migraciones" "$SAL/api/db/migraciones"
( cd "$SAL/api" && npm ci --omit=dev --no-audit --no-fund --loglevel=error )
cp -a "$RAIZ/deploy" "$SAL/deploy"; rm -rf "$SAL/deploy/pruebas"
mkdir -p "$SAL/frontend"
( cd "$RAIZ/frontend" && cp -a construir.mjs manifiesto.json plantilla.html estilos simulador src dist "$SAL/frontend/" )
cp -a "$RAIZ/base-de-datos" "$RAIZ/docs" "$RAIZ/README.md" "$RAIZ/docker-compose.yml" "$SAL/"
find "$SAL" -name '*.sh' -exec chmod 755 {} +
( cd "$RAIZ/dist" && zip -qr "$NOMBRE.zip" "$NOMBRE" && sha256sum "$NOMBRE.zip" > "$NOMBRE.zip.sha256" )
echo "Paquete: dist/$NOMBRE.zip ($(du -h "$RAIZ/dist/$NOMBRE.zip" | cut -f1))"
cat "$RAIZ/dist/$NOMBRE.zip.sha256"
