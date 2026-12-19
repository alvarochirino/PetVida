# Base de datos de PetVida

PostgreSQL 16 · esquema `kv` · Row-Level Security en 25 de las 28 tablas.

| Archivo | Contenido |
| --- | --- |
| `migraciones/001_esquema.sql` | Clínicas, usuarios, propietarios, mascotas, pacientes por clínica, actos clínicos y adendas, vacunas, recordatorios, citas, pagos, archivos, auditoría. Disparadores de inmutabilidad |
| `migraciones/002_seguridad.sql` | Roles, políticas RLS, permisos, contexto de seguridad (`kv.ctx_*`), funciones de confianza de ingreso, códigos y soporte |
| `migraciones/003_servicios.sql` | Catálogo y órdenes de los servicios PetVida (teleconsulta, planes, laboratorio, tienda, hospedaje, paseos, transporte), flujos de estado, pagos desde la app, panel |
| `migraciones/004_cuidado_integral.sql` | Ficha pública de la clínica, urgencias y ambulancia, visitas a domicilio, tratamientos y dosis, traspasos, seguros externos y reclamos, consejos (18 de la biblioteca) |
| `modelo-de-datos.md` | Diagrama entidad-relación, diccionario de columnas, reglas CHECK, políticas, disparadores y funciones. **Generado** con `npm run bd:documentar` |
| `diagrama-er.svg` | El mismo diagrama en imagen |
| `desarrollo/crear-roles-y-bases.sql` | Roles y bases del entorno local (lo usa `docker-compose.dev.yml`) |

## Roles

| Rol | Uso | Privilegios |
| --- | --- | --- |
| `kuravet_owner` | Migraciones, datos de demostración, respaldos | Dueño del esquema (no es superusuario) |
| `kuravet_app` | La API y el proceso de tareas | Sin `BYPASSRLS`: todas sus consultas pasan por las políticas |

La API fija el contexto (`kv.clinica_id`, `kv.usuario_id`, `kv.propietario_id`, `kv.rol`, `kv.modo`) al inicio de cada transacción. Sin contexto no se ve ninguna fila. Ver `backend/src/db.js`.

## Migraciones

- Se aplican con `npm run bd:migrar` (`backend/scripts/migrar.js`), en orden, cada una dentro de una transacción y una sola vez. Quedan registradas en `public.kuravet_migraciones` con su SHA-256.
- **No modifique una migración ya aplicada:** `migrar.js` se niega a continuar si cambió la huella. Los cambios van en una migración nueva (`005_…sql`).
- **Huellas actuales:** coinciden con las de la versión 0.3.0 instalada en los servidores.
- **En el paquete de instalación** las migraciones viajan en `api/db/migraciones/`, la ruta que usan los servidores. `deploy/empaquetar.sh` las copia ahí.

Las reglas de negocio que impone la base y sus códigos de error están en [../docs/reglas-de-negocio.md](../docs/reglas-de-negocio.md).
