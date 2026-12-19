-- PetVida (Kuravet) · cuidado integral. Complementa 003 sin cambiar sus reglas:
--  1. Visitas a domicilio (se pagan en la app, como los demás servicios).
--  2. Ambulancia y atención de emergencia: se piden con un botón y NO esperan el pago (se cobra en la clínica).
--     Una clínica 24 h que no atiende a la mascota (p. ej. en viaje) queda vinculada y ve su historial 72 h.
--  3. Tratamiento ambulatorio: plan de dosis generado por el veterinario; la familia marca las dosis de casa.
--  4. Traspaso de pacientes entre clínicas con su historial (decisión del propietario, aceptación de la clínica destino).
--  5. Seguros externos (viaje, salud, accidentes) con cobertura por departamento y reclamos de la clínica.
--  6. Consejos de alimentación, cuidado y recreación que la clínica envía a las familias.

-- ---------------------------------------------------------------- clínicas: ubicación y directorio
ALTER TABLE kv.clinicas
  ADD COLUMN departamento text CHECK (departamento IN ('La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosí', 'Chuquisaca', 'Tarija', 'Beni', 'Pando')),
  ADD COLUMN ciudad text,
  ADD COLUMN telefono text,
  ADD COLUMN emergencias_24h boolean NOT NULL DEFAULT false,
  ADD COLUMN en_directorio boolean NOT NULL DEFAULT true;

-- La administración de la clínica actualiza su ficha pública (directorio para traspasos y emergencias).
CREATE OR REPLACE FUNCTION kv.clinica_actualizar_perfil(p_departamento text, p_ciudad text, p_telefono text, p_24h boolean, p_directorio boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  IF kv.ctx_rol() <> 'admin_clinica' OR kv.ctx_clinica() IS NULL OR NOT kv.puede_escribir() THEN
    RAISE EXCEPTION 'KV011: sólo la administración de la clínica' USING ERRCODE = 'P0001';
  END IF;
  UPDATE kv.clinicas SET departamento = p_departamento, ciudad = nullif(trim(p_ciudad), ''), telefono = nullif(trim(p_telefono), ''),
         emergencias_24h = coalesce(p_24h, emergencias_24h), en_directorio = coalesce(p_directorio, en_directorio)
  WHERE id = kv.ctx_clinica();
  INSERT INTO kv.auditoria (clinica_id, usuario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (kv.ctx_clinica(), kv.ctx_usuario(), 'admin_clinica', 'actualizar', 'clinica', kv.ctx_clinica()::text,
          jsonb_build_object('departamento', p_departamento, 'emergencias_24h', p_24h));
END $$;

-- ---------------------------------------------------------------- pacientes trasladados
-- La clínica de origen conserva la custodia de lo que registró (lectura), pero ya no agrega registros nuevos.
ALTER TABLE kv.pacientes_clinica
  ADD COLUMN estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'trasladado')),
  ADD COLUMN trasladado_en timestamptz,
  ADD COLUMN trasladado_a uuid REFERENCES kv.clinicas(id);

CREATE OR REPLACE FUNCTION kv.clinica_atiende(p_mascota uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM kv.pacientes_clinica pc
                 WHERE pc.mascota_id = p_mascota AND pc.clinica_id = kv.ctx_clinica() AND pc.estado = 'activo')
$$;

