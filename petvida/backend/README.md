# API de PetVida (Kuravet)

Node.js 22 · Fastify 5 · PostgreSQL 16 (rol `kuravet_app`, con RLS) · Redis (límites de ingreso y tareas) · archivos en disco o S3/MinIO.

```bash
npm ci                                  # dependencias (desde la raíz: npm run instalar)
cp .env.ejemplo .env                    # entorno local
node --env-file=.env scripts/migrar.js  # o desde la raíz: npm run bd:migrar
node --env-file=.env src/server.js      # o: npm run api
npm test                                # 38 pruebas (desde la raíz: npm run pruebas, que además migra kuravet_test)
```

| Carpeta | Contenido |
| --- | --- |
| `src/` | `server.js` (arranque), `app.js` (autenticación, soporte, errores), `config.js`, `db.js` (contexto RLS), `seguridad.js`, `servicios.js`, `worker.js` y `recordatorios.js` (tareas) |
| `src/routes/` | Rutas por dominio: `auth`, `clinica`, `servicios`, `cuidado`, `app-propietario`, `ocoro`, `pagos`, `salud`, `demo` |
| `scripts/` | `migrar.js`, `demo.js` (datos ficticios), `crear-admin-ocoro.js`, `carga.js` (prueba de volumen) |
| `test/` | Pruebas contra PostgreSQL y Redis reales: aislamiento, flujos, servicios, cuidado integral, almacenamiento S3 |

Rutas en [../docs/api.md](../docs/api.md). Las reglas de negocio las impone la base de datos (ver [../docs/reglas-de-negocio.md](../docs/reglas-de-negocio.md)).
