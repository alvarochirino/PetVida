# PetVida (Kuravet) · imagen para Railway: API + proceso de tareas + interfaz (portal web y app móvil).
# Se construye desde la raíz del código fuente. No necesita Nginx: la API sirve la página (KV_SITIO_DIR).
# El despliegue con Docker Compose o nativo sigue usando deploy/docker/Dockerfile desde el paquete.

FROM node:22-bookworm-slim AS interfaz
WORKDIR /src
COPY frontend ./frontend
RUN mkdir -p deploy/comun && node frontend/construir.mjs

FROM node:22-bookworm-slim AS dependencias
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:22-bookworm-slim
ENV NODE_ENV=production TZ=America/La_Paz HOST=:: PORT=3000 \
    KV_SITIO_DIR=/app/sitio ALMACENAMIENTO=local ALMACENAMIENTO_DIR=/data/archivos
RUN apt-get update && apt-get install -y --no-install-recommends tzdata ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY backend/package.json ./
COPY backend/src ./src
COPY backend/scripts ./scripts
COPY base-de-datos/migraciones ./db/migraciones
COPY --from=interfaz /src/deploy/comun/sitio/index.html ./sitio/index.html
# Railway monta los volúmenes como root: el proceso corre como root dentro del contenedor
# para poder escribir los archivos clínicos en /data.
EXPOSE 3000
CMD ["node", "scripts/railway-iniciar.js"]
