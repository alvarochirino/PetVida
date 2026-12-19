-- PetVida (Kuravet) · servicios que el propietario contrata y paga desde la app:
-- teleconsulta, planes de bienestar, laboratorio, tienda con delivery y hospedaje/paseos/transporte.
--
-- Modelo: cada clínica publica su CATÁLOGO; el propietario crea una ORDEN (con sus ítems) y un PAGO en
-- línea que nace pendiente. La orden sólo se activa cuando el banco o la pasarela confirma el pago con su
-- aviso firmado (misma regla que el cobro QR). Precios, stock y estados los controla la base, no la app.

-- ---------------------------------------------------------------- pagos en línea
ALTER TABLE kv.pagos DROP CONSTRAINT pagos_medio_check;
ALTER TABLE kv.pagos ADD CONSTRAINT pagos_medio_check CHECK (medio IN ('qr', 'efectivo', 'tarjeta', 'billetera', 'transferencia'));
ALTER TABLE kv.pagos ADD COLUMN origen text NOT NULL DEFAULT 'caja' CHECK (origen IN ('caja', 'app'));

-- Un pago hecho desde la app (tarjeta, QR, billetera o transferencia) nace pendiente y sólo se confirma
-- con el aviso verificado del proveedor; en caja, efectivo y tarjeta (POS) pueden registrarse confirmados.
CREATE OR REPLACE FUNCTION kv.trg_pago_estado() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  permitido boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'pendiente' AND (NEW.origen = 'app' OR NOT (NEW.medio IN ('efectivo', 'tarjeta') AND NEW.estado = 'confirmado')) THEN
      RAISE EXCEPTION 'KV005: un pago en línea o QR nace pendiente' USING ERRCODE = 'P0001';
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
  IF NEW.estado = 'confirmado' AND (NEW.medio <> 'efectivo' OR NEW.origen = 'app') AND current_setting('kv.via', true) IS DISTINCT FROM 'webhook' THEN
    RAISE EXCEPTION 'KV007: este pago sólo se confirma con el aviso del proveedor' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.monto_centavos <> OLD.monto_centavos OR NEW.clinica_id <> OLD.clinica_id THEN
    RAISE EXCEPTION 'KV008: no se puede cambiar el monto ni la clínica de un pago' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;

-- ---------------------------------------------------------------- catálogo de la clínica
CREATE TABLE kv.catalogo (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id      uuid NOT NULL REFERENCES kv.clinicas(id) DEFAULT kv.ctx_clinica(),
  tipo            text NOT NULL CHECK (tipo IN ('teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte')),
  nombre          text NOT NULL CHECK (length(nombre) BETWEEN 2 AND 120),
  descripcion     text,
  categoria       text,                                 -- productos: alimentos, medicamentos, juguetes, higiene, accesorios
  precio_centavos bigint NOT NULL CHECK (precio_centavos > 0),
  periodo         text NOT NULL DEFAULT 'unico' CHECK (periodo IN ('unico', 'mensual', 'noche')),
  stock           int CHECK (stock IS NULL OR stock >= 0), -- sólo productos
  detalle         jsonb NOT NULL DEFAULT '{}',          -- coberturas y descuento del plan, muestra del análisis, parámetros
  activo          boolean NOT NULL DEFAULT true,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  CHECK ((tipo = 'producto') = (stock IS NOT NULL))
);
CREATE INDEX ON kv.catalogo (clinica_id, tipo);

-- ---------------------------------------------------------------- órdenes
CREATE TABLE kv.ordenes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id      uuid NOT NULL REFERENCES kv.clinicas(id),
  propietario_id  uuid NOT NULL REFERENCES kv.propietarios(id),
  mascota_id      uuid REFERENCES kv.mascotas(id),
  tipo            text NOT NULL CHECK (tipo IN ('teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte')),
  estado          text NOT NULL DEFAULT 'pendiente_pago',
  inicio          timestamptz,
  fin             timestamptz,
  entrega         text CHECK (entrega IN ('delivery', 'retiro')),
  direccion       text,
  nota            text,
  total_centavos  bigint NOT NULL CHECK (total_centavos > 0),
  datos           jsonb NOT NULL DEFAULT '{}',          -- sala de teleconsulta, personal asignado, reporte del servicio
  resultados      jsonb,                                -- laboratorio: [{parametro, valor, unidad, ref_min, ref_max}]
  validado_por    uuid REFERENCES kv.usuarios(id),
  validado_en     timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  CHECK (tipo = 'producto' OR mascota_id IS NOT NULL)
);
CREATE INDEX ON kv.ordenes (clinica_id, tipo, creado_en DESC);
CREATE INDEX ON kv.ordenes (propietario_id);
CREATE INDEX ON kv.ordenes (mascota_id);

