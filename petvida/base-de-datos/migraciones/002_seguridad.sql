-- Kuravet · aislamiento por clínica (Row-Level Security), permisos y funciones de confianza.
-- La API se conecta con el rol kuravet_app, que NO es dueño de las tablas: toda consulta
-- queda filtrada por las políticas aunque el código de la API tenga un error.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kuravet_app') THEN
    CREATE ROLE kuravet_app NOLOGIN;  -- el instalador le asigna LOGIN y contraseña
  END IF;
END $$;

GRANT USAGE ON SCHEMA kv TO kuravet_app;

-- ---------------------------------------------------------------- permisos por tabla (sin DELETE en ninguna)
GRANT SELECT ON kv.clinicas TO kuravet_app;
-- la API nunca lee el hash de la contraseña directamente (lo hace kv.auth_usuario_por_email)
GRANT SELECT (id, clinica_id, email, nombre, rol, matricula, activo, debe_cambiar_clave, creado_en) ON kv.usuarios TO kuravet_app;
GRANT INSERT, UPDATE ON kv.clinicas TO kuravet_app;
GRANT INSERT, UPDATE (nombre, rol, matricula, activo) ON kv.usuarios TO kuravet_app;
GRANT SELECT, INSERT, UPDATE ON kv.propietarios, kv.mascotas, kv.pacientes_clinica,
  kv.consentimientos, kv.actos_clinicos, kv.vacunaciones, kv.citas, kv.recordatorios,
  kv.pagos, kv.archivos, kv.accesos_soporte TO kuravet_app;
GRANT SELECT, INSERT ON kv.adendas, kv.auditoria TO kuravet_app;
GRANT USAGE ON SEQUENCE kv.auditoria_id_seq TO kuravet_app;
-- sesiones, otp y codigos_compartir sólo se tocan por funciones SECURITY DEFINER.
REVOKE ALL ON kv.sesiones, kv.otp, kv.codigos_compartir FROM kuravet_app;

-- ---------------------------------------------------------------- funciones auxiliares para políticas
CREATE OR REPLACE FUNCTION kv.es_staff_clinica() RETURNS boolean LANGUAGE sql STABLE AS
$$ SELECT kv.ctx_rol() IN ('admin_clinica', 'veterinario', 'recepcion', 'finanzas') AND kv.ctx_clinica() IS NOT NULL $$;

-- Roles que pueden ver contenido clínico (diagnósticos, actos). Recepción y finanzas no.
CREATE OR REPLACE FUNCTION kv.ve_clinico() RETURNS boolean LANGUAGE sql STABLE AS
$$ SELECT (kv.ctx_rol() IN ('admin_clinica', 'veterinario') AND kv.ctx_clinica() IS NOT NULL)
       OR (kv.ctx_rol() = 'ocoro_soporte' AND kv.ctx_modo() = 'soporte' AND kv.ctx_clinica() IS NOT NULL) $$;

-- Soporte de OCORO con acceso aprobado: sólo lectura.
CREATE OR REPLACE FUNCTION kv.puede_escribir() RETURNS boolean LANGUAGE sql STABLE AS
$$ SELECT kv.ctx_modo() <> 'soporte' $$;

-- ¿La clínica del contexto atiende a la mascota?
CREATE OR REPLACE FUNCTION kv.clinica_atiende(p_mascota uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM kv.pacientes_clinica pc
                 WHERE pc.mascota_id = p_mascota AND pc.clinica_id = kv.ctx_clinica())
$$;

-- ¿El propietario autorizó a la clínica del contexto a ver el historial completo (de otras clínicas)?
CREATE OR REPLACE FUNCTION kv.clinica_ve_historial(p_mascota uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM kv.consentimientos c
                 WHERE c.mascota_id = p_mascota AND c.clinica_id = kv.ctx_clinica()
                   AND c.alcance = 'historial' AND c.revocado_en IS NULL
                   AND (c.vigente_hasta IS NULL OR c.vigente_hasta > now()))
