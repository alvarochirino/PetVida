-- Kuravet · esquema base
-- Propietarios y mascotas son globales (pertenecen al propietario).
-- Todo lo clínico y comercial pertenece a una clínica (clinica_id) y queda aislado por RLS (002).

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS kv;

-- ---------------------------------------------------------------- contexto de sesión
-- La API fija estos valores con set_config(..., true) al inicio de cada transacción.
CREATE OR REPLACE FUNCTION kv.ctx_clinica() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('kv.clinica_id', true), '')::uuid $$;
CREATE OR REPLACE FUNCTION kv.ctx_usuario() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('kv.usuario_id', true), '')::uuid $$;
CREATE OR REPLACE FUNCTION kv.ctx_propietario() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('kv.propietario_id', true), '')::uuid $$;
CREATE OR REPLACE FUNCTION kv.ctx_rol() RETURNS text LANGUAGE sql STABLE AS
$$ SELECT coalesce(nullif(current_setting('kv.rol', true), ''), 'ninguno') $$;
CREATE OR REPLACE FUNCTION kv.ctx_modo() RETURNS text LANGUAGE sql STABLE AS
$$ SELECT coalesce(nullif(current_setting('kv.modo', true), ''), 'normal') $$;

-- ---------------------------------------------------------------- clínicas y usuarios
CREATE TABLE kv.clinicas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre        text NOT NULL,
  subdominio    text NOT NULL UNIQUE CHECK (subdominio ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  plan          text NOT NULL CHECK (plan IN ('esencial', 'profesional', 'integral')),
  estado        text NOT NULL DEFAULT 'piloto' CHECK (estado IN ('piloto', 'activa', 'solo_lectura', 'suspendida', 'baja')),
  fundadora     boolean NOT NULL DEFAULT false,
  inicio_cobro  date,
  permanencia_hasta date,
  creado_en     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kv.usuarios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id      uuid REFERENCES kv.clinicas(id),
  email           text NOT NULL UNIQUE CHECK (email = lower(email)),
  nombre          text NOT NULL,
  rol             text NOT NULL CHECK (rol IN ('admin_clinica', 'veterinario', 'recepcion', 'finanzas', 'ocoro_admin', 'ocoro_soporte')),
  matricula       text,                       -- matrícula del Colegio para veterinarios
  clave_hash      text NOT NULL,
  activo          boolean NOT NULL DEFAULT true,
  debe_cambiar_clave boolean NOT NULL DEFAULT true,
  intentos_fallidos int NOT NULL DEFAULT 0,
  bloqueado_hasta timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  CHECK ((rol LIKE 'ocoro_%') = (clinica_id IS NULL)),
  CHECK (rol <> 'veterinario' OR matricula IS NOT NULL)
);

CREATE TABLE kv.sesiones (
  token_hash   text PRIMARY KEY,
  usuario_id   uuid REFERENCES kv.usuarios(id),
  propietario_id uuid,
  expira_en    timestamptz NOT NULL,
  revocada_en  timestamptz,
  creada_en    timestamptz NOT NULL DEFAULT now(),
  ip           inet,
  CHECK ((usuario_id IS NULL) <> (propietario_id IS NULL))
);

