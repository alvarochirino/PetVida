# Modelo de datos de PetVida (esquema `kv`)

> Documento generado por `npm run bd:documentar` a partir de la base migrada. No lo edite a mano: cambie las migraciones y vuelva a generarlo.

Migraciones aplicadas: `001_esquema.sql`, `002_seguridad.sql`, `003_servicios.sql`, `004_cuidado_integral.sql`. 28 tablas, 25 con Row-Level Security, 58 políticas, 61 funciones y 7 disparadores.

## Diagrama entidad-relación

Sólo claves primarias y foráneas; el detalle de cada tabla está en el diccionario.

```mermaid
erDiagram
  usuarios ||--o{ accesos_soporte : "aprobado_por"
  clinicas ||--o{ accesos_soporte : "clinica_id"
  usuarios ||--o{ accesos_soporte : "solicitante_id"
  usuarios ||--o{ actos_clinicos : "autor_id"
  clinicas ||--o{ actos_clinicos : "clinica_id"
  usuarios ||--o{ actos_clinicos : "firmado_por"
  mascotas ||--o{ actos_clinicos : "mascota_id"
  actos_clinicos ||--o{ adendas : "acto_id"
  usuarios ||--o{ adendas : "autor_id"
  clinicas ||--o{ adendas : "clinica_id"
  actos_clinicos ||--o{ archivos : "acto_id"
  clinicas ||--o{ archivos : "clinica_id"
  mascotas ||--o{ archivos : "mascota_id"
  clinicas ||--o{ catalogo : "clinica_id"
  clinicas ||--o{ citas : "clinica_id"
  mascotas ||--o{ citas : "mascota_id"
  usuarios ||--o{ citas : "profesional_id"
  mascotas ||--o{ codigos_compartir : "mascota_id"
  clinicas ||--o{ codigos_compartir : "usado_por"
  clinicas ||--o{ consejos : "clinica_id"
  clinicas ||--o{ consejos_enviados : "clinica_id"
  consejos ||--o{ consejos_enviados : "consejo_id"
  usuarios ||--o{ consejos_enviados : "enviado_por"
  mascotas ||--o{ consejos_enviados : "mascota_id"
  propietarios ||--o{ consejos_enviados : "propietario_id"
  clinicas ||--o{ consentimientos : "clinica_id"
  mascotas ||--o{ consentimientos : "mascota_id"
  propietarios ||--o{ mascotas : "propietario_id"
  catalogo ||--o{ orden_items : "catalogo_id"
  ordenes ||--o{ orden_items : "orden_id"
  clinicas ||--o{ ordenes : "clinica_id"
  mascotas ||--o{ ordenes : "mascota_id"
  propietarios ||--o{ ordenes : "propietario_id"
  usuarios ||--o{ ordenes : "validado_por"
  clinicas ||--o{ pacientes_clinica : "clinica_id"
  mascotas ||--o{ pacientes_clinica : "mascota_id"
  clinicas ||--o{ pacientes_clinica : "trasladado_a"
  clinicas ||--o{ pagos : "clinica_id"
  mascotas ||--o{ pagos : "mascota_id"
  ordenes ||--o{ pagos : "orden_id"
  mascotas ||--o{ polizas : "mascota_id"
  propietarios ||--o{ polizas : "propietario_id"
  clinicas ||--o{ reclamos : "clinica_id"
  usuarios ||--o{ reclamos : "creado_por"
  mascotas ||--o{ reclamos : "mascota_id"
  ordenes ||--o{ reclamos : "orden_id"
  polizas ||--o{ reclamos : "poliza_id"
  clinicas ||--o{ recordatorios : "clinica_id"
  citas ||--o{ recordatorios : "convertido_cita_id"
  mascotas ||--o{ recordatorios : "mascota_id"
  vacunaciones ||--o{ recordatorios : "vacunacion_id"
  usuarios ||--o{ sesiones : "usuario_id"
  clinicas ||--o{ traspasos : "destino_id"
  mascotas ||--o{ traspasos : "mascota_id"
  clinicas ||--o{ traspasos : "origen_id"
  propietarios ||--o{ traspasos : "propietario_id"
  usuarios ||--o{ traspasos : "resuelto_por"
  recordatorios ||--o{ tratamiento_dosis : "recordatorio_id"
  tratamientos ||--o{ tratamiento_dosis : "tratamiento_id"
  clinicas ||--o{ tratamientos : "clinica_id"
  mascotas ||--o{ tratamientos : "mascota_id"
  usuarios ||--o{ tratamientos : "veterinario_id"
  clinicas ||--o{ usuarios : "clinica_id"
  actos_clinicos ||--o{ vacunaciones : "acto_id"
  clinicas ||--o{ vacunaciones : "clinica_id"
  mascotas ||--o{ vacunaciones : "mascota_id"
  accesos_soporte {
    uuid id PK
    uuid clinica_id FK
    uuid solicitante_id FK
    uuid aprobado_por FK
  }
  actos_clinicos {
    uuid id PK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid autor_id FK
    uuid firmado_por FK
  }
  adendas {
    uuid id PK
    uuid acto_id FK
    uuid clinica_id FK
    uuid autor_id FK
  }
  archivos {
    uuid id PK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid acto_id FK
  }
  auditoria {
    bigint id PK
  }
  catalogo {
    uuid id PK
    uuid clinica_id FK
  }
  citas {
    uuid id PK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid profesional_id FK
  }
  clinicas {
    uuid id PK
  }
  codigos_compartir {
    text codigo_hash PK
    uuid mascota_id FK
    uuid usado_por FK
  }
  consejos {
    uuid id PK
    uuid clinica_id FK
  }
  consejos_enviados {
    uuid id PK
    uuid consejo_id FK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid propietario_id FK
    uuid enviado_por FK
  }
  consentimientos {
    uuid id PK
    uuid mascota_id FK
    uuid clinica_id FK
  }
  mascotas {
    uuid id PK
    uuid propietario_id FK
  }
  orden_items {
    uuid id PK
    uuid orden_id FK
    uuid catalogo_id FK
  }
  ordenes {
    uuid id PK
    uuid clinica_id FK
    uuid propietario_id FK
    uuid mascota_id FK
    uuid validado_por FK
  }
  otp {
    text telefono PK
  }
  pacientes_clinica {
    uuid clinica_id PK, FK
    uuid mascota_id PK, FK
    uuid trasladado_a FK
  }
  pagos {
    uuid id PK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid orden_id FK
  }
  polizas {
    uuid id PK
    uuid mascota_id FK
    uuid propietario_id FK
  }
  propietarios {
    uuid id PK
  }
  reclamos {
    uuid id PK
    uuid poliza_id FK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid orden_id FK
    uuid creado_por FK
  }
  recordatorios {
    uuid id PK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid vacunacion_id FK
    uuid convertido_cita_id FK
  }
  sesiones {
    text token_hash PK
    uuid usuario_id FK
  }
  traspasos {
    uuid id PK
    uuid mascota_id FK
    uuid propietario_id FK
    uuid origen_id FK
    uuid destino_id FK
    uuid resuelto_por FK
  }
  tratamiento_dosis {
    uuid id PK
    uuid tratamiento_id FK
    uuid recordatorio_id FK
  }
  tratamientos {
    uuid id PK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid veterinario_id FK
  }
  usuarios {
    uuid id PK
    uuid clinica_id FK
  }
  vacunaciones {
    uuid id PK
    uuid clinica_id FK
    uuid mascota_id FK
    uuid acto_id FK
  }
```