$$;

CREATE OR REPLACE FUNCTION kv.es_mi_mascota(p_mascota uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT kv.ctx_propietario() IS NOT NULL
     AND EXISTS (SELECT 1 FROM kv.mascotas m WHERE m.id = p_mascota AND m.propietario_id = kv.ctx_propietario())
$$;

-- Conjuntos de ids para las políticas de lectura. Se evalúan UNA vez por consulta
-- (subconsulta no correlacionada) en lugar de una llamada por fila: con 50 clínicas × 1.000
-- pacientes la búsqueda baja de ~400 ms a pocos ms (ver scripts/carga.js).
CREATE OR REPLACE FUNCTION kv.ids_mascotas_clinica() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp ROWS 2000 AS $$
  SELECT mascota_id FROM kv.pacientes_clinica WHERE clinica_id = kv.ctx_clinica()
$$;
CREATE OR REPLACE FUNCTION kv.ids_propietarios_clinica() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp ROWS 2000 AS $$
  SELECT m.propietario_id FROM kv.pacientes_clinica pc JOIN kv.mascotas m ON m.id = pc.mascota_id
  WHERE pc.clinica_id = kv.ctx_clinica()
$$;
CREATE OR REPLACE FUNCTION kv.ids_mascotas_historial() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp ROWS 20 AS $$
  SELECT mascota_id FROM kv.consentimientos
  WHERE clinica_id = kv.ctx_clinica() AND alcance = 'historial' AND revocado_en IS NULL
    AND (vigente_hasta IS NULL OR vigente_hasta > now())
$$;
CREATE OR REPLACE FUNCTION kv.ids_mis_mascotas() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp ROWS 5 AS $$
  SELECT id FROM kv.mascotas WHERE propietario_id = kv.ctx_propietario()
$$;
CREATE OR REPLACE FUNCTION kv.ids_clinicas_de_mis_mascotas() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp ROWS 5 AS $$
  SELECT c.clinica_id FROM kv.consentimientos c JOIN kv.mascotas m ON m.id = c.mascota_id
  WHERE m.propietario_id = kv.ctx_propietario() AND c.revocado_en IS NULL
$$;

-- ---------------------------------------------------------------- RLS
-- Nota de rendimiento: el contexto se lee como (SELECT kv.ctx_...()) para que PostgreSQL lo
-- calcule una vez por consulta (InitPlan) y pueda usar los índices por clinica_id/mascota_id.
ALTER TABLE kv.clinicas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.usuarios          ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.propietarios      ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.mascotas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.pacientes_clinica ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.consentimientos   ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.actos_clinicos    ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.adendas           ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.vacunaciones      ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.citas             ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.recordatorios     ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.pagos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.archivos          ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.accesos_soporte   ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.auditoria         ENABLE ROW LEVEL SECURITY;

-- clínicas: cada clínica ve la suya; OCORO las ve todas (sólo datos contractuales).
CREATE POLICY clinicas_ver ON kv.clinicas FOR SELECT TO kuravet_app
  USING (id = (SELECT kv.ctx_clinica()) OR (SELECT kv.ctx_rol()) IN ('ocoro_admin', 'ocoro_soporte')
         OR id IN (SELECT kv.ids_clinicas_de_mis_mascotas()));
CREATE POLICY clinicas_alta ON kv.clinicas FOR INSERT TO kuravet_app
  WITH CHECK (kv.ctx_rol() = 'ocoro_admin');
CREATE POLICY clinicas_cambio ON kv.clinicas FOR UPDATE TO kuravet_app
  USING (kv.ctx_rol() = 'ocoro_admin') WITH CHECK (kv.ctx_rol() = 'ocoro_admin');

-- usuarios: el admin de la clínica gestiona los suyos; OCORO gestiona todos.
CREATE POLICY usuarios_ver ON kv.usuarios FOR SELECT TO kuravet_app
  USING ((clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica()) OR kv.ctx_rol() = 'ocoro_admin');
CREATE POLICY usuarios_alta ON kv.usuarios FOR INSERT TO kuravet_app
  WITH CHECK ((clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica' AND rol NOT LIKE 'ocoro_%')
              OR kv.ctx_rol() = 'ocoro_admin');
CREATE POLICY usuarios_cambio ON kv.usuarios FOR UPDATE TO kuravet_app
  USING ((clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica') OR kv.ctx_rol() = 'ocoro_admin')
  WITH CHECK ((clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica' AND rol NOT LIKE 'ocoro_%')
              OR kv.ctx_rol() = 'ocoro_admin');

-- propietarios (globales): el propio propietario, o una clínica que atiende a alguna de sus mascotas.
CREATE POLICY propietarios_ver ON kv.propietarios FOR SELECT TO kuravet_app
  USING (id = (SELECT kv.ctx_propietario())
         OR ((SELECT kv.es_staff_clinica() OR kv.ve_clinico()) AND id IN (SELECT kv.ids_propietarios_clinica())));
CREATE POLICY propietarios_alta ON kv.propietarios FOR INSERT TO kuravet_app
  WITH CHECK (kv.es_staff_clinica() AND kv.puede_escribir());
CREATE POLICY propietarios_cambio ON kv.propietarios FOR UPDATE TO kuravet_app
  USING (id = kv.ctx_propietario()) WITH CHECK (id = kv.ctx_propietario());

-- mascotas (globales)
CREATE POLICY mascotas_ver ON kv.mascotas FOR SELECT TO kuravet_app
  USING (propietario_id = (SELECT kv.ctx_propietario())
         OR ((SELECT kv.es_staff_clinica() OR kv.ve_clinico()) AND id IN (SELECT kv.ids_mascotas_clinica())));
CREATE POLICY mascotas_alta ON kv.mascotas FOR INSERT TO kuravet_app
  WITH CHECK ((kv.es_staff_clinica() AND kv.puede_escribir()) OR propietario_id = kv.ctx_propietario());
CREATE POLICY mascotas_cambio ON kv.mascotas FOR UPDATE TO kuravet_app
  USING (propietario_id = kv.ctx_propietario() OR (kv.es_staff_clinica() AND kv.clinica_atiende(id)))
  WITH CHECK (propietario_id = kv.ctx_propietario() OR (kv.es_staff_clinica() AND kv.clinica_atiende(id)));

-- tablas por clínica
CREATE POLICY pacientes_ver ON kv.pacientes_clinica FOR SELECT TO kuravet_app
  USING (clinica_id = (SELECT kv.ctx_clinica()));
CREATE POLICY pacientes_alta ON kv.pacientes_clinica FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica() AND kv.puede_escribir());

CREATE POLICY consent_ver ON kv.consentimientos FOR SELECT TO kuravet_app
  USING (clinica_id = (SELECT kv.ctx_clinica()) OR mascota_id IN (SELECT kv.ids_mis_mascotas()));
CREATE POLICY consent_alta ON kv.consentimientos FOR INSERT TO kuravet_app
  WITH CHECK ((clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica() AND alcance = 'atencion' AND kv.puede_escribir())
              OR kv.es_mi_mascota(mascota_id));
CREATE POLICY consent_revocar ON kv.consentimientos FOR UPDATE TO kuravet_app
  USING (kv.es_mi_mascota(mascota_id)) WITH CHECK (kv.es_mi_mascota(mascota_id));

-- actos clínicos: los de la propia clínica, o los de otras si el propietario autorizó el historial.
CREATE POLICY actos_ver ON kv.actos_clinicos FOR SELECT TO kuravet_app
  USING (((SELECT kv.ve_clinico()) AND (clinica_id = (SELECT kv.ctx_clinica()) OR mascota_id IN (SELECT kv.ids_mascotas_historial())))
         OR (visible_propietario AND firmado_en IS NOT NULL AND mascota_id IN (SELECT kv.ids_mis_mascotas())));
CREATE POLICY actos_alta ON kv.actos_clinicos FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('veterinario', 'admin_clinica')
              AND kv.puede_escribir() AND kv.clinica_atiende(mascota_id) AND autor_id = kv.ctx_usuario());
CREATE POLICY actos_cambio ON kv.actos_clinicos FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('veterinario', 'admin_clinica') AND kv.puede_escribir())
  WITH CHECK (clinica_id = kv.ctx_clinica());

CREATE POLICY adendas_ver ON kv.adendas FOR SELECT TO kuravet_app
  USING ((SELECT kv.ve_clinico()) AND (clinica_id = (SELECT kv.ctx_clinica())
         OR acto_id IN (SELECT a.id FROM kv.actos_clinicos a WHERE a.mascota_id IN (SELECT kv.ids_mascotas_historial()))));
CREATE POLICY adendas_alta ON kv.adendas FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('veterinario', 'admin_clinica')
              AND kv.puede_escribir() AND autor_id = kv.ctx_usuario());

CREATE POLICY vacunas_ver ON kv.vacunaciones FOR SELECT TO kuravet_app
  USING (((SELECT kv.es_staff_clinica() OR kv.ve_clinico())
          AND (clinica_id = (SELECT kv.ctx_clinica()) OR mascota_id IN (SELECT kv.ids_mascotas_historial())))
         OR mascota_id IN (SELECT kv.ids_mis_mascotas()));
CREATE POLICY vacunas_alta ON kv.vacunaciones FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('veterinario', 'admin_clinica')
              AND kv.puede_escribir() AND kv.clinica_atiende(mascota_id));