CREATE TABLE kv.orden_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  orden_id        uuid NOT NULL REFERENCES kv.ordenes(id),
  catalogo_id     uuid NOT NULL REFERENCES kv.catalogo(id),
  nombre          text NOT NULL,
  cantidad        int NOT NULL CHECK (cantidad BETWEEN 1 AND 60),
  precio_centavos bigint NOT NULL CHECK (precio_centavos > 0)
);
CREATE INDEX ON kv.orden_items (orden_id);

ALTER TABLE kv.pagos ADD COLUMN orden_id uuid REFERENCES kv.ordenes(id);
CREATE INDEX ON kv.pagos (orden_id);

-- Flujo de cada servicio. El primer paso (salir de pendiente_pago hacia un estado activo) sólo lo da
-- el aviso verificado del pago.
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
    ELSE (p_de, p_a) IN (('pendiente_pago','por_confirmar'), ('por_confirmar','confirmada'), ('confirmada','en_curso'), ('en_curso','finalizada'),
                         ('pendiente_pago','cancelada'), ('por_confirmar','cancelada'), ('confirmada','cancelada'))
  END
$$;

CREATE OR REPLACE FUNCTION kv.trg_orden() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'KV001: las órdenes no se eliminan' USING ERRCODE = 'P0001'; END IF;
  IF NEW.tipo <> OLD.tipo OR NEW.clinica_id <> OLD.clinica_id OR NEW.propietario_id <> OLD.propietario_id
     OR NEW.mascota_id IS DISTINCT FROM OLD.mascota_id OR NEW.total_centavos <> OLD.total_centavos THEN
    RAISE EXCEPTION 'KV022: no se puede cambiar el tipo, la clínica, el cliente, la mascota ni el total de una orden' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.estado <> OLD.estado THEN
    IF NOT kv.orden_transicion(NEW.tipo, OLD.estado, NEW.estado) THEN
      RAISE EXCEPTION 'KV020: paso no permitido para %: % -> %', NEW.tipo, OLD.estado, NEW.estado USING ERRCODE = 'P0001';
    END IF;
    IF OLD.estado = 'pendiente_pago' AND NEW.estado <> 'cancelada' AND current_setting('kv.via', true) IS DISTINCT FROM 'webhook' THEN
      RAISE EXCEPTION 'KV021: la orden se activa sólo cuando el banco confirma el pago' USING ERRCODE = 'P0001';
    END IF;
    -- devolver el stock de un pedido cancelado antes de despacharse
    IF NEW.tipo = 'producto' AND NEW.estado = 'cancelada' THEN
      UPDATE kv.catalogo c SET stock = c.stock + i.cantidad FROM kv.orden_items i WHERE i.orden_id = NEW.id AND c.id = i.catalogo_id;
    END IF;
  END IF;
  IF NEW.resultados IS DISTINCT FROM OLD.resultados THEN
    IF NEW.tipo <> 'analisis' THEN RAISE EXCEPTION 'KV023: sólo los análisis llevan resultados' USING ERRCODE = 'P0001'; END IF;
    IF kv.ctx_rol() NOT IN ('veterinario', 'admin_clinica') THEN
      RAISE EXCEPTION 'KV023: sólo veterinarios o administración registran resultados' USING ERRCODE = 'P0001';
    END IF;
    IF OLD.estado = 'resultado_listo' THEN
      RAISE EXCEPTION 'KV024: resultados validados; no se modifican' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF NEW.estado = 'resultado_listo' AND OLD.estado <> 'resultado_listo' THEN
    IF NEW.resultados IS NULL OR jsonb_array_length(NEW.resultados) = 0 THEN
      RAISE EXCEPTION 'KV025: cargue los resultados antes de validarlos' USING ERRCODE = 'P0001';
    END IF;
    NEW.validado_por := kv.ctx_usuario(); NEW.validado_en := now();
  END IF;
  NEW.actualizado_en := now();
  RETURN NEW;