## Diccionario de datos

### kv.accesos_soporte

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí |  | kv.clinicas |  |
| `solicitante_id` | uuid | sí | `kv.ctx_usuario()` | kv.usuarios |  |
| `ticket` | text | sí |  |  |  |
| `motivo` | text | sí |  |  |  |
| `aprobado_por` | uuid |  |  | kv.usuarios |  |
| `aprobado_en` | timestamp with time zone |  |  |  |  |
| `expira_en` | timestamp with time zone |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Políticas: `accesos_alta` (INSERT), `accesos_aprobar` (UPDATE), `accesos_ver` (SELECT)

### kv.actos_clinicos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí | `kv.ctx_clinica()` | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `autor_id` | uuid | sí | `kv.ctx_usuario()` | kv.usuarios |  |
| `tipo` | text | sí |  |  |  |
| `motivo` | text | sí |  |  |  |
| `contenido` | jsonb | sí | `'{}'::jsonb` |  |  |
| `indicaciones_propietario` | text |  |  |  |  |
| `visible_propietario` | boolean | sí | `true` |  |  |
| `firmado_en` | timestamp with time zone |  |  |  |  |
| `firmado_por` | uuid |  |  | kv.usuarios |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK ((tipo = ANY (ARRAY['consulta'::text, 'vacunacion'::text, 'cirugia'::text, 'laboratorio'::text, 'control'::text, 'hospitalizacion'::text])))`

Políticas: `actos_alta` (INSERT), `actos_cambio` (UPDATE), `actos_ver` (SELECT)

Disparadores: `acto_inmutable` → `kv.trg_acto_inmutable()`

### kv.adendas

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `acto_id` | uuid | sí |  | kv.actos_clinicos |  |
| `clinica_id` | uuid | sí | `kv.ctx_clinica()` | kv.clinicas |  |
| `autor_id` | uuid | sí | `kv.ctx_usuario()` | kv.usuarios |  |
| `texto` | text | sí |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Políticas: `adendas_alta` (INSERT), `adendas_ver` (SELECT)

Disparadores: `adendas_solo_agregar` → `kv.trg_solo_agregar()`

### kv.archivos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí | `kv.ctx_clinica()` | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `acto_id` | uuid |  |  | kv.actos_clinicos |  |
| `nombre` | text | sí |  |  |  |
| `tipo_mime` | text | sí |  |  |  |
| `clave_objeto` | text | sí |  |  |  |
| `subido_en` | timestamp with time zone |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Políticas: `archivos_alta` (INSERT), `archivos_cambio` (UPDATE), `archivos_ver` (SELECT)

### kv.auditoria

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | bigint | sí | `nextval('kv.auditoria_id_seq'::regclass)` |  |  |
| `en` | timestamp with time zone | sí | `now()` |  |  |
| `clinica_id` | uuid |  |  |  |  |
| `usuario_id` | uuid |  | `kv.ctx_usuario()` |  |  |
| `propietario_id` | uuid |  | `kv.ctx_propietario()` |  |  |
| `rol` | text |  | `kv.ctx_rol()` |  |  |
| `modo` | text |  | `kv.ctx_modo()` |  |  |
| `accion` | text | sí |  |  |  |
| `entidad` | text | sí |  |  |  |
| `entidad_id` | text |  |  |  |  |
| `detalle` | jsonb | sí | `'{}'::jsonb` |  |  |
| `ip` | inet |  |  |  |  |

Políticas: `auditoria_alta` (INSERT), `auditoria_ver` (SELECT)

Disparadores: `auditoria_solo_agregar` → `kv.trg_solo_agregar()`

### kv.catalogo

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí | `kv.ctx_clinica()` | kv.clinicas |  |
| `tipo` | text | sí |  |  |  |
| `nombre` | text | sí |  |  |  |
| `descripcion` | text |  |  |  |  |
| `categoria` | text |  |  |  |  |
| `precio_centavos` | bigint | sí |  |  |  |
| `periodo` | text | sí | `'unico'::text` |  |  |
| `stock` | integer |  |  |  |  |
| `detalle` | jsonb | sí | `'{}'::jsonb` |  |  |
| `activo` | boolean | sí | `true` |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((length(nombre) >= 2) AND (length(nombre) <= 120)))`
- `CHECK (((stock IS NULL) OR (stock >= 0)))`
- `CHECK (((tipo = 'producto'::text) = (stock IS NOT NULL)))`
- `CHECK ((periodo = ANY (ARRAY['unico'::text, 'mensual'::text, 'noche'::text])))`
- `CHECK ((precio_centavos > 0))`
- `CHECK ((tipo = ANY (ARRAY['teleconsulta'::text, 'plan'::text, 'analisis'::text, 'producto'::text, 'hospedaje'::text, 'paseo'::text, 'transporte'::text, 'domicilio'::text, 'ambulancia'::text, 'emergencia'::text])))`