-- ---------------------------------------------------------------- propietarios y mascotas (globales)
CREATE TABLE kv.propietarios (
  id          uuid PRIMARY KEY,
  nombre      text NOT NULL,
  telefono    text NOT NULL UNIQUE CHECK (telefono ~ '^\+[0-9]{8,15}$'),
  email       text,
  acepta_promociones boolean NOT NULL DEFAULT false,
  creado_en   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kv.mascotas (
  id             uuid PRIMARY KEY,
  propietario_id uuid NOT NULL REFERENCES kv.propietarios(id),
  nombre         text NOT NULL,
  especie        text NOT NULL CHECK (especie IN ('canino', 'felino', 'ave', 'conejo', 'otro')),
  raza           text,
  sexo           text CHECK (sexo IN ('macho', 'hembra')),
  esterilizado   boolean,
  nacimiento_estimado date,
  microchip      text UNIQUE,
  alergias       text,
  creado_en      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kv.otp (
  telefono    text PRIMARY KEY,
  codigo_hash text NOT NULL,
  expira_en   timestamptz NOT NULL,
  intentos    int NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------- datos por clínica
CREATE TABLE kv.pacientes_clinica (
  clinica_id   uuid NOT NULL REFERENCES kv.clinicas(id),
  mascota_id   uuid NOT NULL REFERENCES kv.mascotas(id),
  historia_numero text NOT NULL,
  creado_en    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (clinica_id, mascota_id),
  UNIQUE (clinica_id, historia_numero)
);

-- Autorización del propietario para que una clínica vea datos de su mascota
-- (alcance 'atencion' = es su clínica; 'historial' = ver también actos de otras clínicas).
CREATE TABLE kv.consentimientos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mascota_id   uuid NOT NULL REFERENCES kv.mascotas(id),
  clinica_id   uuid NOT NULL REFERENCES kv.clinicas(id),
  alcance      text NOT NULL CHECK (alcance IN ('atencion', 'historial')),
  otorgado_en  timestamptz NOT NULL DEFAULT now(),
  vigente_hasta timestamptz,
  revocado_en  timestamptz
);
CREATE INDEX ON kv.consentimientos (clinica_id, mascota_id);

-- Códigos temporales que el propietario muestra (QR) para compartir el historial con otra clínica.
CREATE TABLE kv.codigos_compartir (
  codigo_hash  text PRIMARY KEY,
  mascota_id   uuid NOT NULL REFERENCES kv.mascotas(id),
  expira_en    timestamptz NOT NULL,
  usado_en     timestamptz,
  usado_por    uuid REFERENCES kv.clinicas(id)
);

CREATE TABLE kv.actos_clinicos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id    uuid NOT NULL REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),
  mascota_id    uuid NOT NULL REFERENCES kv.mascotas(id),
  autor_id      uuid NOT NULL REFERENCES kv.usuarios(id) DEFAULT kv.ctx_usuario(),
  tipo          text NOT NULL CHECK (tipo IN ('consulta', 'vacunacion', 'cirugia', 'laboratorio', 'control', 'hospitalizacion')),
  motivo        text NOT NULL,
  contenido     jsonb NOT NULL DEFAULT '{}',
  indicaciones_propietario text,
  visible_propietario boolean NOT NULL DEFAULT true,
  firmado_en    timestamptz,
  firmado_por   uuid REFERENCES kv.usuarios(id),
  creado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON kv.actos_clinicos (mascota_id, creado_en DESC);

CREATE TABLE kv.adendas (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  acto_id    uuid NOT NULL REFERENCES kv.actos_clinicos(id),
  clinica_id uuid NOT NULL REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),
  autor_id   uuid NOT NULL REFERENCES kv.usuarios(id) DEFAULT kv.ctx_usuario(),
  texto      text NOT NULL,
  creado_en  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kv.vacunaciones (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id  uuid NOT NULL REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),
  mascota_id  uuid NOT NULL REFERENCES kv.mascotas(id),
  acto_id     uuid REFERENCES kv.actos_clinicos(id),
  vacuna      text NOT NULL,
  lote        text NOT NULL,
  aplicada_en date NOT NULL,
  proxima_en  date,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  CHECK (proxima_en IS NULL OR proxima_en > aplicada_en)
);

CREATE TABLE kv.citas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id    uuid NOT NULL REFERENCES kv.clinicas(id),
  mascota_id    uuid NOT NULL REFERENCES kv.mascotas(id),
  profesional_id uuid REFERENCES kv.usuarios(id),
  inicio        timestamptz NOT NULL,
  duracion_min  int NOT NULL DEFAULT 30 CHECK (duracion_min BETWEEN 5 AND 480),
  motivo        text NOT NULL,
  nota_propietario text,
  origen        text NOT NULL CHECK (origen IN ('clinica', 'app')),
  estado        text NOT NULL CHECK (estado IN ('solicitada', 'confirmada', 'en_sala', 'atendida', 'cancelada', 'no_asistio')),
  creado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON kv.citas (clinica_id, inicio);