-- vincula (o reactiva) a la mascota como paciente de la clínica del contexto o de p_clinica
CREATE OR REPLACE FUNCTION kv.vincular_paciente(p_clinica uuid, p_mascota uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE v_num int;
BEGIN
  IF EXISTS (SELECT 1 FROM kv.pacientes_clinica WHERE clinica_id = p_clinica AND mascota_id = p_mascota) THEN
    UPDATE kv.pacientes_clinica SET estado = 'activo', trasladado_en = NULL, trasladado_a = NULL
    WHERE clinica_id = p_clinica AND mascota_id = p_mascota;
    RETURN false;
  END IF;
  SELECT count(*) + 1 INTO v_num FROM kv.pacientes_clinica WHERE clinica_id = p_clinica;
  WHILE EXISTS (SELECT 1 FROM kv.pacientes_clinica WHERE clinica_id = p_clinica AND historia_numero = 'H-' || lpad(v_num::text, 5, '0')) LOOP
    v_num := v_num + 1;
  END LOOP;
  INSERT INTO kv.pacientes_clinica (clinica_id, mascota_id, historia_numero) VALUES (p_clinica, p_mascota, 'H-' || lpad(v_num::text, 5, '0'));
  RETURN true;
END $$;

-- ---------------------------------------------------------------- nuevos servicios en catálogo y órdenes
ALTER TABLE kv.catalogo DROP CONSTRAINT catalogo_tipo_check;
ALTER TABLE kv.catalogo ADD CONSTRAINT catalogo_tipo_check CHECK (tipo IN
  ('teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte', 'domicilio', 'ambulancia', 'emergencia'));
ALTER TABLE kv.ordenes DROP CONSTRAINT ordenes_tipo_check;
ALTER TABLE kv.ordenes ADD CONSTRAINT ordenes_tipo_check CHECK (tipo IN
  ('teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte', 'domicilio', 'ambulancia', 'emergencia'));

CREATE OR REPLACE FUNCTION kv.orden_transicion(p_tipo text, p_de text, p_a text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_tipo
    WHEN 'teleconsulta' THEN (p_de, p_a) IN (('pendiente_pago','confirmada'), ('confirmada','en_curso'), ('en_curso','finalizada'),
                                             ('pendiente_pago','cancelada'), ('confirmada','cancelada'))
    WHEN 'plan' THEN (p_de, p_a) IN (('pendiente_pago','activa'), ('pendiente_pago','cancelada'), ('activa','cancelada'))
    WHEN 'analisis' THEN (p_de, p_a) IN (('pendiente_pago','solicitado'), ('solicitado','muestra_tomada'), ('muestra_tomada','en_proceso'),
                                         ('en_proceso','resultado_listo'), ('pendiente_pago','cancelada'), ('solicitado','cancelada'))
    WHEN 'producto' THEN (p_de, p_a) IN (('pendiente_pago','pagado'), ('pagado','preparando'), ('preparando','en_camino'), ('preparando','listo_retiro'),
                                         ('en_camino','entregado'), ('listo_retiro','entregado'),
                                         ('pendiente_pago','cancelada'), ('pagado','cancelada'), ('preparando','cancelada'))
    WHEN 'domicilio' THEN (p_de, p_a) IN (('pendiente_pago','por_confirmar'), ('por_confirmar','confirmada'), ('confirmada','en_camino'),
                                          ('en_camino','en_curso'), ('en_curso','finalizada'),
                                          ('pendiente_pago','cancelada'), ('por_confirmar','cancelada'), ('confirmada','cancelada'))
    WHEN 'ambulancia' THEN (p_de, p_a) IN (('solicitada','asignada'), ('asignada','en_camino'), ('en_camino','en_sitio'),
                                           ('en_sitio','trasladando'), ('en_sitio','finalizada'), ('trasladando','finalizada'),
                                           ('solicitada','cancelada'), ('asignada','cancelada'))
    WHEN 'emergencia' THEN (p_de, p_a) IN (('alerta','recibida'), ('recibida','en_atencion'), ('en_atencion','finalizada'),
                                           ('recibida','derivada'), ('en_atencion','derivada'), ('alerta','cancelada'), ('recibida','cancelada'))
    ELSE (p_de, p_a) IN (('pendiente_pago','por_confirmar'), ('por_confirmar','confirmada'), ('confirmada','en_curso'), ('en_curso','finalizada'),
                         ('pendiente_pago','cancelada'), ('por_confirmar','cancelada'), ('confirmada','cancelada'))
  END
$$;

-- Igual que en 003, más la visita a domicilio (fecha futura y dirección obligatoria).
CREATE OR REPLACE FUNCTION kv.app_crear_orden(p_clinica uuid, p_tipo text, p_mascota uuid, p_items jsonb,
  p_inicio timestamptz, p_fin timestamptz, p_entrega text, p_direccion text, p_nota text, p_medio text)
RETURNS TABLE (orden_id uuid, pago_id uuid, total bigint, vence_en timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE
  v_prop uuid := kv.ctx_propietario();
  v_orden uuid := gen_random_uuid();
  v_pago uuid := gen_random_uuid();
  v_total bigint := 0;
  v_inicio timestamptz := p_inicio; v_fin timestamptz := p_fin;
  v_items int := 0; v_noches int := 1; v_nombres text := '';
  it record; c kv.catalogo; v_vence timestamptz := now() + interval '15 minutes';
  v_ids uuid[] := '{}'; v_nom text[] := '{}'; v_cant int[] := '{}'; v_precios bigint[] := '{}';
BEGIN
  IF v_prop IS NULL THEN RAISE EXCEPTION 'KV030: sólo propietarios' USING ERRCODE = 'P0001'; END IF;
  IF p_tipo IN ('emergencia', 'ambulancia') THEN
    RAISE EXCEPTION 'KV031: las urgencias se piden con el botón de emergencia y se pagan en la clínica' USING ERRCODE = 'P0001'; END IF;
  IF p_tipo NOT IN ('teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte', 'domicilio') THEN
    RAISE EXCEPTION 'KV031: servicio desconocido' USING ERRCODE = 'P0001'; END IF;
  IF p_mascota IS NULL AND p_tipo <> 'producto' THEN RAISE EXCEPTION 'KV031: elija la mascota' USING ERRCODE = 'P0001'; END IF;
  IF p_mascota IS NOT NULL AND NOT kv.es_mi_mascota(p_mascota) THEN RAISE EXCEPTION 'KV010: mascota ajena' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM kv.consentimientos co JOIN kv.mascotas m ON m.id = co.mascota_id
                 WHERE co.clinica_id = p_clinica AND co.alcance = 'atencion' AND co.revocado_en IS NULL
                   AND m.propietario_id = v_prop AND (p_mascota IS NULL OR m.id = p_mascota)) THEN
    RAISE EXCEPTION 'KV032: esa clínica no atiende a su mascota' USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM kv.clinicas WHERE id = p_clinica AND estado IN ('piloto', 'activa')) THEN
    RAISE EXCEPTION 'KV033: la clínica no está recibiendo pedidos' USING ERRCODE = 'P0001';
  END IF;
  IF p_medio NOT IN ('qr', 'tarjeta', 'billetera', 'transferencia') THEN RAISE EXCEPTION 'KV038: medio de pago no válido' USING ERRCODE = 'P0001'; END IF;

  IF p_tipo IN ('teleconsulta', 'hospedaje', 'paseo', 'transporte', 'domicilio') THEN
    IF v_inicio IS NULL OR v_inicio <= now() THEN RAISE EXCEPTION 'KV036: elija una fecha y hora futuras' USING ERRCODE = 'P0001'; END IF;
    IF p_tipo = 'hospedaje' THEN
      IF v_fin IS NULL OR v_fin <= v_inicio THEN RAISE EXCEPTION 'KV036: la salida debe ser posterior al ingreso' USING ERRCODE = 'P0001'; END IF;
      v_noches := greatest(1, (v_fin AT TIME ZONE 'America/La_Paz')::date - (v_inicio AT TIME ZONE 'America/La_Paz')::date);
      IF v_noches > 60 THEN RAISE EXCEPTION 'KV036: máximo 60 noches' USING ERRCODE = 'P0001'; END IF;
    ELSIF p_tipo = 'teleconsulta' THEN v_fin := v_inicio + interval '30 minutes';
    ELSE v_fin := v_inicio + interval '1 hour';
    END IF;
  ELSIF p_tipo = 'plan' THEN
    SELECT max(o.fin) INTO v_inicio FROM kv.ordenes o
      WHERE o.mascota_id = p_mascota AND o.tipo = 'plan' AND o.estado = 'activa' AND o.fin > now();
    v_inicio := coalesce(v_inicio, now()); v_fin := v_inicio + interval '1 month';
  ELSE v_inicio := NULL; v_fin := NULL;
  END IF;
  IF p_tipo = 'producto' THEN
    IF p_entrega NOT IN ('delivery', 'retiro') THEN RAISE EXCEPTION 'KV037: elija delivery o retiro en la clínica' USING ERRCODE = 'P0001'; END IF;
    IF p_entrega = 'delivery' AND coalesce(length(trim(p_direccion)), 0) < 5 THEN RAISE EXCEPTION 'KV037: indique la dirección de entrega' USING ERRCODE = 'P0001'; END IF;
  END IF;
  IF p_tipo = 'domicilio' AND coalesce(length(trim(p_direccion)), 0) < 5 THEN
    RAISE EXCEPTION 'KV037: indique la dirección de la visita' USING ERRCODE = 'P0001'; END IF;

  FOR it IN SELECT (e->>'catalogo_id')::uuid AS id, coalesce((e->>'cantidad')::int, 1) AS cantidad FROM jsonb_array_elements(p_items) e LOOP
    SELECT * INTO c FROM kv.catalogo WHERE id = it.id AND clinica_id = p_clinica AND tipo = p_tipo AND activo FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'KV034: un producto o servicio no está disponible' USING ERRCODE = 'P0001'; END IF;
    IF it.cantidad < 1 OR it.cantidad > 20 THEN RAISE EXCEPTION 'KV034: cantidad entre 1 y 20' USING ERRCODE = 'P0001'; END IF;
    IF p_tipo = 'producto' THEN
      IF c.stock < it.cantidad THEN RAISE EXCEPTION 'KV035: sin stock suficiente de %', c.nombre USING ERRCODE = 'P0001'; END IF;
      UPDATE kv.catalogo SET stock = stock - it.cantidad WHERE id = c.id;
    ELSIF it.cantidad <> 1 THEN RAISE EXCEPTION 'KV034: un servicio por orden' USING ERRCODE = 'P0001';
    END IF;
    v_ids := v_ids || c.id; v_nom := v_nom || c.nombre; v_precios := v_precios || c.precio_centavos;
    v_cant := v_cant || CASE WHEN p_tipo = 'hospedaje' THEN v_noches ELSE it.cantidad END;
    v_total := v_total + c.precio_centavos * v_cant[array_length(v_cant, 1)];
  END LOOP;
  v_items := coalesce(array_length(v_ids, 1), 0);
  IF v_items = 0 THEN RAISE EXCEPTION 'KV034: la orden está vacía' USING ERRCODE = 'P0001'; END IF;
  IF p_tipo <> 'producto' AND v_items > 1 THEN RAISE EXCEPTION 'KV034: un servicio por orden' USING ERRCODE = 'P0001'; END IF;
  IF p_tipo = 'producto' AND array_length(v_ids, 1) <> (SELECT count(DISTINCT x) FROM unnest(v_ids) x) THEN
    RAISE EXCEPTION 'KV034: un producto repetido; ajuste la cantidad' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO kv.ordenes (id, clinica_id, propietario_id, mascota_id, tipo, inicio, fin, entrega, direccion, nota, total_centavos)
  VALUES (v_orden, p_clinica, v_prop, p_mascota, p_tipo, v_inicio, v_fin,
          CASE WHEN p_tipo = 'producto' THEN p_entrega END,
          CASE WHEN (p_tipo = 'producto' AND p_entrega = 'delivery') OR p_tipo = 'domicilio' THEN trim(p_direccion) END,
          nullif(trim(p_nota), ''), v_total);
  INSERT INTO kv.orden_items (orden_id, catalogo_id, nombre, cantidad, precio_centavos)
  SELECT v_orden, x.id, x.nom, x.cant, x.precio FROM unnest(v_ids, v_nom, v_cant, v_precios) AS x(id, nom, cant, precio);
  v_nombres := array_to_string(v_nom, ', ');

  INSERT INTO kv.pagos (id, clinica_id, mascota_id, concepto, monto_centavos, medio, origen, estado, orden_id, vence_en)
  VALUES (v_pago, p_clinica, p_mascota, left('App · ' || v_nombres, 200), v_total, p_medio, 'app', 'pendiente', v_orden, v_vence);
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (p_clinica, NULL, v_prop, 'propietario', 'crear', 'orden', v_orden::text, jsonb_build_object('tipo', p_tipo, 'total_centavos', v_total, 'medio', p_medio));
  RETURN QUERY SELECT v_orden, v_pago, v_total, v_vence;
END $$;

-- ---------------------------------------------------------------- urgencias (emergencia y ambulancia)
-- La vida de la mascota va primero: la solicitud no espera ningún pago. La tarifa base del catálogo se muestra como
-- referencia y la clínica cobra en caja. Si la clínica no atiende a la mascota, debe declarar emergencias 24 h; el
-- propietario, al pedir ayuda, la autoriza a atenderla y a ver su historial durante 72 h.
CREATE OR REPLACE FUNCTION kv.app_solicitar_urgencia(p_clinica uuid, p_tipo text, p_mascota uuid, p_sintomas text, p_direccion text)
RETURNS TABLE (orden_id uuid, nuevo_paciente boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE
  v_prop uuid := kv.ctx_propietario(); v_orden uuid := gen_random_uuid();
  c kv.catalogo; cl kv.clinicas; v_atiende boolean; v_nuevo boolean := false;
BEGIN
  IF v_prop IS NULL THEN RAISE EXCEPTION 'KV030: sólo propietarios' USING ERRCODE = 'P0001'; END IF;
  IF p_tipo NOT IN ('emergencia', 'ambulancia') THEN RAISE EXCEPTION 'KV031: tipo de urgencia desconocido' USING ERRCODE = 'P0001'; END IF;
  IF p_mascota IS NULL OR NOT kv.es_mi_mascota(p_mascota) THEN RAISE EXCEPTION 'KV010: mascota ajena' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO cl FROM kv.clinicas WHERE id = p_clinica AND estado IN ('piloto', 'activa');
  IF NOT FOUND THEN RAISE EXCEPTION 'KV033: la clínica no está recibiendo pedidos' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO c FROM kv.catalogo WHERE clinica_id = p_clinica AND tipo = p_tipo AND activo ORDER BY precio_centavos LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'KV040: esa clínica no ofrece % por PetVida', CASE p_tipo WHEN 'ambulancia' THEN 'ambulancia' ELSE 'atención de emergencia' END USING ERRCODE = 'P0001';
  END IF;
  v_atiende := EXISTS (SELECT 1 FROM kv.consentimientos co WHERE co.mascota_id = p_mascota AND co.clinica_id = p_clinica
                       AND co.alcance = 'atencion' AND co.revocado_en IS NULL);
  IF NOT v_atiende AND NOT cl.emergencias_24h THEN
    RAISE EXCEPTION 'KV040: esa clínica no atiende a su mascota; elija una con emergencias 24 h' USING ERRCODE = 'P0001';
  END IF;
  IF coalesce(length(trim(p_sintomas)), 0) < 3 THEN RAISE EXCEPTION 'KV042: cuéntenos brevemente qué le pasa' USING ERRCODE = 'P0001'; END IF;
  IF p_tipo = 'ambulancia' AND coalesce(length(trim(p_direccion)), 0) < 5 THEN
    RAISE EXCEPTION 'KV037: indique dónde recoger a su mascota' USING ERRCODE = 'P0001'; END IF;
  IF EXISTS (SELECT 1 FROM kv.ordenes o WHERE o.mascota_id = p_mascota AND o.tipo IN ('emergencia', 'ambulancia')
             AND o.estado IN ('alerta', 'recibida', 'en_atencion', 'solicitada', 'asignada', 'en_camino', 'en_sitio', 'trasladando')) THEN
    RAISE EXCEPTION 'KV041: ya hay una urgencia abierta para esta mascota' USING ERRCODE = 'P0001';
  END IF;
  IF NOT v_atiende THEN
    v_nuevo := kv.vincular_paciente(p_clinica, p_mascota);
    INSERT INTO kv.consentimientos (mascota_id, clinica_id, alcance, vigente_hasta)
    VALUES (p_mascota, p_clinica, 'atencion', NULL), (p_mascota, p_clinica, 'historial', now() + interval '72 hours');
  END IF;
  INSERT INTO kv.ordenes (id, clinica_id, propietario_id, mascota_id, tipo, estado, inicio, direccion, nota, total_centavos, datos)
  VALUES (v_orden, p_clinica, v_prop, p_mascota, p_tipo, CASE p_tipo WHEN 'emergencia' THEN 'alerta' ELSE 'solicitada' END, now(),
          nullif(trim(p_direccion), ''), left(trim(p_sintomas), 500), c.precio_centavos,
          jsonb_build_object('pago', 'en_clinica', 'en_viaje', NOT v_atiende, 'nuevo_paciente', v_nuevo));
  INSERT INTO kv.orden_items (orden_id, catalogo_id, nombre, cantidad, precio_centavos) VALUES (v_orden, c.id, c.nombre, 1, c.precio_centavos);
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (p_clinica, NULL, v_prop, 'propietario', 'urgencia', 'orden', v_orden::text, jsonb_build_object('tipo', p_tipo, 'en_viaje', NOT v_atiende));
  RETURN QUERY SELECT v_orden, v_nuevo;
END $$;

-- El propietario desiste: antes de pagar (servicios) o antes de que la clínica tome la urgencia.
CREATE OR REPLACE FUNCTION kv.app_cancelar_orden(p_orden uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE o kv.ordenes;
BEGIN
  SELECT * INTO o FROM kv.ordenes WHERE id = p_orden AND propietario_id = kv.ctx_propietario() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'KV026: orden no encontrada' USING ERRCODE = 'P0001'; END IF;
  IF o.tipo IN ('emergencia', 'ambulancia') THEN
    IF o.estado NOT IN ('alerta', 'solicitada') THEN
      RAISE EXCEPTION 'KV026: la clínica ya está atendiendo la urgencia; llámela para cancelar' USING ERRCODE = 'P0001'; END IF;
    UPDATE kv.ordenes SET estado = 'cancelada' WHERE id = p_orden;
  ELSE
    IF o.estado <> 'pendiente_pago' THEN RAISE EXCEPTION 'KV026: la orden ya fue pagada; pida la cancelación a su clínica' USING ERRCODE = 'P0001'; END IF;
    UPDATE kv.ordenes SET estado = 'cancelada' WHERE id = p_orden;
    UPDATE kv.pagos SET estado = 'rechazado' WHERE orden_id = p_orden AND estado = 'pendiente';
  END IF;
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id)
  VALUES (o.clinica_id, NULL, o.propietario_id, 'propietario', 'cancelar', 'orden', p_orden::text);
END $$;

-- ---------------------------------------------------------------- tratamiento ambulatorio
CREATE TABLE kv.tratamientos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id     uuid NOT NULL REFERENCES kv.clinicas(id),
  mascota_id     uuid NOT NULL REFERENCES kv.mascotas(id),
  veterinario_id uuid NOT NULL REFERENCES kv.usuarios(id),
  diagnostico    text NOT NULL CHECK (length(diagnostico) BETWEEN 2 AND 300),
  indicaciones   text,
  estado         text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'finalizado', 'suspendido')),
  inicio         timestamptz NOT NULL,
  fin            timestamptz NOT NULL,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  cerrado_en     timestamptz
);
CREATE INDEX ON kv.tratamientos (clinica_id, estado);
CREATE INDEX ON kv.tratamientos (mascota_id);