CREATE POLICY citas_ver ON kv.citas FOR SELECT TO kuravet_app
  USING ((clinica_id = (SELECT kv.ctx_clinica()) AND (SELECT kv.es_staff_clinica() OR kv.ve_clinico()))
         OR mascota_id IN (SELECT kv.ids_mis_mascotas()));
CREATE POLICY citas_alta ON kv.citas FOR INSERT TO kuravet_app
  WITH CHECK ((clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica() AND origen = 'clinica' AND kv.puede_escribir() AND kv.clinica_atiende(mascota_id))
              OR (kv.es_mi_mascota(mascota_id) AND origen = 'app' AND estado = 'solicitada'
                  AND EXISTS (SELECT 1 FROM kv.consentimientos c WHERE c.mascota_id = citas.mascota_id AND c.clinica_id = citas.clinica_id AND c.revocado_en IS NULL)));
CREATE POLICY citas_cambio ON kv.citas FOR UPDATE TO kuravet_app
  USING ((clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica() AND kv.puede_escribir())
         OR (kv.es_mi_mascota(mascota_id) AND estado IN ('solicitada', 'confirmada')))
  WITH CHECK ((clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica())
              OR (kv.es_mi_mascota(mascota_id) AND estado = 'cancelada'));

CREATE POLICY record_ver ON kv.recordatorios FOR SELECT TO kuravet_app
  USING ((clinica_id = (SELECT kv.ctx_clinica()) AND (SELECT kv.es_staff_clinica()))
         OR mascota_id IN (SELECT kv.ids_mis_mascotas()));