Políticas: `catalogo_alta` (INSERT), `catalogo_cambio` (UPDATE), `catalogo_ver` (SELECT)

### kv.citas

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí |  | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `profesional_id` | uuid |  |  | kv.usuarios |  |
| `inicio` | timestamp with time zone | sí |  |  |  |
| `duracion_min` | integer | sí | `30` |  |  |
| `motivo` | text | sí |  |  |  |
| `nota_propietario` | text |  |  |  |  |
| `origen` | text | sí |  |  |  |
| `estado` | text | sí |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((duracion_min >= 5) AND (duracion_min <= 480)))`
- `CHECK ((estado = ANY (ARRAY['solicitada'::text, 'confirmada'::text, 'en_sala'::text, 'atendida'::text, 'cancelada'::text, 'no_asistio'::text])))`
- `CHECK ((origen = ANY (ARRAY['clinica'::text, 'app'::text])))`

Políticas: `citas_alta` (INSERT), `citas_cambio` (UPDATE), `citas_ver` (SELECT)

### kv.clinicas

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `nombre` | text | sí |  |  |  |
| `subdominio` | text | sí |  |  |  |
| `plan` | text | sí |  |  |  |
| `estado` | text | sí | `'piloto'::text` |  |  |
| `fundadora` | boolean | sí | `false` |  |  |
| `inicio_cobro` | date |  |  |  |  |
| `permanencia_hasta` | date |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |
| `departamento` | text |  |  |  |  |
| `ciudad` | text |  |  |  |  |
| `telefono` | text |  |  |  |  |
| `emergencias_24h` | boolean | sí | `false` |  |  |
| `en_directorio` | boolean | sí | `true` |  |  |

Reglas (CHECK):

- `CHECK ((departamento = ANY (ARRAY['La Paz'::text, 'Cochabamba'::text, 'Santa Cruz'::text, 'Oruro'::text, 'Potosí'::text, 'Chuquisaca'::text, 'Tarija'::text, 'Beni'::text, 'Pando'::text])))`
- `CHECK ((estado = ANY (ARRAY['piloto'::text, 'activa'::text, 'solo_lectura'::text, 'suspendida'::text, 'baja'::text])))`
- `CHECK ((plan = ANY (ARRAY['esencial'::text, 'profesional'::text, 'integral'::text])))`
- `CHECK ((subdominio ~ '^[a-z0-9][a-z0-9-]{1,40}$'::text))`

Políticas: `clinicas_alta` (INSERT), `clinicas_cambio` (UPDATE), `clinicas_ver` (SELECT)

### kv.codigos_compartir

RLS: no

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `codigo_hash` (PK) | text | sí |  |  |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `expira_en` | timestamp with time zone | sí |  |  |  |
| `usado_en` | timestamp with time zone |  |  |  |  |
| `usado_por` | uuid |  |  | kv.clinicas |  |

### kv.consejos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid |  | `kv.ctx_clinica()` | kv.clinicas |  |
| `categoria` | text | sí |  |  |  |
| `especie` | text |  |  |  |  |
| `etapa` | text |  |  |  |  |
| `titulo` | text | sí |  |  |  |
| `texto` | text | sí |  |  |  |
| `activo` | boolean | sí | `true` |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((length(texto) >= 10) AND (length(texto) <= 1200)))`
- `CHECK (((length(titulo) >= 3) AND (length(titulo) <= 120)))`
- `CHECK ((categoria = ANY (ARRAY['alimentacion'::text, 'cuidado'::text, 'recreacion'::text, 'salud'::text])))`
- `CHECK ((especie = ANY (ARRAY['canino'::text, 'felino'::text, 'ave'::text, 'conejo'::text, 'otro'::text])))`
- `CHECK ((etapa = ANY (ARRAY['cachorro'::text, 'adulto'::text, 'senior'::text])))`