CREATE TABLE kv.tratamiento_dosis (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tratamiento_id  uuid NOT NULL REFERENCES kv.tratamientos(id),
  medicamento     text NOT NULL,
  dosis           text NOT NULL,
  via             text,
  lugar           text NOT NULL CHECK (lugar IN ('clinica', 'domicilio', 'casa')),
  programada_para timestamptz NOT NULL,
  estado          text NOT NULL DEFAULT 'programada' CHECK (estado IN ('programada', 'aplicada', 'omitida', 'cancelada')),
  registrado_en   timestamptz,
  registrado_por  text,
  nota            text,
  recordatorio_id uuid REFERENCES kv.recordatorios(id)
);
CREATE INDEX ON kv.tratamiento_dosis (tratamiento_id, programada_para);

GRANT SELECT ON kv.tratamientos, kv.tratamiento_dosis TO kuravet_app;   -- se escriben sólo con funciones
ALTER TABLE kv.tratamientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.tratamiento_dosis ENABLE ROW LEVEL SECURITY;
CREATE POLICY tratamientos_ver ON kv.tratamientos FOR SELECT TO kuravet_app
  USING (((SELECT kv.ve_clinico()) AND (clinica_id = (SELECT kv.ctx_clinica()) OR mascota_id IN (SELECT kv.ids_mascotas_historial())))
         OR mascota_id IN (SELECT kv.ids_mis_mascotas()));   -- contenido clínico: no lo ven recepción ni finanzas
CREATE POLICY dosis_ver ON kv.tratamiento_dosis FOR SELECT TO kuravet_app
  USING (tratamiento_id IN (SELECT id FROM kv.tratamientos));

