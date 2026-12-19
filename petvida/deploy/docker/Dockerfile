# Imagen de la API y del proceso de tareas de Kuravet.
# Base Debian (bookworm-slim) para tener tzdata y las mismas herramientas que la instalación nativa.
ARG NODE_IMAGE=node:22-bookworm-slim
FROM ${NODE_IMAGE} AS dependencias
WORKDIR /app
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM ${NODE_IMAGE}
ARG KV_VERSION=0.1.0
ENV NODE_ENV=production TZ=America/La_Paz KV_VERSION=${KV_VERSION} HOST=0.0.0.0 PORT=3000
RUN apt-get update && apt-get install -y --no-install-recommends tzdata ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && (id -u node >/dev/null 2>&1 || useradd -u 1000 -m node)
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY api/package.json ./
COPY api/src ./src
COPY api/scripts ./scripts
COPY api/db ./db
USER 1000:1000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/salud').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