Políticas: `consejos_alta` (INSERT), `consejos_cambio` (UPDATE), `consejos_ver` (SELECT)

### kv.consejos_enviados

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `consejo_id` | uuid | sí |  | kv.consejos |  |
| `clinica_id` | uuid | sí |  | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `propietario_id` | uuid | sí |  | kv.propietarios |  |
| `nota` | text |  |  |  |  |
| `enviado_por` | uuid |  |  | kv.usuarios |  |
| `enviado_en` | timestamp with time zone | sí | `now()` |  |  |
| `leido_en` | timestamp with time zone |  |  |  |  |
| `util` | boolean |  |  |  |  |

Políticas: `enviados_ver` (SELECT)

### kv.consentimientos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `clinica_id` | uuid | sí |  | kv.clinicas |  |
| `alcance` | text | sí |  |  |  |
| `otorgado_en` | timestamp with time zone | sí | `now()` |  |  |
| `vigente_hasta` | timestamp with time zone |  |  |  |  |
| `revocado_en` | timestamp with time zone |  |  |  |  |

Reglas (CHECK):

- `CHECK ((alcance = ANY (ARRAY['atencion'::text, 'historial'::text])))`

Políticas: `consent_alta` (INSERT), `consent_revocar` (UPDATE), `consent_ver` (SELECT)