CREATE POLICY record_alta ON kv.recordatorios FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica() AND kv.puede_escribir() AND kv.clinica_atiende(mascota_id));
CREATE POLICY record_cambio ON kv.recordatorios FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica() AND kv.puede_escribir())
  WITH CHECK (clinica_id = kv.ctx_clinica());

-- pagos: sólo la clínica (recepción, finanzas, admin), nunca el soporte de OCORO.
CREATE POLICY pagos_ver ON kv.pagos FOR SELECT TO kuravet_app
  USING (clinica_id = (SELECT kv.ctx_clinica()) AND (SELECT kv.ctx_rol()) IN ('admin_clinica', 'recepcion', 'finanzas'));
CREATE POLICY pagos_alta ON kv.pagos FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('admin_clinica', 'recepcion', 'finanzas'));
CREATE POLICY pagos_cambio ON kv.pagos FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('admin_clinica', 'finanzas'))
  WITH CHECK (clinica_id = kv.ctx_clinica());

CREATE POLICY archivos_ver ON kv.archivos FOR SELECT TO kuravet_app
  USING (((SELECT kv.ve_clinico()) AND clinica_id = (SELECT kv.ctx_clinica()))
         OR mascota_id IN (SELECT kv.ids_mis_mascotas()));
CREATE POLICY archivos_alta ON kv.archivos FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('veterinario', 'admin_clinica') AND kv.puede_escribir() AND kv.clinica_atiende(mascota_id));
CREATE POLICY archivos_cambio ON kv.archivos FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('veterinario', 'admin_clinica'))
  WITH CHECK (clinica_id = kv.ctx_clinica());