END $$;
CREATE TRIGGER orden_reglas BEFORE UPDATE OR DELETE ON kv.ordenes FOR EACH ROW EXECUTE FUNCTION kv.trg_orden();
CREATE TRIGGER orden_items_solo_agregar BEFORE UPDATE OR DELETE ON kv.orden_items FOR EACH ROW EXECUTE FUNCTION kv.trg_solo_agregar();

-- ---------------------------------------------------------------- permisos y políticas
GRANT SELECT, INSERT, UPDATE ON kv.catalogo TO kuravet_app;
GRANT SELECT, UPDATE ON kv.ordenes TO kuravet_app;      -- se crean sólo con kv.app_crear_orden
GRANT SELECT ON kv.orden_items TO kuravet_app;
ALTER TABLE kv.catalogo ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE kv.orden_items ENABLE ROW LEVEL SECURITY;

-- el catálogo lo ve el personal de la clínica y los propietarios cuyas mascotas atiende; lo edita la administración
CREATE POLICY catalogo_ver ON kv.catalogo FOR SELECT TO kuravet_app
  USING (clinica_id = (SELECT kv.ctx_clinica()) OR clinica_id IN (SELECT kv.ids_clinicas_de_mis_mascotas()));
CREATE POLICY catalogo_alta ON kv.catalogo FOR INSERT TO kuravet_app
  WITH CHECK (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica' AND kv.puede_escribir());
CREATE POLICY catalogo_cambio ON kv.catalogo FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.ctx_rol() = 'admin_clinica' AND kv.puede_escribir())
  WITH CHECK (clinica_id = kv.ctx_clinica());

CREATE POLICY ordenes_ver ON kv.ordenes FOR SELECT TO kuravet_app
  USING ((clinica_id = (SELECT kv.ctx_clinica()) AND (SELECT kv.es_staff_clinica() OR kv.ve_clinico()))
         OR propietario_id = (SELECT kv.ctx_propietario()));
CREATE POLICY ordenes_cambio ON kv.ordenes FOR UPDATE TO kuravet_app
  USING (clinica_id = kv.ctx_clinica() AND kv.es_staff_clinica() AND kv.puede_escribir())
  WITH CHECK (clinica_id = kv.ctx_clinica());
CREATE POLICY orden_items_ver ON kv.orden_items FOR SELECT TO kuravet_app
  USING (orden_id IN (SELECT id FROM kv.ordenes));

-- el propietario ve los pagos de sus propias órdenes
CREATE POLICY pagos_ver_propietario ON kv.pagos FOR SELECT TO kuravet_app
  USING (orden_id IN (SELECT o.id FROM kv.ordenes o WHERE o.propietario_id = (SELECT kv.ctx_propietario())));