### kv.mascotas

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí |  |  |  |
| `propietario_id` | uuid | sí |  | kv.propietarios |  |
| `nombre` | text | sí |  |  |  |
| `especie` | text | sí |  |  |  |
| `raza` | text |  |  |  |  |
| `sexo` | text |  |  |  |  |
| `esterilizado` | boolean |  |  |  |  |
| `nacimiento_estimado` | date |  |  |  |  |
| `microchip` | text |  |  |  |  |
| `alergias` | text |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK ((especie = ANY (ARRAY['canino'::text, 'felino'::text, 'ave'::text, 'conejo'::text, 'otro'::text])))`
- `CHECK ((sexo = ANY (ARRAY['macho'::text, 'hembra'::text])))`

Políticas: `mascotas_alta` (INSERT), `mascotas_cambio` (UPDATE), `mascotas_ver` (SELECT)

### kv.orden_items

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `orden_id` | uuid | sí |  | kv.ordenes |  |
| `catalogo_id` | uuid | sí |  | kv.catalogo |  |
| `nombre` | text | sí |  |  |  |
| `cantidad` | integer | sí |  |  |  |
| `precio_centavos` | bigint | sí |  |  |  |

Reglas (CHECK):

- `CHECK (((cantidad >= 1) AND (cantidad <= 60)))`
- `CHECK ((precio_centavos > 0))`

Políticas: `orden_items_ver` (SELECT)

Disparadores: `orden_items_solo_agregar` → `kv.trg_solo_agregar()`

### kv.ordenes

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí |  | kv.clinicas |  |
| `propietario_id` | uuid | sí |  | kv.propietarios |  |
| `mascota_id` | uuid |  |  | kv.mascotas |  |
| `tipo` | text | sí |  |  |  |
| `estado` | text | sí | `'pendiente_pago'::text` |  |  |
| `inicio` | timestamp with time zone |  |  |  |  |
| `fin` | timestamp with time zone |  |  |  |  |
| `entrega` | text |  |  |  |  |
| `direccion` | text |  |  |  |  |
| `nota` | text |  |  |  |  |
| `total_centavos` | bigint | sí |  |  |  |
| `datos` | jsonb | sí | `'{}'::jsonb` |  |  |
| `resultados` | jsonb |  |  |  |  |
| `validado_por` | uuid |  |  | kv.usuarios |  |
| `validado_en` | timestamp with time zone |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |
| `actualizado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((tipo = 'producto'::text) OR (mascota_id IS NOT NULL)))`
- `CHECK ((entrega = ANY (ARRAY['delivery'::text, 'retiro'::text])))`
- `CHECK ((tipo = ANY (ARRAY['teleconsulta'::text, 'plan'::text, 'analisis'::text, 'producto'::text, 'hospedaje'::text, 'paseo'::text, 'transporte'::text, 'domicilio'::text, 'ambulancia'::text, 'emergencia'::text])))`
- `CHECK ((total_centavos > 0))`

Políticas: `ordenes_cambio` (UPDATE), `ordenes_ver` (SELECT)

Disparadores: `orden_reglas` → `kv.trg_orden()`

### kv.otp

RLS: no

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `telefono` (PK) | text | sí |  |  |  |
| `codigo_hash` | text | sí |  |  |  |
| `expira_en` | timestamp with time zone | sí |  |  |  |
| `intentos` | integer | sí | `0` |  |  |

### kv.pacientes_clinica

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `clinica_id` (PK) | uuid | sí |  | kv.clinicas |  |
| `mascota_id` (PK) | uuid | sí |  | kv.mascotas |  |
| `historia_numero` | text | sí |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |
| `estado` | text | sí | `'activo'::text` |  |  |
| `trasladado_en` | timestamp with time zone |  |  |  |  |
| `trasladado_a` | uuid |  |  | kv.clinicas |  |

Reglas (CHECK):

- `CHECK ((estado = ANY (ARRAY['activo'::text, 'trasladado'::text])))`

Políticas: `pacientes_alta` (INSERT), `pacientes_ver` (SELECT)

### kv.pagos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí | `kv.ctx_clinica()` | kv.clinicas |  |
| `mascota_id` | uuid |  |  | kv.mascotas |  |
| `concepto` | text | sí |  |  |  |
| `monto_centavos` | bigint | sí |  |  |  |
| `medio` | text | sí |  |  |  |
| `beneficiario` | text | sí | `'clinica'::text` |  |  |
| `estado` | text | sí | `'pendiente'::text` |  |  |
| `referencia_proveedor` | text |  |  |  |  |
| `confirmado_en` | timestamp with time zone |  |  |  |  |
| `factura_numero` | text |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |
| `vence_en` | timestamp with time zone | sí | `(now() + '00:15:00'::interval)` |  |  |
| `origen` | text | sí | `'caja'::text` |  |  |
| `orden_id` | uuid |  |  | kv.ordenes |  |

Reglas (CHECK):

- `CHECK ((beneficiario = ANY (ARRAY['clinica'::text, 'ocoro'::text, 'vendedor'::text, 'aseguradora'::text])))`
- `CHECK ((estado = ANY (ARRAY['pendiente'::text, 'confirmado'::text, 'rechazado'::text, 'vencido'::text, 'reembolsado'::text, 'conciliado'::text])))`
- `CHECK ((medio = ANY (ARRAY['qr'::text, 'efectivo'::text, 'tarjeta'::text, 'billetera'::text, 'transferencia'::text])))`
- `CHECK ((monto_centavos > 0))`
- `CHECK ((origen = ANY (ARRAY['caja'::text, 'app'::text])))`

Políticas: `pagos_alta` (INSERT), `pagos_cambio` (UPDATE), `pagos_ver` (SELECT), `pagos_ver_propietario` (SELECT)

Disparadores: `pago_estado` → `kv.trg_pago_estado()`, `pagos_sin_borrado` → `kv.trg_solo_agregar()`

### kv.polizas

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `propietario_id` | uuid | sí | `kv.ctx_propietario()` | kv.propietarios |  |
| `aseguradora` | text | sí |  |  |  |
| `numero` | text | sí |  |  |  |
| `tipo` | text | sí |  |  |  |
| `coberturas` | text[] | sí | `'{}'::text[]` |  |  |
| `tope_centavos` | bigint | sí |  |  |  |
| `deducible_centavos` | bigint | sí | `0` |  |  |
| `vigente_desde` | date | sí |  |  |  |
| `vigente_hasta` | date | sí |  |  |  |
| `departamentos` | text[] | sí | `'{}'::text[]` |  |  |
| `telefono_asistencia` | text |  |  |  |  |
| `activa` | boolean | sí | `true` |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((length(aseguradora) >= 2) AND (length(aseguradora) <= 120)))`
- `CHECK (((length(numero) >= 2) AND (length(numero) <= 60)))`
- `CHECK ((deducible_centavos >= 0))`
- `CHECK ((departamentos <@ ARRAY['La Paz'::text, 'Cochabamba'::text, 'Santa Cruz'::text, 'Oruro'::text, 'Potosí'::text, 'Chuquisaca'::text, 'Tarija'::text, 'Beni'::text, 'Pando'::text]))`
- `CHECK ((tipo = ANY (ARRAY['viaje'::text, 'salud'::text, 'accidentes'::text])))`
- `CHECK ((tope_centavos > 0))`
- `CHECK ((vigente_hasta >= vigente_desde))`

Políticas: `polizas_alta` (INSERT), `polizas_cambio` (UPDATE), `polizas_ver` (SELECT)