CREATE TABLE kv.recordatorios (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id     uuid NOT NULL REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),
  mascota_id     uuid NOT NULL REFERENCES kv.mascotas(id),
  vacunacion_id  uuid REFERENCES kv.vacunaciones(id),
  tipo           text NOT NULL CHECK (tipo IN ('vacuna', 'control', 'medicacion', 'cita')),
  mensaje        text NOT NULL,
  programado_para timestamptz NOT NULL,
  estado         text NOT NULL DEFAULT 'programado' CHECK (estado IN ('programado', 'en_envio', 'enviado', 'fallido', 'cancelado')),
  intentos       int NOT NULL DEFAULT 0,
  enviado_en     timestamptz,
  convertido_cita_id uuid REFERENCES kv.citas(id)
);
CREATE INDEX ON kv.recordatorios (estado, programado_para);

CREATE TABLE kv.pagos (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id      uuid NOT NULL REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),
  mascota_id      uuid REFERENCES kv.mascotas(id),
  concepto        text NOT NULL,
  monto_centavos  bigint NOT NULL CHECK (monto_centavos > 0),
  medio           text NOT NULL CHECK (medio IN ('qr', 'efectivo', 'tarjeta')),
  -- Beneficiario del dinero: separa la facturación de OCORO del dinero de terceros.
  beneficiario    text NOT NULL DEFAULT 'clinica' CHECK (beneficiario IN ('clinica', 'ocoro', 'vendedor', 'aseguradora')),
  estado          text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'confirmado', 'rechazado', 'vencido', 'reembolsado', 'conciliado')),
  referencia_proveedor text UNIQUE,
  confirmado_en   timestamptz,
  factura_numero  text,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  vence_en        timestamptz NOT NULL DEFAULT now() + interval '15 minutes'
);

CREATE TABLE kv.archivos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id  uuid NOT NULL REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),
  mascota_id  uuid NOT NULL REFERENCES kv.mascotas(id),
  acto_id     uuid REFERENCES kv.actos_clinicos(id),
  nombre      text NOT NULL,
  tipo_mime   text NOT NULL,
  clave_objeto text NOT NULL UNIQUE,
  subido_en   timestamptz,
  creado_en   timestamptz NOT NULL DEFAULT now()
);