-- El veterinario indica el tratamiento: p_meds = [{medicamento, dosis, via, cada_horas, dias, lugar, desde}].
-- La base genera el calendario de dosis y, para las de casa, programa el recordatorio a la familia.
CREATE OR REPLACE FUNCTION kv.tratamiento_crear(p_mascota uuid, p_diagnostico text, p_indicaciones text, p_meds jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE
  v_id uuid := gen_random_uuid(); md record; v_n int; v_total int := 0; i int; v_t timestamptz; v_rec uuid; v_mascota text;
BEGIN
  IF kv.ctx_rol() <> 'veterinario' OR NOT kv.puede_escribir() THEN
    RAISE EXCEPTION 'KV070: sólo un veterinario indica tratamientos' USING ERRCODE = 'P0001'; END IF;
  IF NOT kv.clinica_atiende(p_mascota) THEN RAISE EXCEPTION 'KV071: la mascota no es paciente activo de su clínica' USING ERRCODE = 'P0001'; END IF;
  IF jsonb_typeof(p_meds) <> 'array' OR jsonb_array_length(p_meds) NOT BETWEEN 1 AND 8 THEN
    RAISE EXCEPTION 'KV072: indique entre 1 y 8 medicamentos o procedimientos' USING ERRCODE = 'P0001'; END IF;
  SELECT nombre INTO v_mascota FROM kv.mascotas WHERE id = p_mascota;
  INSERT INTO kv.tratamientos (id, clinica_id, mascota_id, veterinario_id, diagnostico, indicaciones, inicio, fin)
  VALUES (v_id, kv.ctx_clinica(), p_mascota, kv.ctx_usuario(), trim(p_diagnostico), nullif(trim(p_indicaciones), ''), now(), now());
  FOR md IN SELECT trim(e->>'medicamento') AS medicamento, trim(e->>'dosis') AS dosis, nullif(trim(e->>'via'), '') AS via,
                   (e->>'cada_horas')::int AS cada, (e->>'dias')::int AS dias, e->>'lugar' AS lugar, (e->>'desde')::timestamptz AS desde
            FROM jsonb_array_elements(p_meds) e LOOP
    IF coalesce(length(md.medicamento), 0) < 2 OR coalesce(length(md.dosis), 0) < 1 THEN
      RAISE EXCEPTION 'KV072: cada indicación necesita medicamento y dosis' USING ERRCODE = 'P0001'; END IF;
    IF coalesce(md.cada, 0) NOT BETWEEN 4 AND 168 OR coalesce(md.dias, 0) NOT BETWEEN 1 AND 90 THEN
      RAISE EXCEPTION 'KV072: frecuencia entre 4 y 168 horas y duración entre 1 y 90 días' USING ERRCODE = 'P0001'; END IF;
    IF md.lugar NOT IN ('clinica', 'domicilio', 'casa') THEN RAISE EXCEPTION 'KV072: lugar no válido' USING ERRCODE = 'P0001'; END IF;
    IF md.desde IS NULL OR md.desde < now() - interval '1 day' THEN RAISE EXCEPTION 'KV072: indique cuándo empieza' USING ERRCODE = 'P0001'; END IF;
    v_n := greatest(1, ceil(md.dias * 24.0 / md.cada)::int);
    v_total := v_total + v_n;
    IF v_total > 300 THEN RAISE EXCEPTION 'KV072: máximo 300 dosis por tratamiento' USING ERRCODE = 'P0001'; END IF;
    FOR i IN 0 .. v_n - 1 LOOP
      v_t := md.desde + make_interval(hours => i * md.cada);
      v_rec := NULL;
      IF md.lugar = 'casa' AND v_t > now() THEN
        v_rec := gen_random_uuid();
        INSERT INTO kv.recordatorios (id, clinica_id, mascota_id, tipo, mensaje, programado_para)
        VALUES (v_rec, kv.ctx_clinica(), p_mascota, 'medicacion',
                left(format('PetVida: es hora de la dosis de %s: %s %s%s. Márquela en la app cuando se la dé.', v_mascota, md.medicamento, md.dosis,
                     coalesce(' (' || md.via || ')', '')), 300), v_t);
      END IF;
      INSERT INTO kv.tratamiento_dosis (tratamiento_id, medicamento, dosis, via, lugar, programada_para, recordatorio_id)
      VALUES (v_id, md.medicamento, md.dosis, md.via, md.lugar, v_t, v_rec);
    END LOOP;
  END LOOP;
  UPDATE kv.tratamientos SET inicio = (SELECT min(programada_para) FROM kv.tratamiento_dosis WHERE tratamiento_id = v_id),
                             fin = (SELECT max(programada_para) FROM kv.tratamiento_dosis WHERE tratamiento_id = v_id)
  WHERE id = v_id;
  INSERT INTO kv.auditoria (clinica_id, usuario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (kv.ctx_clinica(), kv.ctx_usuario(), kv.ctx_rol(), 'crear', 'tratamiento', v_id::text, jsonb_build_object('dosis', v_total));
  RETURN v_id;
END $$;

-- Registrar una dosis: la clínica (cualquier dosis de sus tratamientos) o la familia (sólo las de casa).
CREATE OR REPLACE FUNCTION kv.dosis_registrar(p_dosis uuid, p_estado text, p_nota text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE d kv.tratamiento_dosis; t kv.tratamientos; v_quien text;
BEGIN
  IF p_estado NOT IN ('aplicada', 'omitida') THEN RAISE EXCEPTION 'KV073: estado no válido' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO d FROM kv.tratamiento_dosis WHERE id = p_dosis FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'KV073: dosis no encontrada' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO t FROM kv.tratamientos WHERE id = d.tratamiento_id;
  IF kv.ctx_propietario() IS NOT NULL THEN
    IF NOT kv.es_mi_mascota(t.mascota_id) THEN RAISE EXCEPTION 'KV073: dosis no encontrada' USING ERRCODE = 'P0001'; END IF;
    IF d.lugar <> 'casa' THEN RAISE EXCEPTION 'KV075: esta dosis la aplica la clínica' USING ERRCODE = 'P0001'; END IF;
    IF d.programada_para > now() + interval '2 hours' THEN RAISE EXCEPTION 'KV076: todavía no es la hora de esta dosis' USING ERRCODE = 'P0001'; END IF;
    v_quien := 'Familia';
  ELSE
    IF t.clinica_id IS DISTINCT FROM kv.ctx_clinica() OR kv.ctx_rol() NOT IN ('veterinario', 'admin_clinica') OR NOT kv.puede_escribir() THEN
      RAISE EXCEPTION 'KV073: sólo el equipo clínico de la clínica que indicó el tratamiento' USING ERRCODE = 'P0001'; END IF;
    SELECT nombre INTO v_quien FROM kv.usuarios WHERE id = kv.ctx_usuario();
  END IF;
  IF t.estado <> 'activo' THEN RAISE EXCEPTION 'KV074: el tratamiento ya no está activo' USING ERRCODE = 'P0001'; END IF;
  IF d.estado <> 'programada' THEN RAISE EXCEPTION 'KV073: esta dosis ya fue registrada' USING ERRCODE = 'P0001'; END IF;
  UPDATE kv.tratamiento_dosis SET estado = p_estado, registrado_en = now(), registrado_por = v_quien, nota = nullif(trim(p_nota), '')
  WHERE id = p_dosis;
  UPDATE kv.recordatorios SET estado = 'cancelado' WHERE id = d.recordatorio_id AND estado = 'programado';
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (t.clinica_id, kv.ctx_usuario(), kv.ctx_propietario(), coalesce(nullif(kv.ctx_rol(), ''), 'propietario'), 'dosis_' || p_estado, 'tratamiento', t.id::text,
          jsonb_build_object('dosis', p_dosis));
END $$;

CREATE OR REPLACE FUNCTION kv.tratamiento_cerrar(p_id uuid, p_estado text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE t kv.tratamientos;
BEGIN
  IF p_estado NOT IN ('finalizado', 'suspendido') THEN RAISE EXCEPTION 'KV074: estado no válido' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO t FROM kv.tratamientos WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR t.clinica_id IS DISTINCT FROM kv.ctx_clinica() OR kv.ctx_rol() NOT IN ('veterinario', 'admin_clinica') OR NOT kv.puede_escribir() THEN
    RAISE EXCEPTION 'KV073: tratamiento no encontrado' USING ERRCODE = 'P0001'; END IF;
  IF t.estado <> 'activo' THEN RAISE EXCEPTION 'KV074: el tratamiento ya no está activo' USING ERRCODE = 'P0001'; END IF;
  UPDATE kv.tratamientos SET estado = p_estado, cerrado_en = now() WHERE id = p_id;
  UPDATE kv.recordatorios SET estado = 'cancelado'
  WHERE estado = 'programado' AND id IN (SELECT recordatorio_id FROM kv.tratamiento_dosis WHERE tratamiento_id = p_id AND estado = 'programada');
  UPDATE kv.tratamiento_dosis SET estado = 'cancelada' WHERE tratamiento_id = p_id AND estado = 'programada';
  INSERT INTO kv.auditoria (clinica_id, usuario_id, rol, accion, entidad, entidad_id)
  VALUES (t.clinica_id, kv.ctx_usuario(), kv.ctx_rol(), p_estado, 'tratamiento', p_id::text);
END $$;

-- ---------------------------------------------------------------- traspaso de pacientes entre clínicas
CREATE TABLE kv.traspasos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mascota_id     uuid NOT NULL REFERENCES kv.mascotas(id),
  propietario_id uuid NOT NULL REFERENCES kv.propietarios(id),
  origen_id      uuid REFERENCES kv.clinicas(id),
  destino_id     uuid NOT NULL REFERENCES kv.clinicas(id),
  modo           text NOT NULL CHECK (modo IN ('trasladar', 'agregar')),
  motivo         text,
  estado         text NOT NULL DEFAULT 'solicitado' CHECK (estado IN ('solicitado', 'aceptado', 'rechazado', 'cancelado')),
  nota_clinica   text,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  resuelto_en    timestamptz,
  resuelto_por   uuid REFERENCES kv.usuarios(id),
  CHECK (modo = 'agregar' OR origen_id IS NOT NULL),
  CHECK (origen_id IS DISTINCT FROM destino_id)
);
CREATE INDEX ON kv.traspasos (destino_id, estado);
CREATE INDEX ON kv.traspasos (mascota_id);
ALTER TABLE kv.traspasos ENABLE ROW LEVEL SECURITY;   -- sin permisos directos: sólo funciones

-- Directorio de clínicas que trabajan con PetVida (para traspasos y emergencias en viaje).
CREATE OR REPLACE FUNCTION kv.directorio_clinicas()
RETURNS TABLE (id uuid, nombre text, departamento text, ciudad text, telefono text, emergencias_24h boolean, servicios text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  IF kv.ctx_propietario() IS NULL AND NOT kv.es_staff_clinica() THEN RAISE EXCEPTION 'KV011: sin permiso' USING ERRCODE = 'P0001'; END IF;
  RETURN QUERY SELECT c.id, c.nombre, c.departamento, c.ciudad, c.telefono, c.emergencias_24h,
         coalesce((SELECT array_agg(DISTINCT k.tipo ORDER BY k.tipo) FROM kv.catalogo k WHERE k.clinica_id = c.id AND k.activo), '{}')
  FROM kv.clinicas c WHERE c.estado IN ('piloto', 'activa') AND c.en_directorio ORDER BY c.departamento NULLS LAST, c.nombre;
END $$;

CREATE OR REPLACE FUNCTION kv.app_solicitar_traspaso(p_mascota uuid, p_destino uuid, p_origen uuid, p_modo text, p_motivo text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE v_id uuid := gen_random_uuid();
BEGIN
  IF NOT kv.es_mi_mascota(p_mascota) THEN RAISE EXCEPTION 'KV010: mascota ajena' USING ERRCODE = 'P0001'; END IF;
  IF p_modo NOT IN ('trasladar', 'agregar') THEN RAISE EXCEPTION 'KV050: modo no válido' USING ERRCODE = 'P0001'; END IF;
  IF NOT EXISTS (SELECT 1 FROM kv.clinicas WHERE id = p_destino AND estado IN ('piloto', 'activa') AND en_directorio) THEN
    RAISE EXCEPTION 'KV050: esa clínica no está recibiendo pacientes por PetVida' USING ERRCODE = 'P0001'; END IF;
  IF EXISTS (SELECT 1 FROM kv.consentimientos WHERE mascota_id = p_mascota AND clinica_id = p_destino AND alcance = 'atencion' AND revocado_en IS NULL)
     AND EXISTS (SELECT 1 FROM kv.pacientes_clinica WHERE mascota_id = p_mascota AND clinica_id = p_destino AND estado = 'activo') THEN
    RAISE EXCEPTION 'KV050: esa clínica ya atiende a su mascota' USING ERRCODE = 'P0001'; END IF;
  IF p_modo = 'trasladar' AND NOT EXISTS (SELECT 1 FROM kv.consentimientos WHERE mascota_id = p_mascota AND clinica_id = p_origen
                                           AND alcance = 'atencion' AND revocado_en IS NULL) THEN
    RAISE EXCEPTION 'KV052: elija la clínica actual de la que se traslada' USING ERRCODE = 'P0001'; END IF;
  IF EXISTS (SELECT 1 FROM kv.traspasos WHERE mascota_id = p_mascota AND estado = 'solicitado') THEN
    RAISE EXCEPTION 'KV051: ya hay un traspaso pendiente para esta mascota' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO kv.traspasos (id, mascota_id, propietario_id, origen_id, destino_id, modo, motivo)
  VALUES (v_id, p_mascota, kv.ctx_propietario(), CASE WHEN p_modo = 'trasladar' THEN p_origen END, p_destino, p_modo, nullif(left(trim(p_motivo), 500), ''));
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (p_destino, NULL, kv.ctx_propietario(), 'propietario', 'solicitar', 'traspaso', v_id::text, jsonb_build_object('modo', p_modo));
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION kv.app_cancelar_traspaso(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  UPDATE kv.traspasos SET estado = 'cancelado', resuelto_en = now()
  WHERE id = p_id AND propietario_id = kv.ctx_propietario() AND estado = 'solicitado';
  IF NOT FOUND THEN RAISE EXCEPTION 'KV053: solicitud no encontrada o ya resuelta' USING ERRCODE = 'P0001'; END IF;
END $$;

CREATE OR REPLACE FUNCTION kv.traspasos_mios()
RETURNS TABLE (id uuid, mascota_id uuid, mascota text, origen text, destino text, destino_departamento text, modo text, estado text,
               motivo text, nota_clinica text, creado_en timestamptz, resuelto_en timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
  SELECT t.id, t.mascota_id, m.nombre, co.nombre, cd.nombre, cd.departamento, t.modo, t.estado, t.motivo, t.nota_clinica, t.creado_en, t.resuelto_en
  FROM kv.traspasos t JOIN kv.mascotas m ON m.id = t.mascota_id JOIN kv.clinicas cd ON cd.id = t.destino_id LEFT JOIN kv.clinicas co ON co.id = t.origen_id
  WHERE t.propietario_id = kv.ctx_propietario() ORDER BY t.creado_en DESC
$$;

-- Bandeja de la clínica: solicitudes que recibe y pacientes que se trasladaron a otra clínica.
CREATE OR REPLACE FUNCTION kv.traspasos_clinica()
RETURNS TABLE (id uuid, mascota_id uuid, mascota text, especie text, raza text, propietario text, telefono text, origen text, destino text,
               entrante boolean, modo text, estado text, motivo text, nota_clinica text, creado_en timestamptz, resuelto_en timestamptz,
               actos bigint, vacunas bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  IF NOT kv.es_staff_clinica() THEN RAISE EXCEPTION 'KV011: sólo personal de una clínica' USING ERRCODE = 'P0001'; END IF;
  RETURN QUERY SELECT t.id, t.mascota_id, m.nombre, m.especie, m.raza, p.nombre, p.telefono, co.nombre, cd.nombre,
         t.destino_id = kv.ctx_clinica(), t.modo, t.estado, t.motivo, t.nota_clinica, t.creado_en, t.resuelto_en,
         (SELECT count(*) FROM kv.actos_clinicos a WHERE a.mascota_id = t.mascota_id AND a.firmado_en IS NOT NULL),
         (SELECT count(*) FROM kv.vacunaciones v WHERE v.mascota_id = t.mascota_id)
  FROM kv.traspasos t JOIN kv.mascotas m ON m.id = t.mascota_id JOIN kv.propietarios p ON p.id = t.propietario_id
       JOIN kv.clinicas cd ON cd.id = t.destino_id LEFT JOIN kv.clinicas co ON co.id = t.origen_id
  WHERE t.destino_id = kv.ctx_clinica() OR (t.origen_id = kv.ctx_clinica() AND t.estado = 'aceptado')
  ORDER BY (t.estado = 'solicitado') DESC, t.creado_en DESC LIMIT 200;
END $$;

-- La clínica destino acepta o rechaza. Al aceptar recibe el historial completo (consentimiento permanente del
-- propietario, revocable). En un traslado, la clínica de origen deja de atenderla: conserva lo que registró, sin
-- agregar registros nuevos, y se cancelan sus recordatorios pendientes para que la familia no reciba avisos dobles.
CREATE OR REPLACE FUNCTION kv.traspaso_resolver(p_id uuid, p_aceptar boolean, p_nota text)
RETURNS TABLE (mascota_id uuid, mascota text, telefono text, clinica text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE t kv.traspasos;
BEGIN
  IF kv.ctx_rol() NOT IN ('admin_clinica', 'veterinario', 'recepcion') OR NOT kv.puede_escribir() THEN
    RAISE EXCEPTION 'KV011: sólo administración, veterinaria o recepción' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO t FROM kv.traspasos tr WHERE tr.id = p_id AND tr.destino_id = kv.ctx_clinica() FOR UPDATE;
  IF NOT FOUND OR t.estado <> 'solicitado' THEN RAISE EXCEPTION 'KV053: solicitud no encontrada o ya resuelta' USING ERRCODE = 'P0001'; END IF;
  UPDATE kv.traspasos SET estado = CASE WHEN p_aceptar THEN 'aceptado' ELSE 'rechazado' END, resuelto_en = now(),
         resuelto_por = kv.ctx_usuario(), nota_clinica = nullif(left(trim(p_nota), 500), '') WHERE id = p_id;
  IF p_aceptar THEN
    PERFORM kv.vincular_paciente(t.destino_id, t.mascota_id);
    UPDATE kv.consentimientos c SET revocado_en = now()
    WHERE c.mascota_id = t.mascota_id AND c.clinica_id = t.destino_id AND c.revocado_en IS NULL;   -- reemplaza permisos temporales
    INSERT INTO kv.consentimientos (mascota_id, clinica_id, alcance, vigente_hasta)
    VALUES (t.mascota_id, t.destino_id, 'atencion', NULL), (t.mascota_id, t.destino_id, 'historial', NULL);
    IF t.modo = 'trasladar' THEN
      UPDATE kv.consentimientos c SET revocado_en = now() WHERE c.mascota_id = t.mascota_id AND c.clinica_id = t.origen_id AND c.revocado_en IS NULL;
      UPDATE kv.pacientes_clinica pc SET estado = 'trasladado', trasladado_en = now(), trasladado_a = t.destino_id
      WHERE pc.mascota_id = t.mascota_id AND pc.clinica_id = t.origen_id;
      UPDATE kv.recordatorios r SET estado = 'cancelado' WHERE r.mascota_id = t.mascota_id AND r.clinica_id = t.origen_id AND r.estado = 'programado';
    END IF;
  END IF;
  INSERT INTO kv.auditoria (clinica_id, usuario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (t.destino_id, kv.ctx_usuario(), kv.ctx_rol(), CASE WHEN p_aceptar THEN 'aceptar' ELSE 'rechazar' END, 'traspaso', p_id::text,
          jsonb_build_object('modo', t.modo, 'mascota', t.mascota_id));
  RETURN QUERY SELECT m.id, m.nombre, p.telefono, c.nombre FROM kv.mascotas m JOIN kv.propietarios p ON p.id = m.propietario_id, kv.clinicas c
               WHERE m.id = t.mascota_id AND c.id = t.destino_id;
END $$;

-- ---------------------------------------------------------------- seguros externos y reclamos
CREATE TABLE kv.polizas (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mascota_id          uuid NOT NULL REFERENCES kv.mascotas(id),
  propietario_id      uuid NOT NULL REFERENCES kv.propietarios(id) DEFAULT kv.ctx_propietario(),
  aseguradora         text NOT NULL CHECK (length(aseguradora) BETWEEN 2 AND 120),
  numero              text NOT NULL CHECK (length(numero) BETWEEN 2 AND 60),
  tipo                text NOT NULL CHECK (tipo IN ('viaje', 'salud', 'accidentes')),
  coberturas          text[] NOT NULL DEFAULT '{}',
  tope_centavos       bigint NOT NULL CHECK (tope_centavos > 0),
  deducible_centavos  bigint NOT NULL DEFAULT 0 CHECK (deducible_centavos >= 0),
  vigente_desde       date NOT NULL,
  vigente_hasta       date NOT NULL,
  departamentos       text[] NOT NULL DEFAULT '{}',    -- vacío = todo el país
  telefono_asistencia text,
  activa              boolean NOT NULL DEFAULT true,
  creado_en           timestamptz NOT NULL DEFAULT now(),
  CHECK (vigente_hasta >= vigente_desde),
  CHECK (departamentos <@ ARRAY['La Paz', 'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosí', 'Chuquisaca', 'Tarija', 'Beni', 'Pando']::text[])
);
CREATE INDEX ON kv.polizas (mascota_id);

CREATE TABLE kv.reclamos (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poliza_id      uuid NOT NULL REFERENCES kv.polizas(id),
  clinica_id     uuid NOT NULL REFERENCES kv.clinicas(id),
  mascota_id     uuid NOT NULL REFERENCES kv.mascotas(id),
  orden_id       uuid REFERENCES kv.ordenes(id),
  descripcion    text NOT NULL CHECK (length(descripcion) BETWEEN 3 AND 500),
  monto_centavos bigint NOT NULL CHECK (monto_centavos > 0),
  estado         text NOT NULL DEFAULT 'presentado' CHECK (estado IN ('presentado', 'autorizado', 'rechazado', 'pagado')),
  autorizacion   text,
  nota           text,
  creado_por     uuid REFERENCES kv.usuarios(id),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON kv.reclamos (clinica_id, estado);
CREATE INDEX ON kv.reclamos (poliza_id);

GRANT SELECT, INSERT ON kv.polizas TO kuravet_app;
GRANT UPDATE (activa) ON kv.polizas TO kuravet_app;
GRANT SELECT ON kv.reclamos TO kuravet_app;
ALTER TABLE kv.polizas ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.reclamos ENABLE ROW LEVEL SECURITY;
CREATE POLICY polizas_ver ON kv.polizas FOR SELECT TO kuravet_app
  USING (propietario_id = (SELECT kv.ctx_propietario())
         OR ((SELECT kv.es_staff_clinica() OR kv.ve_clinico())
             AND (mascota_id IN (SELECT kv.ids_mascotas_clinica()) OR mascota_id IN (SELECT kv.ids_mascotas_historial()))));
CREATE POLICY polizas_alta ON kv.polizas FOR INSERT TO kuravet_app
  WITH CHECK (propietario_id = kv.ctx_propietario() AND kv.es_mi_mascota(mascota_id));
CREATE POLICY polizas_cambio ON kv.polizas FOR UPDATE TO kuravet_app
  USING (propietario_id = kv.ctx_propietario()) WITH CHECK (propietario_id = kv.ctx_propietario());
CREATE POLICY reclamos_ver ON kv.reclamos FOR SELECT TO kuravet_app
  USING ((clinica_id = (SELECT kv.ctx_clinica()) AND (SELECT kv.es_staff_clinica() OR kv.ve_clinico()))
         OR poliza_id IN (SELECT p.id FROM kv.polizas p WHERE p.propietario_id = (SELECT kv.ctx_propietario())));

-- ¿Cubre la póliza una atención en la clínica del contexto, hoy? (vigencia, estado y departamento)
CREATE OR REPLACE FUNCTION kv.poliza_cobertura(p_poliza uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE p kv.polizas; v_dep text; v_hoy date := (now() AT TIME ZONE 'America/La_Paz')::date; v_usado bigint; v_motivos text[] := '{}';
BEGIN
  SELECT * INTO p FROM kv.polizas WHERE id = p_poliza;
  IF NOT FOUND THEN RAISE EXCEPTION 'KV064: póliza no encontrada' USING ERRCODE = 'P0001'; END IF;
  IF kv.ctx_propietario() IS NULL AND NOT (kv.es_staff_clinica() AND (kv.clinica_atiende(p.mascota_id) OR kv.clinica_ve_historial(p.mascota_id))) THEN
    RAISE EXCEPTION 'KV064: póliza no encontrada' USING ERRCODE = 'P0001'; END IF;
  IF kv.ctx_propietario() IS NOT NULL AND p.propietario_id <> kv.ctx_propietario() THEN RAISE EXCEPTION 'KV064: póliza no encontrada' USING ERRCODE = 'P0001'; END IF;
  SELECT departamento INTO v_dep FROM kv.clinicas WHERE id = kv.ctx_clinica();
  SELECT coalesce(sum(monto_centavos), 0) INTO v_usado FROM kv.reclamos WHERE poliza_id = p.id AND estado IN ('autorizado', 'pagado');
  IF NOT p.activa THEN v_motivos := array_append(v_motivos, 'La póliza fue dada de baja por el titular'); END IF;
  IF v_hoy < p.vigente_desde OR v_hoy > p.vigente_hasta THEN v_motivos := array_append(v_motivos, format('Fuera de vigencia (%s a %s)', p.vigente_desde, p.vigente_hasta)); END IF;
  IF cardinality(p.departamentos) > 0 AND (v_dep IS NULL OR NOT v_dep = ANY (p.departamentos)) THEN
    v_motivos := array_append(v_motivos, format('No cubre atenciones en %s', coalesce(v_dep, 'el departamento de la clínica (sin registrar)'))); END IF;
  IF v_usado >= p.tope_centavos THEN v_motivos := array_append(v_motivos, 'Tope de cobertura agotado'); END IF;
  RETURN jsonb_build_object('cubre', cardinality(v_motivos) = 0, 'motivos', to_jsonb(v_motivos), 'departamento', v_dep,
                            'disponible_centavos', greatest(0, p.tope_centavos - v_usado), 'deducible_centavos', p.deducible_centavos);
END $$;

CREATE OR REPLACE FUNCTION kv.reclamo_crear(p_poliza uuid, p_descripcion text, p_monto bigint, p_orden uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE v_id uuid := gen_random_uuid(); cob jsonb; p kv.polizas;
BEGIN
  IF NOT kv.es_staff_clinica() OR NOT kv.puede_escribir() THEN RAISE EXCEPTION 'KV011: sólo personal de una clínica' USING ERRCODE = 'P0001'; END IF;
  cob := kv.poliza_cobertura(p_poliza);
  SELECT * INTO p FROM kv.polizas WHERE id = p_poliza;
  IF NOT (cob->>'cubre')::boolean THEN RAISE EXCEPTION 'KV060: la póliza no cubre esta atención: %', cob->'motivos'->>0 USING ERRCODE = 'P0001'; END IF;
  IF p_monto > (cob->>'disponible_centavos')::bigint THEN RAISE EXCEPTION 'KV062: el monto supera el saldo disponible de la póliza' USING ERRCODE = 'P0001'; END IF;
  IF p_orden IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kv.ordenes WHERE id = p_orden AND clinica_id = kv.ctx_clinica() AND mascota_id = p.mascota_id) THEN
    RAISE EXCEPTION 'KV064: la atención indicada no corresponde' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO kv.reclamos (id, poliza_id, clinica_id, mascota_id, orden_id, descripcion, monto_centavos, creado_por)
  VALUES (v_id, p_poliza, kv.ctx_clinica(), p.mascota_id, p_orden, trim(p_descripcion), p_monto, kv.ctx_usuario());
  INSERT INTO kv.auditoria (clinica_id, usuario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (kv.ctx_clinica(), kv.ctx_usuario(), kv.ctx_rol(), 'crear', 'reclamo', v_id::text, jsonb_build_object('monto_centavos', p_monto));
  RETURN v_id;
END $$;

-- La aseguradora responde fuera de PetVida; la clínica registra su respuesta (autorización obligatoria).
CREATE OR REPLACE FUNCTION kv.reclamo_estado(p_id uuid, p_estado text, p_autorizacion text, p_nota text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE r kv.reclamos; v_tope bigint; v_usado bigint;
BEGIN
  IF kv.ctx_rol() NOT IN ('admin_clinica', 'recepcion', 'finanzas') OR NOT kv.puede_escribir() THEN
    RAISE EXCEPTION 'KV011: sólo administración, recepción o finanzas' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO r FROM kv.reclamos WHERE id = p_id AND clinica_id = kv.ctx_clinica() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'KV064: reclamo no encontrado' USING ERRCODE = 'P0001'; END IF;
  IF (r.estado, p_estado) NOT IN (('presentado', 'autorizado'), ('presentado', 'rechazado'), ('autorizado', 'pagado')) THEN
    RAISE EXCEPTION 'KV065: paso no permitido: % -> %', r.estado, p_estado USING ERRCODE = 'P0001'; END IF;
  IF p_estado = 'autorizado' THEN
    IF coalesce(length(trim(p_autorizacion)), 0) < 3 THEN RAISE EXCEPTION 'KV063: registre el número de autorización de la aseguradora' USING ERRCODE = 'P0001'; END IF;
    SELECT tope_centavos INTO v_tope FROM kv.polizas WHERE id = r.poliza_id FOR UPDATE;
    SELECT coalesce(sum(monto_centavos), 0) INTO v_usado FROM kv.reclamos WHERE poliza_id = r.poliza_id AND estado IN ('autorizado', 'pagado');
    IF v_usado + r.monto_centavos > v_tope THEN RAISE EXCEPTION 'KV062: el monto supera el saldo disponible de la póliza' USING ERRCODE = 'P0001'; END IF;
  END IF;
  UPDATE kv.reclamos SET estado = p_estado, autorizacion = coalesce(nullif(trim(p_autorizacion), ''), autorizacion),
         nota = coalesce(nullif(trim(p_nota), ''), nota), actualizado_en = now() WHERE id = p_id;
  INSERT INTO kv.auditoria (clinica_id, usuario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (r.clinica_id, kv.ctx_usuario(), kv.ctx_rol(), 'estado_' || p_estado, 'reclamo', p_id::text, jsonb_build_object('autorizacion', p_autorizacion));
END $$;

-- ---------------------------------------------------------------- consejos para las familias
CREATE TABLE kv.consejos (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),   -- NULL = biblioteca PetVida
  categoria  text NOT NULL CHECK (categoria IN ('alimentacion', 'cuidado', 'recreacion', 'salud')),
  especie    text CHECK (especie IN ('canino', 'felino', 'ave', 'conejo', 'otro')),
  etapa      text CHECK (etapa IN ('cachorro', 'adulto', 'senior')),
  titulo     text NOT NULL CHECK (length(titulo) BETWEEN 3 AND 120),
  texto      text NOT NULL CHECK (length(texto) BETWEEN 10 AND 1200),
  activo     boolean NOT NULL DEFAULT true,
  creado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE kv.consejos_enviados (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consejo_id     uuid NOT NULL REFERENCES kv.consejos(id),
  clinica_id     uuid NOT NULL REFERENCES kv.clinicas(id),
  mascota_id     uuid NOT NULL REFERENCES kv.mascotas(id),
  propietario_id uuid NOT NULL REFERENCES kv.propietarios(id),
  nota           text,
  enviado_por    uuid REFERENCES kv.usuarios(id),
  enviado_en     timestamptz NOT NULL DEFAULT now(),
  leido_en       timestamptz,
  util           boolean
);
CREATE INDEX ON kv.consejos_enviados (propietario_id, enviado_en DESC);
CREATE INDEX ON kv.consejos_enviados (clinica_id, enviado_en DESC);

GRANT SELECT, INSERT ON kv.consejos TO kuravet_app;
GRANT UPDATE (activo) ON kv.consejos TO kuravet_app;
GRANT SELECT ON kv.consejos_enviados TO kuravet_app;
ALTER TABLE kv.consejos ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.consejos_enviados ENABLE ROW LEVEL SECURITY;
CREATE POLICY consejos_ver ON kv.consejos FOR SELECT TO kuravet_app
  USING (clinica_id IS NULL OR clinica_id = (SELECT kv.ctx_clinica()) OR clinica_id IN (SELECT kv.ids_clinicas_de_mis_mascotas()));
CREATE POLICY consejos_alta ON kv.consejos FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('admin_clinica', 'veterinario') AND kv.puede_escribir());
CREATE POLICY consejos_cambio ON kv.consejos FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() IN ('admin_clinica', 'veterinario') AND kv.puede_escribir())
  WITH CHECK (clinica_id = kv.ctx_clinica());
CREATE POLICY enviados_ver ON kv.consejos_enviados FOR SELECT TO kuravet_app
  USING ((clinica_id = (SELECT kv.ctx_clinica()) AND (SELECT kv.es_staff_clinica())) OR propietario_id = (SELECT kv.ctx_propietario()));

-- Envía un consejo a mascotas elegidas, o a todos los pacientes activos (de una especie). No repite el mismo consejo
-- a la misma mascota en 30 días. Devuelve a quién avisar: el SMS de un envío masivo sólo va a quien acepta campañas.
CREATE OR REPLACE FUNCTION kv.consejos_enviar(p_consejo uuid, p_mascotas uuid[], p_especie text, p_nota text)
RETURNS TABLE (telefono text, propietario text, mascota text, sms boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE c kv.consejos; v_masivo boolean := p_mascotas IS NULL;
BEGIN
  IF kv.ctx_rol() NOT IN ('admin_clinica', 'veterinario', 'recepcion') OR NOT kv.puede_escribir() THEN
    RAISE EXCEPTION 'KV011: sin permiso para enviar consejos' USING ERRCODE = 'P0001'; END IF;
  SELECT * INTO c FROM kv.consejos WHERE id = p_consejo AND activo AND (clinica_id IS NULL OR clinica_id = kv.ctx_clinica());
  IF NOT FOUND THEN RAISE EXCEPTION 'KV080: consejo no disponible' USING ERRCODE = 'P0001'; END IF;
  RETURN QUERY
  WITH destino AS (
    SELECT m.id AS mid, m.nombre, p.id AS pid, p.nombre AS pnom, p.telefono AS tel, p.acepta_promociones
    FROM kv.pacientes_clinica pc JOIN kv.mascotas m ON m.id = pc.mascota_id JOIN kv.propietarios p ON p.id = m.propietario_id
    WHERE pc.clinica_id = kv.ctx_clinica() AND pc.estado = 'activo'
      AND (p_mascotas IS NULL OR m.id = ANY (p_mascotas))
      AND (p_especie IS NULL OR m.especie = p_especie)
      AND NOT EXISTS (SELECT 1 FROM kv.consejos_enviados e WHERE e.consejo_id = p_consejo AND e.mascota_id = m.id AND e.enviado_en > now() - interval '30 days')
    LIMIT 500),
  ins AS (
    INSERT INTO kv.consejos_enviados (consejo_id, clinica_id, mascota_id, propietario_id, nota, enviado_por)
    SELECT p_consejo, kv.ctx_clinica(), d.mid, d.pid, nullif(left(trim(p_nota), 300), ''), kv.ctx_usuario() FROM destino d
    RETURNING consejos_enviados.mascota_id)
  SELECT d.tel, d.pnom, d.nombre, (NOT v_masivo OR d.acepta_promociones) FROM destino d WHERE d.mid IN (SELECT ins.mascota_id FROM ins);
  INSERT INTO kv.auditoria (clinica_id, usuario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (kv.ctx_clinica(), kv.ctx_usuario(), kv.ctx_rol(), 'enviar', 'consejo', p_consejo::text, jsonb_build_object('masivo', v_masivo, 'especie', p_especie));
END $$;

CREATE OR REPLACE FUNCTION kv.app_consejo_leido(p_id uuid, p_util boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  UPDATE kv.consejos_enviados SET leido_en = coalesce(leido_en, now()), util = coalesce(p_util, util)
  WHERE id = p_id AND propietario_id = kv.ctx_propietario();
  IF NOT FOUND THEN RAISE EXCEPTION 'KV080: consejo no encontrado' USING ERRCODE = 'P0001'; END IF;
END $$;

-- Biblioteca PetVida (revisada por médicos veterinarios antes de producción; la clínica puede sumar los suyos).
INSERT INTO kv.consejos (clinica_id, categoria, especie, etapa, titulo, texto) VALUES
  (NULL, 'alimentacion', 'canino', NULL, 'Alimentos que su perro nunca debe comer',
   'Chocolate, uvas y pasas, cebolla, ajo, xilitol (chicles y dulces sin azúcar), alcohol y huesos cocidos pueden intoxicarlo o lastimarlo. Si come alguno, llame a su veterinaria aunque todavía no tenga síntomas.'),
  (NULL, 'alimentacion', 'felino', NULL, 'La leche no es para gatos adultos',
   'La mayoría de los gatos adultos no digiere bien la lactosa: la leche de vaca suele causarles diarrea. Ofrézcale agua fresca todos los días, mejor en un bebedero alejado de su comida y de su arenero.'),
  (NULL, 'alimentacion', NULL, NULL, 'Agua fresca, siempre',
   'Cambie el agua al menos dos veces al día y lave el recipiente. En días de calor ponga un segundo bebedero a la sombra y, si sale de paseo o de viaje, lleve agua para su mascota.'),
  (NULL, 'alimentacion', 'canino', 'cachorro', 'Las comidas del cachorro',
   'Los cachorros comen porciones pequeñas de alimento para cachorros, tres o cuatro veces al día. Cuándo pasar a dos comidas depende del tamaño de la raza: consúltelo en su control. Cambie de alimento de a poco, mezclándolo durante unos siete días.'),
  (NULL, 'alimentacion', NULL, 'senior', 'Mascotas mayores, dieta a medida',
   'Con la edad cambian sus necesidades: suelen moverse menos y subir de peso, o al contrario perder masa muscular. Pida en su control que le indiquen el alimento y la porción adecuados, y pésela cada mes.'),
  (NULL, 'alimentacion', 'conejo', NULL, 'Heno sin límite para su conejo',
   'El heno de buena calidad debe ser la base de su dieta y estar siempre disponible: desgasta sus dientes, que crecen toda la vida, y cuida su digestión. Complemente con hojas verdes y poca cantidad de alimento balanceado.'),
  (NULL, 'salud', 'felino', NULL, 'Lirios y azucenas: peligro para gatos',
   'Todas las partes del lirio y la azucena —incluso el polen o el agua del florero— pueden causar una falla renal grave en los gatos. Si su gato tuvo contacto con ellos, llévelo a la veterinaria de inmediato.'),
  (NULL, 'salud', NULL, NULL, 'Señales de golpe de calor',
   'Jadeo intenso, babeo, encías muy rojas, tambaleo o decaimiento. Llévelo a la sombra, mójelo con agua fresca (no helada) y vaya a la veterinaria. Nunca lo deje dentro de un auto cerrado, ni por unos minutos.'),
  (NULL, 'cuidado', 'canino', NULL, 'Paseos sin quemarse las patitas',
   'Si el asfalto le quema el dorso de la mano en siete segundos, también quema sus almohadillas. En temporada de calor pasee temprano en la mañana o al atardecer, y prefiera el pasto o la tierra.'),
  (NULL, 'cuidado', NULL, NULL, 'Sonrisa sana: cepillado dental',
   'Cepíllele los dientes varias veces por semana con un cepillo suave y pasta para mascotas (nunca pasta para personas). El sarro causa mal aliento, dolor e infecciones; en cada control pida que revisen su boca.'),
  (NULL, 'cuidado', 'felino', NULL, 'Arenero limpio, gato feliz',
   'Retire los desechos todos los días y lave el arenero cada semana con agua y jabón suave. Lo ideal es un arenero por gato y uno adicional, en un lugar tranquilo y lejos de su comida.'),
  (NULL, 'cuidado', NULL, NULL, 'Antiparasitarios al día',
   'Las pulgas, garrapatas y parásitos internos transmiten enfermedades a su mascota y a su familia. Siga el calendario de desparasitación que le indique su veterinaria y anótelo en PetVida.'),
  (NULL, 'cuidado', NULL, NULL, 'Placa y microchip: para que siempre vuelva a casa',
   'Use un collar con placa y su número de celular, y pida en la clínica que lean o coloquen un microchip. Si se pierde, la veterinaria que lo encuentre podrá contactarle.'),
  (NULL, 'cuidado', NULL, NULL, 'Antes de viajar con su mascota',
   'Lleve su carnet de vacunas, una transportadora ventilada, agua y su alimento habitual. Registre su seguro de viaje en PetVida y revise en la app qué clínicas atienden emergencias 24 horas en el departamento al que viaja.'),
  (NULL, 'recreacion', 'canino', NULL, 'Juegos de olfato en casa',
   'Esconda premios en distintos rincones o use una alfombra olfativa. Diez minutos olfateando cansan tanto como un paseo y ayudan a bajar la ansiedad, sobre todo en días de lluvia.'),
  (NULL, 'recreacion', 'felino', NULL, 'Jugar a cazar',
   'Dos o tres sesiones cortas al día con una caña o una pelotita imitan la caza. Termine dejándole "atrapar" el juguete y ofrézcale su comida: así se relaja y duerme mejor.'),
  (NULL, 'recreacion', 'felino', NULL, 'Rascadores y alturas',
   'Los gatos necesitan rascar y mirar desde lo alto. Un rascador estable cerca de donde duerme y una repisa junto a la ventana protegen sus muebles y le dan seguridad.'),
  (NULL, 'recreacion', 'canino', 'senior', 'Ejercicio suave para perros mayores',
   'Prefiera paseos más cortos y frecuentes, sobre superficies blandas, y evite saltos y escaleras. Si nota rigidez o que se cansa antes, coménteselo a su veterinaria.');

-- ---------------------------------------------------------------- panel con los nuevos servicios
CREATE OR REPLACE FUNCTION kv.panel_clinica() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE
  cl uuid := kv.ctx_clinica();
  mes timestamptz := date_trunc('month', now() AT TIME ZONE 'America/La_Paz') AT TIME ZONE 'America/La_Paz';
  hoy timestamptz := date_trunc('day', now() AT TIME ZONE 'America/La_Paz') AT TIME ZONE 'America/La_Paz';
BEGIN
  IF cl IS NULL OR NOT (kv.es_staff_clinica() OR kv.ve_clinico()) THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'citas_hoy', (SELECT count(*) FROM citas WHERE clinica_id = cl AND inicio >= hoy AND inicio < hoy + interval '1 day' AND estado NOT IN ('cancelada')),
    'citas_confirmadas_hoy', (SELECT count(*) FROM citas WHERE clinica_id = cl AND inicio >= hoy AND inicio < hoy + interval '1 day' AND estado IN ('confirmada', 'en_sala', 'atendida')),
    'pacientes', (SELECT count(*) FROM pacientes_clinica WHERE clinica_id = cl AND estado = 'activo'),
    'pacientes_semana', (SELECT count(*) FROM pacientes_clinica WHERE clinica_id = cl AND creado_en >= now() - interval '7 days'),
    'nuevos_mes', (SELECT count(*) FROM pacientes_clinica WHERE clinica_id = cl AND creado_en >= mes),
    'nuevos_mes_anterior', (SELECT count(*) FROM pacientes_clinica WHERE clinica_id = cl AND creado_en >= mes - interval '1 month' AND creado_en < mes),
    'ingresos_mes', CASE WHEN kv.ctx_rol() IN ('admin_clinica', 'finanzas', 'recepcion') THEN
        (SELECT coalesce(sum(monto_centavos), 0) FROM pagos WHERE clinica_id = cl AND estado IN ('confirmado', 'conciliado') AND creado_en >= mes) END,
    'ingresos_mes_anterior', CASE WHEN kv.ctx_rol() IN ('admin_clinica', 'finanzas', 'recepcion') THEN
        (SELECT coalesce(sum(monto_centavos), 0) FROM pagos WHERE clinica_id = cl AND estado IN ('confirmado', 'conciliado') AND creado_en >= mes - interval '1 month' AND creado_en < mes) END,
    'atendidos_por_mes', (SELECT coalesce(jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'), 'n', (
        SELECT count(*) FROM actos_clinicos a WHERE a.clinica_id = cl AND a.firmado_en IS NOT NULL
          AND a.creado_en >= m AND a.creado_en < m + interval '1 month')) ORDER BY m), '[]')
      FROM generate_series(mes - interval '7 months', mes, interval '1 month') m),
    'servicios_90d', jsonb_build_object(
      'Consultas', (SELECT count(*) FROM actos_clinicos WHERE clinica_id = cl AND tipo IN ('consulta', 'control') AND creado_en > now() - interval '90 days'),
      'Vacunas', (SELECT count(*) FROM vacunaciones WHERE clinica_id = cl AND creado_en > now() - interval '90 days'),
      'Laboratorio', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'analisis' AND estado NOT IN ('pendiente_pago', 'cancelada') AND creado_en > now() - interval '90 days'),
      'Cirugías', (SELECT count(*) FROM actos_clinicos WHERE clinica_id = cl AND tipo = 'cirugia' AND creado_en > now() - interval '90 days'),
      'Teleconsultas', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'teleconsulta' AND estado NOT IN ('pendiente_pago', 'cancelada') AND creado_en > now() - interval '90 days'),
      'Tienda', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'producto' AND estado NOT IN ('pendiente_pago', 'cancelada') AND creado_en > now() - interval '90 days'),
      'Hospedaje y paseos', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo IN ('hospedaje', 'paseo', 'transporte') AND estado NOT IN ('pendiente_pago', 'cancelada') AND creado_en > now() - interval '90 days'),
      'Urgencias', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo IN ('emergencia', 'ambulancia') AND estado <> 'cancelada' AND creado_en > now() - interval '90 days'),
      'A domicilio', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'domicilio' AND estado NOT IN ('pendiente_pago', 'cancelada') AND creado_en > now() - interval '90 days')),
    'mas_vendidos', (SELECT coalesce(jsonb_agg(x ORDER BY x.cantidad DESC), '[]') FROM (
        SELECT i.nombre, sum(i.cantidad)::int AS cantidad FROM orden_items i JOIN ordenes o ON o.id = i.orden_id
        WHERE o.clinica_id = cl AND o.tipo = 'producto' AND o.estado NOT IN ('pendiente_pago', 'cancelada')
        GROUP BY i.nombre ORDER BY 2 DESC LIMIT 5) x),
    'ultimos_atendidos', (SELECT coalesce(jsonb_agg(x ORDER BY x.en DESC), '[]') FROM (
        SELECT m.id AS mascota_id, m.nombre, m.especie, a.tipo, a.firmado_en AS en FROM actos_clinicos a JOIN mascotas m ON m.id = a.mascota_id
        WHERE a.clinica_id = cl AND a.firmado_en IS NOT NULL ORDER BY a.firmado_en DESC LIMIT 5) x),
    'planes_activos', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'plan' AND estado = 'activa' AND fin > now()),
    'tratamientos_activos', (SELECT count(*) FROM tratamientos WHERE clinica_id = cl AND estado = 'activo'),
    'pendientes', jsonb_build_object(
      'emergencias', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo IN ('emergencia', 'ambulancia')
                       AND estado IN ('alerta', 'recibida', 'en_atencion', 'solicitada', 'asignada', 'en_camino', 'en_sitio', 'trasladando')),
      'domicilio', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'domicilio' AND estado = 'por_confirmar'),
      'tratamientos', (SELECT count(*) FROM tratamiento_dosis d JOIN tratamientos t ON t.id = d.tratamiento_id
                       WHERE t.clinica_id = cl AND t.estado = 'activo' AND d.estado = 'programada' AND d.lugar <> 'casa'
                         AND d.programada_para < hoy + interval '1 day'),
      'traspasos', (SELECT count(*) FROM traspasos WHERE destino_id = cl AND estado = 'solicitado'),
      'teleconsultas', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'teleconsulta' AND estado = 'confirmada'),
      'laboratorio', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'analisis' AND estado IN ('solicitado', 'muestra_tomada', 'en_proceso')),
      'pedidos', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'producto' AND estado IN ('pagado', 'preparando', 'en_camino', 'listo_retiro')),
      'reservas', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo IN ('hospedaje', 'paseo', 'transporte') AND estado = 'por_confirmar')));
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA kv FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA kv TO kuravet_app;