### kv.propietarios

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí |  |  |  |
| `nombre` | text | sí |  |  |  |
| `telefono` | text | sí |  |  |  |
| `email` | text |  |  |  |  |
| `acepta_promociones` | boolean | sí | `false` |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK ((telefono ~ '^\+[0-9]{8,15}$'::text))`

Políticas: `propietarios_alta` (INSERT), `propietarios_cambio` (UPDATE), `propietarios_ver` (SELECT)

### kv.reclamos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `poliza_id` | uuid | sí |  | kv.polizas |  |
| `clinica_id` | uuid | sí |  | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `orden_id` | uuid |  |  | kv.ordenes |  |
| `descripcion` | text | sí |  |  |  |
| `monto_centavos` | bigint | sí |  |  |  |
| `estado` | text | sí | `'presentado'::text` |  |  |
| `autorizacion` | text |  |  |  |  |
| `nota` | text |  |  |  |  |
| `creado_por` | uuid |  |  | kv.usuarios |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |
| `actualizado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((length(descripcion) >= 3) AND (length(descripcion) <= 500)))`
- `CHECK ((estado = ANY (ARRAY['presentado'::text, 'autorizado'::text, 'rechazado'::text, 'pagado'::text])))`
- `CHECK ((monto_centavos > 0))`

Políticas: `reclamos_ver` (SELECT)

### kv.recordatorios

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí | `kv.ctx_clinica()` | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `vacunacion_id` | uuid |  |  | kv.vacunaciones |  |
| `tipo` | text | sí |  |  |  |
| `mensaje` | text | sí |  |  |  |
| `programado_para` | timestamp with time zone | sí |  |  |  |
| `estado` | text | sí | `'programado'::text` |  |  |
| `intentos` | integer | sí | `0` |  |  |
| `enviado_en` | timestamp with time zone |  |  |  |  |
| `convertido_cita_id` | uuid |  |  | kv.citas |  |

Reglas (CHECK):

- `CHECK ((estado = ANY (ARRAY['programado'::text, 'en_envio'::text, 'enviado'::text, 'fallido'::text, 'cancelado'::text])))`
- `CHECK ((tipo = ANY (ARRAY['vacuna'::text, 'control'::text, 'medicacion'::text, 'cita'::text])))`

Políticas: `record_alta` (INSERT), `record_cambio` (UPDATE), `record_ver` (SELECT)

### kv.sesiones

RLS: no

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `token_hash` (PK) | text | sí |  |  |  |
| `usuario_id` | uuid |  |  | kv.usuarios |  |
| `propietario_id` | uuid |  |  |  |  |
| `expira_en` | timestamp with time zone | sí |  |  |  |
| `revocada_en` | timestamp with time zone |  |  |  |  |
| `creada_en` | timestamp with time zone | sí | `now()` |  |  |
| `ip` | inet |  |  |  |  |

Reglas (CHECK):

- `CHECK (((usuario_id IS NULL) <> (propietario_id IS NULL)))`

### kv.traspasos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `propietario_id` | uuid | sí |  | kv.propietarios |  |
| `origen_id` | uuid |  |  | kv.clinicas |  |
| `destino_id` | uuid | sí |  | kv.clinicas |  |
| `modo` | text | sí |  |  |  |
| `motivo` | text |  |  |  |  |
| `estado` | text | sí | `'solicitado'::text` |  |  |
| `nota_clinica` | text |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |
| `resuelto_en` | timestamp with time zone |  |  |  |  |
| `resuelto_por` | uuid |  |  | kv.usuarios |  |

Reglas (CHECK):

- `CHECK (((modo = 'agregar'::text) OR (origen_id IS NOT NULL)))`
- `CHECK ((estado = ANY (ARRAY['solicitado'::text, 'aceptado'::text, 'rechazado'::text, 'cancelado'::text])))`
- `CHECK ((modo = ANY (ARRAY['trasladar'::text, 'agregar'::text])))`
- `CHECK ((origen_id IS DISTINCT FROM destino_id))`

### kv.tratamiento_dosis

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `tratamiento_id` | uuid | sí |  | kv.tratamientos |  |
| `medicamento` | text | sí |  |  |  |
| `dosis` | text | sí |  |  |  |
| `via` | text |  |  |  |  |
| `lugar` | text | sí |  |  |  |
| `programada_para` | timestamp with time zone | sí |  |  |  |
| `estado` | text | sí | `'programada'::text` |  |  |
| `registrado_en` | timestamp with time zone |  |  |  |  |
| `registrado_por` | text |  |  |  |  |
| `nota` | text |  |  |  |  |
| `recordatorio_id` | uuid |  |  | kv.recordatorios |  |

Reglas (CHECK):

- `CHECK ((estado = ANY (ARRAY['programada'::text, 'aplicada'::text, 'omitida'::text, 'cancelada'::text])))`
- `CHECK ((lugar = ANY (ARRAY['clinica'::text, 'domicilio'::text, 'casa'::text])))`

Políticas: `dosis_ver` (SELECT)

### kv.tratamientos

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí |  | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `veterinario_id` | uuid | sí |  | kv.usuarios |  |
| `diagnostico` | text | sí |  |  |  |
| `indicaciones` | text |  |  |  |  |
| `estado` | text | sí | `'activo'::text` |  |  |
| `inicio` | timestamp with time zone | sí |  |  |  |
| `fin` | timestamp with time zone | sí |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |
| `cerrado_en` | timestamp with time zone |  |  |  |  |

Reglas (CHECK):

- `CHECK (((length(diagnostico) >= 2) AND (length(diagnostico) <= 300)))`
- `CHECK ((estado = ANY (ARRAY['activo'::text, 'finalizado'::text, 'suspendido'::text])))`

Políticas: `tratamientos_ver` (SELECT)

### kv.usuarios

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid |  |  | kv.clinicas |  |
| `email` | text | sí |  |  |  |
| `nombre` | text | sí |  |  |  |
| `rol` | text | sí |  |  |  |
| `matricula` | text |  |  |  |  |
| `clave_hash` | text | sí |  |  |  |
| `activo` | boolean | sí | `true` |  |  |
| `debe_cambiar_clave` | boolean | sí | `true` |  |  |
| `intentos_fallidos` | integer | sí | `0` |  |  |
| `bloqueado_hasta` | timestamp with time zone |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((rol <> 'veterinario'::text) OR (matricula IS NOT NULL)))`
- `CHECK (((rol ~~ 'ocoro_%'::text) = (clinica_id IS NULL)))`
- `CHECK ((email = lower(email)))`
- `CHECK ((rol = ANY (ARRAY['admin_clinica'::text, 'veterinario'::text, 'recepcion'::text, 'finanzas'::text, 'ocoro_admin'::text, 'ocoro_soporte'::text])))`