-- Acceso temporal de soporte de OCORO a los datos de una clínica (break-glass).
CREATE TABLE kv.accesos_soporte (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id    uuid NOT NULL REFERENCES kv.clinicas(id),
  solicitante_id uuid NOT NULL REFERENCES kv.usuarios(id) DEFAULT kv.ctx_usuario(),
  ticket        text NOT NULL,
  motivo        text NOT NULL,
  aprobado_por  uuid REFERENCES kv.usuarios(id),
  aprobado_en   timestamptz,
  expira_en     timestamptz,
  creado_en     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE kv.auditoria (
  id          bigserial PRIMARY KEY,
  en          timestamptz NOT NULL DEFAULT now(),
  clinica_id  uuid,
  usuario_id  uuid DEFAULT kv.ctx_usuario(),
  propietario_id uuid DEFAULT kv.ctx_propietario(),
  rol         text DEFAULT kv.ctx_rol(),
  modo        text DEFAULT kv.ctx_modo(),
  accion      text NOT NULL,
  entidad     text NOT NULL,
  entidad_id  text,
  detalle     jsonb NOT NULL DEFAULT '{}',
  ip          inet
);
CREATE INDEX ON kv.auditoria (clinica_id, en DESC);

-- índices para las políticas de acceso y las fichas
CREATE INDEX ON kv.mascotas (propietario_id);
CREATE INDEX ON kv.pacientes_clinica (mascota_id);
CREATE INDEX ON kv.consentimientos (mascota_id);
CREATE INDEX ON kv.actos_clinicos (clinica_id, creado_en DESC);
CREATE INDEX ON kv.vacunaciones (mascota_id);
CREATE INDEX ON kv.vacunaciones (clinica_id);
CREATE INDEX ON kv.citas (mascota_id);
CREATE INDEX ON kv.recordatorios (mascota_id);
CREATE INDEX ON kv.archivos (mascota_id);
CREATE INDEX ON kv.pagos (clinica_id, creado_en DESC);
CREATE INDEX ON kv.adendas (acto_id);

-- ---------------------------------------------------------------- reglas que la base garantiza
-- 1. Un acto clínico firmado no se modifica ni se borra: se corrige con una adenda.
CREATE OR REPLACE FUNCTION kv.trg_acto_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'KV001: los actos clínicos no se eliminan' USING ERRCODE = 'P0001';
  END IF;
  IF OLD.firmado_en IS NOT NULL THEN
    RAISE EXCEPTION 'KV002: acto firmado; registre una adenda' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.clinica_id <> OLD.clinica_id OR NEW.mascota_id <> OLD.mascota_id THEN
    RAISE EXCEPTION 'KV003: no se puede cambiar la clínica ni la mascota de un acto' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER acto_inmutable BEFORE UPDATE OR DELETE ON kv.actos_clinicos
  FOR EACH ROW EXECUTE FUNCTION kv.trg_acto_inmutable();

-- 2. La auditoría sólo admite agregar.
CREATE OR REPLACE FUNCTION kv.trg_solo_agregar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'KV004: % es de sólo agregar', TG_TABLE_NAME USING ERRCODE = 'P0001';
END $$;
CREATE TRIGGER auditoria_solo_agregar BEFORE UPDATE OR DELETE ON kv.auditoria
  FOR EACH ROW EXECUTE FUNCTION kv.trg_solo_agregar();
CREATE TRIGGER adendas_solo_agregar BEFORE UPDATE OR DELETE ON kv.adendas
  FOR EACH ROW EXECUTE FUNCTION kv.trg_solo_agregar();

-- 3. Estados de pago: transiciones válidas y confirmación sólo por aviso verificado del proveedor.
CREATE OR REPLACE FUNCTION kv.trg_pago_estado() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  permitido boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'pendiente' AND NOT (NEW.medio <> 'qr' AND NEW.estado = 'confirmado') THEN
      RAISE EXCEPTION 'KV005: un pago QR nace pendiente' USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.estado = OLD.estado THEN RETURN NEW; END IF;
  permitido := (OLD.estado, NEW.estado) IN (
    ('pendiente', 'confirmado'), ('pendiente', 'rechazado'), ('pendiente', 'vencido'),
    ('confirmado', 'conciliado'), ('confirmado', 'reembolsado'), ('conciliado', 'reembolsado'));
  IF NOT permitido THEN
    RAISE EXCEPTION 'KV006: transición de pago no permitida: % -> %', OLD.estado, NEW.estado USING ERRCODE = 'P0001';
  END IF;
  IF NEW.estado = 'confirmado' AND NEW.medio = 'qr' AND current_setting('kv.via', true) IS DISTINCT FROM 'webhook' THEN
    RAISE EXCEPTION 'KV007: un pago QR sólo se confirma con el aviso del proveedor' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.monto_centavos <> OLD.monto_centavos OR NEW.clinica_id <> OLD.clinica_id THEN
    RAISE EXCEPTION 'KV008: no se puede cambiar el monto ni la clínica de un pago' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pago_estado BEFORE INSERT OR UPDATE ON kv.pagos
  FOR EACH ROW EXECUTE FUNCTION kv.trg_pago_estado();
CREATE TRIGGER pagos_sin_borrado BEFORE DELETE ON kv.pagos
  FOR EACH ROW EXECUTE FUNCTION kv.trg_solo_agregar();