-- ---------------------------------------------------------------- funciones de confianza
-- El propietario contrata un servicio: valida mascota, clínica, catálogo, fechas y stock; calcula el total
-- en el servidor y crea la orden con su pago pendiente.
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
  IF p_tipo NOT IN ('teleconsulta', 'plan', 'analisis', 'producto', 'hospedaje', 'paseo', 'transporte') THEN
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

  IF p_tipo IN ('teleconsulta', 'hospedaje', 'paseo', 'transporte') THEN
    IF v_inicio IS NULL OR v_inicio <= now() THEN RAISE EXCEPTION 'KV036: elija una fecha y hora futuras' USING ERRCODE = 'P0001'; END IF;
    IF p_tipo = 'hospedaje' THEN
      IF v_fin IS NULL OR v_fin <= v_inicio THEN RAISE EXCEPTION 'KV036: la salida debe ser posterior al ingreso' USING ERRCODE = 'P0001'; END IF;
      v_noches := greatest(1, (v_fin AT TIME ZONE 'America/La_Paz')::date - (v_inicio AT TIME ZONE 'America/La_Paz')::date);
      IF v_noches > 60 THEN RAISE EXCEPTION 'KV036: máximo 60 noches' USING ERRCODE = 'P0001'; END IF;
    ELSIF p_tipo = 'teleconsulta' THEN v_fin := v_inicio + interval '30 minutes';
    ELSE v_fin := v_inicio + interval '1 hour';
    END IF;
  ELSIF p_tipo = 'plan' THEN
    -- renovación anticipada: empieza cuando termina la afiliación vigente
    SELECT max(o.fin) INTO v_inicio FROM kv.ordenes o
      WHERE o.mascota_id = p_mascota AND o.tipo = 'plan' AND o.estado = 'activa' AND o.fin > now();
    v_inicio := coalesce(v_inicio, now()); v_fin := v_inicio + interval '1 month';
  ELSE v_inicio := NULL; v_fin := NULL;
  END IF;
  IF p_tipo = 'producto' THEN
    IF p_entrega NOT IN ('delivery', 'retiro') THEN RAISE EXCEPTION 'KV037: elija delivery o retiro en la clínica' USING ERRCODE = 'P0001'; END IF;
    IF p_entrega = 'delivery' AND coalesce(length(trim(p_direccion)), 0) < 5 THEN RAISE EXCEPTION 'KV037: indique la dirección de entrega' USING ERRCODE = 'P0001'; END IF;
  END IF;

  FOR it IN SELECT (e->>'catalogo_id')::uuid AS id, coalesce((e->>'cantidad')::int, 1) AS cantidad FROM jsonb_array_elements(p_items) e LOOP
    SELECT * INTO c FROM kv.catalogo WHERE id = it.id AND clinica_id = p_clinica AND tipo = p_tipo AND activo FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'KV034: un producto o servicio no está disponible' USING ERRCODE = 'P0001'; END IF;
    IF it.cantidad < 1 OR it.cantidad > 20 THEN RAISE EXCEPTION 'KV034: cantidad entre 1 y 20' USING ERRCODE = 'P0001'; END IF;
    IF p_tipo = 'producto' THEN
      IF c.stock < it.cantidad THEN RAISE EXCEPTION 'KV035: sin stock suficiente de %', c.nombre USING ERRCODE = 'P0001'; END IF;
      UPDATE kv.catalogo SET stock = stock - it.cantidad WHERE id = c.id;   -- reservado; vuelve si se cancela o vence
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
          CASE WHEN p_tipo = 'producto' THEN p_entrega END, CASE WHEN p_tipo = 'producto' AND p_entrega = 'delivery' THEN p_direccion END,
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

-- El propietario desiste antes de pagar.
CREATE OR REPLACE FUNCTION kv.app_cancelar_orden(p_orden uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE o kv.ordenes;
BEGIN
  SELECT * INTO o FROM kv.ordenes WHERE id = p_orden AND propietario_id = kv.ctx_propietario() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'KV026: orden no encontrada' USING ERRCODE = 'P0001'; END IF;
  IF o.estado <> 'pendiente_pago' THEN RAISE EXCEPTION 'KV026: la orden ya fue pagada; pida la cancelación a su clínica' USING ERRCODE = 'P0001'; END IF;
  UPDATE kv.ordenes SET estado = 'cancelada' WHERE id = p_orden;
  UPDATE kv.pagos SET estado = 'rechazado' WHERE orden_id = p_orden AND estado = 'pendiente';
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id)
  VALUES (o.clinica_id, NULL, o.propietario_id, 'propietario', 'cancelar', 'orden', p_orden::text);
END $$;