Políticas: `usuarios_alta` (INSERT), `usuarios_cambio` (UPDATE), `usuarios_ver` (SELECT)

### kv.vacunaciones

RLS: activa

| Columna | Tipo | Requerida | Por defecto | Referencia | Descripción |
| --- | --- | --- | --- | --- | --- |
| `id` (PK) | uuid | sí | `gen_random_uuid()` |  |  |
| `clinica_id` | uuid | sí | `kv.ctx_clinica()` | kv.clinicas |  |
| `mascota_id` | uuid | sí |  | kv.mascotas |  |
| `acto_id` | uuid |  |  | kv.actos_clinicos |  |
| `vacuna` | text | sí |  |  |  |
| `lote` | text | sí |  |  |  |
| `aplicada_en` | date | sí |  |  |  |
| `proxima_en` | date |  |  |  |  |
| `creado_en` | timestamp with time zone | sí | `now()` |  |  |

Reglas (CHECK):

- `CHECK (((proxima_en IS NULL) OR (proxima_en > aplicada_en)))`

Políticas: `vacunas_alta` (INSERT), `vacunas_ver` (SELECT)

## Funciones (kv.*)

«Confianza» = SECURITY DEFINER: se ejecuta con los permisos del dueño y valida por sí misma el contexto (usuario, rol y clínica).