-- accesos de soporte: OCORO solicita; el admin de la clínica aprueba.
CREATE POLICY accesos_ver ON kv.accesos_soporte FOR SELECT TO kuravet_app
  USING (kv.ctx_rol() IN ('ocoro_admin', 'ocoro_soporte') OR (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica'));
CREATE POLICY accesos_alta ON kv.accesos_soporte FOR INSERT TO kuravet_app
  WITH CHECK (kv.ctx_rol() IN ('ocoro_admin', 'ocoro_soporte') AND solicitante_id = kv.ctx_usuario() AND aprobado_por IS NULL);
CREATE POLICY accesos_aprobar ON kv.accesos_soporte FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica' AND aprobado_por IS NULL)
  WITH CHECK (clinica_id = kv.ctx_clinica() AND aprobado_por = kv.ctx_usuario());

-- auditoría: todos agregan en su propio ámbito; lee el admin de su clínica y OCORO (sólo lo suyo).
CREATE POLICY auditoria_alta ON kv.auditoria FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id IS NOT DISTINCT FROM kv.ctx_clinica() AND usuario_id IS NOT DISTINCT FROM kv.ctx_usuario());
CREATE POLICY auditoria_ver ON kv.auditoria FOR SELECT TO kuravet_app
  USING ((clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica')
         OR (kv.ctx_rol() = 'ocoro_admin' AND (clinica_id IS NULL OR modo = 'soporte')));

-- ---------------------------------------------------------------- funciones de confianza (SECURITY DEFINER)
-- Autenticación de personal
CREATE OR REPLACE FUNCTION kv.auth_usuario_por_email(p_email text)
RETURNS TABLE (id uuid, clave_hash text, activo boolean, bloqueado_hasta timestamptz, clinica_id uuid, rol text,
               nombre text, debe_cambiar_clave boolean, clinica_estado text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT u.id, u.clave_hash, u.activo, u.bloqueado_hasta, u.clinica_id, u.rol, u.nombre, u.debe_cambiar_clave, c.estado
  FROM kv.usuarios u LEFT JOIN kv.clinicas c ON c.id = u.clinica_id
  WHERE u.email = lower(p_email)
$$;

CREATE OR REPLACE FUNCTION kv.auth_hash_de(p_usuario uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT clave_hash FROM kv.usuarios WHERE id = p_usuario AND activo
$$;

CREATE OR REPLACE FUNCTION kv.auth_registrar_intento(p_usuario uuid, p_ok boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  IF p_ok THEN
    UPDATE kv.usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = p_usuario;
  ELSE
    UPDATE kv.usuarios SET intentos_fallidos = intentos_fallidos + 1,
      bloqueado_hasta = CASE WHEN intentos_fallidos + 1 >= 5 THEN now() + interval '15 minutes' ELSE bloqueado_hasta END
    WHERE id = p_usuario;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION kv.auth_crear_sesion(p_hash text, p_usuario uuid, p_propietario uuid, p_horas int, p_ip inet) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  INSERT INTO kv.sesiones (token_hash, usuario_id, propietario_id, expira_en, ip)
  VALUES (p_hash, p_usuario, p_propietario, now() + make_interval(hours => p_horas), p_ip)
$$;

CREATE OR REPLACE FUNCTION kv.auth_validar_sesion(p_hash text)
RETURNS TABLE (usuario_id uuid, propietario_id uuid, rol text, clinica_id uuid, nombre text, debe_cambiar_clave boolean, clinica_estado text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT s.usuario_id, s.propietario_id,
         coalesce(u.rol, 'propietario'), u.clinica_id, coalesce(u.nombre, p.nombre), coalesce(u.debe_cambiar_clave, false), c.estado
  FROM kv.sesiones s
  LEFT JOIN kv.usuarios u ON u.id = s.usuario_id
  LEFT JOIN kv.propietarios p ON p.id = s.propietario_id
  LEFT JOIN kv.clinicas c ON c.id = u.clinica_id
  WHERE s.token_hash = p_hash AND s.revocada_en IS NULL AND s.expira_en > now()
    AND (s.usuario_id IS NULL OR u.activo)
$$;

CREATE OR REPLACE FUNCTION kv.auth_revocar_sesion(p_hash text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  UPDATE kv.sesiones SET revocada_en = now() WHERE token_hash = p_hash AND revocada_en IS NULL
$$;

CREATE OR REPLACE FUNCTION kv.auth_cambiar_clave(p_usuario uuid, p_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  UPDATE kv.usuarios SET clave_hash = p_hash, debe_cambiar_clave = false WHERE id = p_usuario;
  -- cerrar las demás sesiones del usuario
  UPDATE kv.sesiones SET revocada_en = now() WHERE usuario_id = p_usuario AND revocada_en IS NULL;
END $$;

-- Código de un solo uso para propietarios (la app no usa contraseña)
CREATE OR REPLACE FUNCTION kv.otp_guardar(p_tel text, p_hash text, p_minutos int) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  INSERT INTO kv.otp (telefono, codigo_hash, expira_en, intentos)
  VALUES (p_tel, p_hash, now() + make_interval(mins => p_minutos), 0)
  ON CONFLICT (telefono) DO UPDATE SET codigo_hash = EXCLUDED.codigo_hash, expira_en = EXCLUDED.expira_en, intentos = 0
$$;

-- Devuelve el propietario si el código es correcto (máx. 5 intentos). Sólo existen propietarios
-- registrados por una clínica: la app no permite crear cuentas desde cero en el MVP.
CREATE OR REPLACE FUNCTION kv.otp_verificar(p_tel text, p_hash text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE r kv.otp; v_prop uuid;
BEGIN
  SELECT * INTO r FROM kv.otp WHERE telefono = p_tel FOR UPDATE;
  IF NOT FOUND OR r.expira_en < now() OR r.intentos >= 5 THEN RETURN NULL; END IF;
  IF r.codigo_hash <> p_hash THEN
    UPDATE kv.otp SET intentos = intentos + 1 WHERE telefono = p_tel;
    RETURN NULL;
  END IF;
  DELETE FROM kv.otp WHERE telefono = p_tel;
  SELECT id INTO v_prop FROM kv.propietarios WHERE telefono = p_tel;
  RETURN v_prop;
END $$;

CREATE OR REPLACE FUNCTION kv.propietario_existe(p_tel text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM kv.propietarios WHERE telefono = p_tel)
$$;

-- Busca si un teléfono ya es propietario (para no duplicar al registrar en otra clínica).
-- Devuelve sólo el id: la clínica no ve sus mascotas hasta que se vinculan.
CREATE OR REPLACE FUNCTION kv.propietario_id_por_telefono(p_tel text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT id FROM kv.propietarios WHERE telefono = p_tel AND kv.es_staff_clinica()
$$;

-- El propietario genera un código para compartir el historial (válido 15 min).
CREATE OR REPLACE FUNCTION kv.compartir_crear(p_mascota uuid, p_hash text) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE v_exp timestamptz := now() + interval '15 minutes';
BEGIN
  IF NOT kv.es_mi_mascota(p_mascota) THEN RAISE EXCEPTION 'KV010: mascota ajena' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO kv.codigos_compartir (codigo_hash, mascota_id, expira_en) VALUES (p_hash, p_mascota, v_exp);
  RETURN v_exp;
END $$;

-- La clínica canjea el código: queda vinculada a la mascota y ve su historial durante p_horas.
CREATE OR REPLACE FUNCTION kv.compartir_canjear(p_hash text, p_horas int) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE r kv.codigos_compartir; v_num int;
BEGIN
  IF NOT kv.es_staff_clinica() OR NOT kv.puede_escribir() THEN
    RAISE EXCEPTION 'KV011: sólo personal de una clínica' USING ERRCODE = 'P0001';
  END IF;
  SELECT * INTO r FROM kv.codigos_compartir WHERE codigo_hash = p_hash FOR UPDATE;
  IF NOT FOUND OR r.usado_en IS NOT NULL OR r.expira_en < now() THEN
    RAISE EXCEPTION 'KV012: código inválido o vencido' USING ERRCODE = 'P0001';
  END IF;
  UPDATE kv.codigos_compartir SET usado_en = now(), usado_por = kv.ctx_clinica() WHERE codigo_hash = p_hash;
  IF NOT EXISTS (SELECT 1 FROM kv.pacientes_clinica WHERE clinica_id = kv.ctx_clinica() AND mascota_id = r.mascota_id) THEN
    SELECT count(*) + 1 INTO v_num FROM kv.pacientes_clinica WHERE clinica_id = kv.ctx_clinica();
    INSERT INTO kv.pacientes_clinica (clinica_id, mascota_id, historia_numero)
    VALUES (kv.ctx_clinica(), r.mascota_id, 'H-' || lpad(v_num::text, 5, '0'));
  END IF;
  INSERT INTO kv.consentimientos (mascota_id, clinica_id, alcance, vigente_hasta)
  VALUES (r.mascota_id, kv.ctx_clinica(), 'atencion', NULL),
         (r.mascota_id, kv.ctx_clinica(), 'historial', now() + make_interval(hours => p_horas));
  RETURN r.mascota_id;
END $$;

-- Aviso verificado del proveedor de pagos (la API ya validó la firma HMAC).
CREATE OR REPLACE FUNCTION kv.webhook_confirmar_pago(p_pago uuid, p_ref text, p_monto bigint)
RETURNS TABLE (resultado text, clinica_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE r kv.pagos;
BEGIN
  SELECT * INTO r FROM kv.pagos WHERE id = p_pago FOR UPDATE;
  IF NOT FOUND THEN RETURN QUERY SELECT 'no_existe'::text, NULL::uuid; RETURN; END IF;
  IF r.estado <> 'pendiente' THEN
    RETURN QUERY SELECT (CASE WHEN r.referencia_proveedor = p_ref THEN 'repetido' ELSE 'estado_' || r.estado END)::text, r.clinica_id; RETURN;
  END IF;
  IF r.monto_centavos <> p_monto THEN RETURN QUERY SELECT 'monto_distinto'::text, r.clinica_id; RETURN; END IF;
  IF r.vence_en < now() THEN
    UPDATE kv.pagos SET estado = 'vencido' WHERE id = p_pago;
    RETURN QUERY SELECT 'vencido'::text, r.clinica_id; RETURN;
  END IF;
  PERFORM set_config('kv.via', 'webhook', true);
  UPDATE kv.pagos SET estado = 'confirmado', referencia_proveedor = p_ref, confirmado_en = now() WHERE id = p_pago;
  PERFORM set_config('kv.via', '', true);
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (r.clinica_id, NULL, NULL, 'proveedor_pagos', 'confirmar', 'pago', p_pago::text, jsonb_build_object('referencia', p_ref));
  RETURN QUERY SELECT 'confirmado'::text, r.clinica_id;
END $$;

-- Cola de recordatorios para el proceso de envío (sin contexto de clínica).
CREATE OR REPLACE FUNCTION kv.recordatorios_tomar(p_limite int)
RETURNS TABLE (id uuid, clinica text, mascota text, telefono text, mensaje text)
LANGUAGE sql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  WITH t AS (
    SELECT r.id FROM kv.recordatorios r
    WHERE r.estado = 'programado' AND r.programado_para <= now()
    ORDER BY r.programado_para
    LIMIT p_limite FOR UPDATE SKIP LOCKED)
  UPDATE kv.recordatorios r SET estado = 'en_envio', intentos = r.intentos + 1
  FROM t, kv.mascotas m, kv.propietarios p, kv.clinicas c
  WHERE r.id = t.id AND m.id = r.mascota_id AND p.id = m.propietario_id AND c.id = r.clinica_id
  RETURNING r.id, c.nombre, m.nombre, p.telefono, r.mensaje
$$;

CREATE OR REPLACE FUNCTION kv.recordatorio_resultado(p_id uuid, p_ok boolean) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  UPDATE kv.recordatorios
  SET estado = CASE WHEN p_ok THEN 'enviado' WHEN intentos >= 3 THEN 'fallido' ELSE 'programado' END,
      enviado_en = CASE WHEN p_ok THEN now() ELSE NULL END,
      programado_para = CASE WHEN p_ok THEN programado_para ELSE now() + interval '10 minutes' END
  WHERE id = p_id
$$;

CREATE OR REPLACE FUNCTION kv.pagos_vencer() RETURNS int
LANGUAGE sql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  WITH v AS (UPDATE kv.pagos SET estado = 'vencido' WHERE estado = 'pendiente' AND vence_en < now() RETURNING 1)
  SELECT count(*)::int FROM v
$$;

-- Métricas de uso agregadas para el portal de OCORO (sin datos personales ni clínicos).
CREATE OR REPLACE FUNCTION kv.metricas_clinicas()
RETURNS TABLE (clinica_id uuid, pacientes bigint, propietarios_app bigint, usuarios bigint, actos_30d bigint, ultimo_uso timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  IF kv.ctx_rol() NOT IN ('ocoro_admin', 'ocoro_soporte') THEN RETURN; END IF;
  RETURN QUERY
  SELECT c.id,
    (SELECT count(*) FROM kv.pacientes_clinica pc WHERE pc.clinica_id = c.id),
    (SELECT count(DISTINCT s.propietario_id) FROM kv.sesiones s JOIN kv.mascotas m ON m.propietario_id = s.propietario_id
       JOIN kv.pacientes_clinica pc ON pc.mascota_id = m.id AND pc.clinica_id = c.id),
    (SELECT count(*) FROM kv.usuarios u WHERE u.clinica_id = c.id AND u.activo),
    (SELECT count(*) FROM kv.actos_clinicos a WHERE a.clinica_id = c.id AND a.creado_en > now() - interval '30 days'),
    (SELECT max(a.en) FROM kv.auditoria a WHERE a.clinica_id = c.id)
  FROM kv.clinicas c;
END $$;

-- Acceso de soporte vigente (para que la API habilite el modo soporte de sólo lectura).
CREATE OR REPLACE FUNCTION kv.acceso_soporte_vigente(p_usuario uuid, p_clinica uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM kv.accesos_soporte a
                 WHERE a.solicitante_id = p_usuario AND a.clinica_id = p_clinica
                   AND a.aprobado_en IS NOT NULL AND a.expira_en > now())
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA kv FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA kv TO kuravet_app;