-- Activa la orden cuando el banco confirma el pago (se llama desde kv.webhook_confirmar_pago).
CREATE OR REPLACE FUNCTION kv.orden_pagada(p_orden uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE o kv.ordenes;
BEGIN
  SELECT * INTO o FROM kv.ordenes WHERE id = p_orden FOR UPDATE;
  IF NOT FOUND OR o.estado <> 'pendiente_pago' THEN RETURN; END IF;   -- cancelada entretanto: la clínica devuelve el dinero
  UPDATE kv.ordenes SET
    estado = CASE o.tipo WHEN 'teleconsulta' THEN 'confirmada' WHEN 'plan' THEN 'activa' WHEN 'analisis' THEN 'solicitado'
                         WHEN 'producto' THEN 'pagado' ELSE 'por_confirmar' END,
    inicio = CASE WHEN o.tipo = 'plan' AND o.inicio < now() THEN now() ELSE o.inicio END,
    fin = CASE WHEN o.tipo = 'plan' AND o.inicio < now() THEN now() + interval '1 month' ELSE o.fin END,
    datos = CASE WHEN o.tipo = 'teleconsulta' THEN o.datos || jsonb_build_object('sala', 'https://meet.jit.si/PetVida-' || encode(public.gen_random_bytes(12), 'hex'))
                 ELSE o.datos END
  WHERE id = p_orden;
END $$;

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
    IF r.orden_id IS NOT NULL THEN UPDATE kv.ordenes SET estado = 'cancelada' WHERE id = r.orden_id AND estado = 'pendiente_pago'; END IF;
    RETURN QUERY SELECT 'vencido'::text, r.clinica_id; RETURN;
  END IF;
  PERFORM set_config('kv.via', 'webhook', true);
  UPDATE kv.pagos SET estado = 'confirmado', referencia_proveedor = p_ref, confirmado_en = now() WHERE id = p_pago;
  IF r.orden_id IS NOT NULL THEN PERFORM kv.orden_pagada(r.orden_id); END IF;
  PERFORM set_config('kv.via', '', true);
  INSERT INTO kv.auditoria (clinica_id, usuario_id, propietario_id, rol, accion, entidad, entidad_id, detalle)
  VALUES (r.clinica_id, NULL, NULL, 'proveedor_pagos', 'confirmar', 'pago', p_pago::text, jsonb_build_object('referencia', p_ref, 'orden', r.orden_id));
  RETURN QUERY SELECT 'confirmado'::text, r.clinica_id;
END $$;

-- Los pagos vencidos cancelan su orden y devuelven el stock reservado.
CREATE OR REPLACE FUNCTION kv.pagos_vencer() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = kv, pg_temp AS $$
DECLARE n int;
BEGIN
  WITH v AS (UPDATE kv.pagos SET estado = 'vencido' WHERE estado = 'pendiente' AND vence_en < now() RETURNING orden_id),
       o AS (UPDATE kv.ordenes SET estado = 'cancelada' WHERE estado = 'pendiente_pago' AND id IN (SELECT orden_id FROM v WHERE orden_id IS NOT NULL) RETURNING 1)
  SELECT count(*) INTO n FROM v;
  RETURN n;
END $$;


-- Indicadores del panel de la clínica: sólo conteos y sumas de la clínica del contexto, para su personal.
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
    'pacientes', (SELECT count(*) FROM pacientes_clinica WHERE clinica_id = cl),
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
      'Hospedaje y paseos', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo IN ('hospedaje', 'paseo', 'transporte') AND estado NOT IN ('pendiente_pago', 'cancelada') AND creado_en > now() - interval '90 days')),
    'mas_vendidos', (SELECT coalesce(jsonb_agg(x ORDER BY x.cantidad DESC), '[]') FROM (
        SELECT i.nombre, sum(i.cantidad)::int AS cantidad FROM orden_items i JOIN ordenes o ON o.id = i.orden_id
        WHERE o.clinica_id = cl AND o.tipo = 'producto' AND o.estado NOT IN ('pendiente_pago', 'cancelada')
        GROUP BY i.nombre ORDER BY 2 DESC LIMIT 5) x),
    'ultimos_atendidos', (SELECT coalesce(jsonb_agg(x ORDER BY x.en DESC), '[]') FROM (
        SELECT m.id AS mascota_id, m.nombre, m.especie, a.tipo, a.firmado_en AS en FROM actos_clinicos a JOIN mascotas m ON m.id = a.mascota_id
        WHERE a.clinica_id = cl AND a.firmado_en IS NOT NULL ORDER BY a.firmado_en DESC LIMIT 5) x),
    'planes_activos', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'plan' AND estado = 'activa' AND fin > now()),
    'pendientes', jsonb_build_object(
      'teleconsultas', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'teleconsulta' AND estado = 'confirmada'),
      'laboratorio', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'analisis' AND estado IN ('solicitado', 'muestra_tomada', 'en_proceso')),
      'pedidos', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo = 'producto' AND estado IN ('pagado', 'preparando', 'en_camino', 'listo_retiro')),
      'reservas', (SELECT count(*) FROM ordenes WHERE clinica_id = cl AND tipo IN ('hospedaje', 'paseo', 'transporte') AND estado = 'por_confirmar')));
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA kv FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA kv TO kuravet_app;