| Función | Argumentos | Devuelve | Confianza | Descripción |
| --- | --- | --- | --- | --- |
| `acceso_soporte_vigente` | p_usuario uuid, p_clinica uuid | boolean | sí |  |
| `app_cancelar_orden` | p_orden uuid | void | sí |  |
| `app_cancelar_traspaso` | p_id uuid | void | sí |  |
| `app_consejo_leido` | p_id uuid, p_util boolean | void | sí |  |
| `app_crear_orden` | p_clinica uuid, p_tipo text, p_mascota uuid, p_items jsonb, p_inicio timestamp with time zone, p_fin timestamp with time zone, p_entrega text, p_direccion text, p_nota text, p_medio text | TABLE(orden_id uuid, pago_id uuid, total bigint, vence_en timestamp with time zone) | sí |  |
| `app_solicitar_traspaso` | p_mascota uuid, p_destino uuid, p_origen uuid, p_modo text, p_motivo text | uuid | sí |  |
| `app_solicitar_urgencia` | p_clinica uuid, p_tipo text, p_mascota uuid, p_sintomas text, p_direccion text | TABLE(orden_id uuid, nuevo_paciente boolean) | sí |  |
| `auth_cambiar_clave` | p_usuario uuid, p_hash text | void | sí |  |
| `auth_crear_sesion` | p_hash text, p_usuario uuid, p_propietario uuid, p_horas integer, p_ip inet | void | sí |  |
| `auth_hash_de` | p_usuario uuid | text | sí |  |
| `auth_registrar_intento` | p_usuario uuid, p_ok boolean | void | sí |  |
| `auth_revocar_sesion` | p_hash text | void | sí |  |
| `auth_usuario_por_email` | p_email text | TABLE(id uuid, clave_hash text, activo boolean, bloqueado_hasta timestamp with time zone, clinica_id uuid, rol text, nombre text, debe_cambiar_clave boolean, clinica_estado text) | sí |  |
| `auth_validar_sesion` | p_hash text | TABLE(usuario_id uuid, propietario_id uuid, rol text, clinica_id uuid, nombre text, debe_cambiar_clave boolean, clinica_estado text) | sí |  |
| `clinica_actualizar_perfil` | p_departamento text, p_ciudad text, p_telefono text, p_24h boolean, p_directorio boolean | void | sí |  |
| `clinica_atiende` | p_mascota uuid | boolean | sí |  |
| `clinica_ve_historial` | p_mascota uuid | boolean | sí |  |
| `compartir_canjear` | p_hash text, p_horas integer | uuid | sí |  |
| `compartir_crear` | p_mascota uuid, p_hash text | timestamp with time zone | sí |  |
| `consejos_enviar` | p_consejo uuid, p_mascotas uuid[], p_especie text, p_nota text | TABLE(telefono text, propietario text, mascota text, sms boolean) | sí |  |
| `ctx_clinica` |  | uuid |  |  |
| `ctx_modo` |  | text |  |  |
| `ctx_propietario` |  | uuid |  |  |
| `ctx_rol` |  | text |  |  |
| `ctx_usuario` |  | uuid |  |  |
| `directorio_clinicas` |  | TABLE(id uuid, nombre text, departamento text, ciudad text, telefono text, emergencias_24h boolean, servicios text[]) | sí |  |
| `dosis_registrar` | p_dosis uuid, p_estado text, p_nota text | void | sí |  |
| `es_mi_mascota` | p_mascota uuid | boolean | sí |  |
| `es_staff_clinica` |  | boolean |  |  |
| `ids_clinicas_de_mis_mascotas` |  | SETOF uuid | sí |  |
| `ids_mascotas_clinica` |  | SETOF uuid | sí |  |
| `ids_mascotas_historial` |  | SETOF uuid | sí |  |
| `ids_mis_mascotas` |  | SETOF uuid | sí |  |
| `ids_propietarios_clinica` |  | SETOF uuid | sí |  |
| `metricas_clinicas` |  | TABLE(clinica_id uuid, pacientes bigint, propietarios_app bigint, usuarios bigint, actos_30d bigint, ultimo_uso timestamp with time zone) | sí |  |
| `orden_pagada` | p_orden uuid | void | sí |  |
| `orden_transicion` | p_tipo text, p_de text, p_a text | boolean |  |  |
| `otp_guardar` | p_tel text, p_hash text, p_minutos integer | void | sí |  |
| `otp_verificar` | p_tel text, p_hash text | uuid | sí |  |
| `pagos_vencer` |  | integer | sí |  |
| `panel_clinica` |  | jsonb | sí |  |
| `poliza_cobertura` | p_poliza uuid | jsonb | sí |  |
| `propietario_existe` | p_tel text | boolean | sí |  |
| `propietario_id_por_telefono` | p_tel text | uuid | sí |  |
| `puede_escribir` |  | boolean |  |  |
| `reclamo_crear` | p_poliza uuid, p_descripcion text, p_monto bigint, p_orden uuid | uuid | sí |  |
| `reclamo_estado` | p_id uuid, p_estado text, p_autorizacion text, p_nota text | void | sí |  |
| `recordatorio_resultado` | p_id uuid, p_ok boolean | void | sí |  |
| `recordatorios_tomar` | p_limite integer | TABLE(id uuid, clinica text, mascota text, telefono text, mensaje text) | sí |  |
| `traspaso_resolver` | p_id uuid, p_aceptar boolean, p_nota text | TABLE(mascota_id uuid, mascota text, telefono text, clinica text) | sí |  |
| `traspasos_clinica` |  | TABLE(id uuid, mascota_id uuid, mascota text, especie text, raza text, propietario text, telefono text, origen text, destino text, entrante boolean, modo text, estado text, motivo text, nota_clinica text, creado_en timestamp with time zone, resuelto_en timestamp with time zone, actos bigint, vacunas bigint) | sí |  |
| `traspasos_mios` |  | TABLE(id uuid, mascota_id uuid, mascota text, origen text, destino text, destino_departamento text, modo text, estado text, motivo text, nota_clinica text, creado_en timestamp with time zone, resuelto_en timestamp with time zone) | sí |  |
| `tratamiento_cerrar` | p_id uuid, p_estado text | void | sí |  |
| `tratamiento_crear` | p_mascota uuid, p_diagnostico text, p_indicaciones text, p_meds jsonb | uuid | sí |  |
| `trg_acto_inmutable` |  | trigger |  |  |
| `trg_orden` |  | trigger | sí |  |
| `trg_pago_estado` |  | trigger |  |  |
| `trg_solo_agregar` |  | trigger |  |  |
| `ve_clinico` |  | boolean |  |  |
| `vincular_paciente` | p_clinica uuid, p_mascota uuid | boolean | sí |  |
| `webhook_confirmar_pago` | p_pago uuid, p_ref text, p_monto bigint | TABLE(resultado text, clinica_id uuid) | sí |  |
