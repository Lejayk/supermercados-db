-- ============================================================================
-- Supermercados — esquema físico v1
-- Base de Datos 2026C
--
-- Este archivo es destructivo: recrea el esquema public completo.
-- Se aplica con: psql "$DATABASE_URL" -f db/01_schema.sql
-- ============================================================================

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

-- ---------------------------------------------------------------------------
-- Geografía
-- ---------------------------------------------------------------------------

CREATE TABLE region (
    id      smallserial PRIMARY KEY,
    nombre  varchar(60) NOT NULL UNIQUE
);

CREATE TABLE estado (
    id         smallserial PRIMARY KEY,
    id_region  smallint NOT NULL REFERENCES region (id) ON DELETE RESTRICT,
    nombre     varchar(60) NOT NULL,
    UNIQUE (id_region, nombre)
);

CREATE TABLE direccion (
    id          serial PRIMARY KEY,
    id_estado   smallint NOT NULL REFERENCES estado (id) ON DELETE RESTRICT,
    municipio   varchar(80) NOT NULL,
    parroquia   varchar(80),
    detalle     varchar(200) NOT NULL
);

CREATE INDEX idx_direccion_estado ON direccion (id_estado);

-- ---------------------------------------------------------------------------
-- Catálogos
-- ---------------------------------------------------------------------------

CREATE TABLE categoria (
    id      smallserial PRIMARY KEY,
    nombre  varchar(60) NOT NULL UNIQUE
);

CREATE TABLE impuesto (
    id      smallserial PRIMARY KEY,
    nombre  varchar(60) NOT NULL UNIQUE,
    tasa    numeric(5, 2) NOT NULL CHECK (tasa >= 0 AND tasa <= 100)
);

CREATE TABLE cargo (
    id      smallserial PRIMARY KEY,
    nombre  varchar(60) NOT NULL UNIQUE
);

CREATE TABLE metodo_pago (
    id      smallserial PRIMARY KEY,
    nombre  varchar(40) NOT NULL UNIQUE,
    activo  boolean NOT NULL DEFAULT true
);

-- ---------------------------------------------------------------------------
-- Sucursales, clientes y personal
-- ---------------------------------------------------------------------------

CREATE TABLE sucursal (
    id              smallserial PRIMARY KEY,
    codigo          varchar(10) NOT NULL UNIQUE,
    nombre          varchar(80) NOT NULL,
    id_direccion    integer NOT NULL UNIQUE REFERENCES direccion (id) ON DELETE RESTRICT,
    telefono        varchar(20),
    fecha_apertura  date NOT NULL,
    activa          boolean NOT NULL DEFAULT true
);

CREATE TABLE cliente (
    id              serial PRIMARY KEY,
    tipo_documento  char(1) NOT NULL CHECK (tipo_documento IN ('V', 'E', 'J', 'G')),
    documento       varchar(12) NOT NULL,
    nombre          varchar(120) NOT NULL,
    correo          varchar(160),
    id_direccion    integer REFERENCES direccion (id) ON DELETE SET NULL,
    creado_en       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tipo_documento, documento),
    CHECK (correo IS NULL OR correo ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
);

CREATE INDEX idx_cliente_direccion ON cliente (id_direccion);

CREATE TABLE cliente_telefono (
    id_cliente  integer NOT NULL REFERENCES cliente (id) ON DELETE CASCADE,
    telefono    varchar(20) NOT NULL,
    tipo        varchar(10) NOT NULL DEFAULT 'movil' CHECK (tipo IN ('movil', 'fijo', 'otro')),
    PRIMARY KEY (id_cliente, telefono)
);

CREATE TABLE empleado (
    id             serial PRIMARY KEY,
    cedula         varchar(10) NOT NULL UNIQUE,
    nombres        varchar(80) NOT NULL,
    apellidos      varchar(80) NOT NULL,
    id_sucursal    smallint NOT NULL REFERENCES sucursal (id) ON DELETE RESTRICT,
    id_cargo       smallint NOT NULL REFERENCES cargo (id) ON DELETE RESTRICT,
    fecha_ingreso  date NOT NULL,
    activo         boolean NOT NULL DEFAULT true,
    CHECK (cedula ~ '^[VE][0-9]{6,9}$')
);

CREATE INDEX idx_empleado_sucursal ON empleado (id_sucursal);
CREATE INDEX idx_empleado_cargo ON empleado (id_cargo);

CREATE TABLE horario (
    id           serial PRIMARY KEY,
    id_empleado  integer NOT NULL REFERENCES empleado (id) ON DELETE CASCADE,
    dia_semana   smallint NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
    hora_inicio  time NOT NULL,
    hora_fin     time NOT NULL,
    CHECK (hora_inicio < hora_fin),
    UNIQUE (id_empleado, dia_semana, hora_inicio)
);

CREATE INDEX idx_horario_empleado ON horario (id_empleado);

-- ---------------------------------------------------------------------------
-- Productos e inventario
-- ---------------------------------------------------------------------------

CREATE TABLE producto (
    id                serial PRIMARY KEY,
    codigo_barras     varchar(20) NOT NULL UNIQUE,
    nombre            varchar(120) NOT NULL,
    id_categoria      smallint NOT NULL REFERENCES categoria (id) ON DELETE RESTRICT,
    id_impuesto       smallint NOT NULL REFERENCES impuesto (id) ON DELETE RESTRICT,
    precio_unitario   numeric(12, 2) NOT NULL CHECK (precio_unitario >= 0),
    activo            boolean NOT NULL DEFAULT true
);

CREATE INDEX idx_producto_categoria ON producto (id_categoria);
CREATE INDEX idx_producto_impuesto ON producto (id_impuesto);

CREATE TABLE inventario (
    id_sucursal     smallint NOT NULL REFERENCES sucursal (id) ON DELETE CASCADE,
    id_producto     integer NOT NULL REFERENCES producto (id) ON DELETE CASCADE,
    stock_actual    integer NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo    integer NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
    ubicacion       varchar(40),
    actualizado_en  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (id_sucursal, id_producto)
);

CREATE INDEX idx_inventario_producto ON inventario (id_producto);

-- ---------------------------------------------------------------------------
-- Ventas
-- ---------------------------------------------------------------------------

CREATE SEQUENCE factura_numero_seq START 1;

CREATE TABLE factura (
    id           bigserial PRIMARY KEY,
    numero       varchar(20) NOT NULL UNIQUE
                 DEFAULT ('F-' || lpad(nextval('factura_numero_seq')::text, 6, '0')),
    fecha        timestamptz NOT NULL DEFAULT now(),
    id_sucursal  smallint NOT NULL REFERENCES sucursal (id) ON DELETE RESTRICT,
    id_cliente   integer NOT NULL REFERENCES cliente (id) ON DELETE RESTRICT,
    id_empleado  integer NOT NULL REFERENCES empleado (id) ON DELETE RESTRICT
);

CREATE INDEX idx_factura_fecha ON factura (fecha);
CREATE INDEX idx_factura_sucursal ON factura (id_sucursal);
CREATE INDEX idx_factura_cliente ON factura (id_cliente);
CREATE INDEX idx_factura_empleado ON factura (id_empleado);

CREATE TABLE factura_detalle (
    id_factura      bigint NOT NULL REFERENCES factura (id) ON DELETE CASCADE,
    linea           smallint NOT NULL CHECK (linea > 0),
    id_producto     integer NOT NULL REFERENCES producto (id) ON DELETE RESTRICT,
    cantidad        integer NOT NULL CHECK (cantidad > 0),
    precio_unitario numeric(12, 2) NOT NULL CHECK (precio_unitario >= 0),
    descuento       numeric(12, 2) NOT NULL DEFAULT 0 CHECK (descuento >= 0),
    tasa_impuesto   numeric(5, 2) NOT NULL CHECK (tasa_impuesto >= 0 AND tasa_impuesto <= 100),
    subtotal        numeric(14, 2) GENERATED ALWAYS AS
                    (cantidad * precio_unitario - descuento) STORED,
    monto_con_impuesto numeric(14, 2) GENERATED ALWAYS AS
                    ((cantidad * precio_unitario - descuento) * (1 + tasa_impuesto / 100)) STORED,
    PRIMARY KEY (id_factura, linea),
    CHECK (descuento <= cantidad * precio_unitario)
);

CREATE INDEX idx_detalle_producto ON factura_detalle (id_producto);

CREATE TABLE pago (
    id              bigserial PRIMARY KEY,
    id_factura      bigint NOT NULL REFERENCES factura (id) ON DELETE CASCADE,
    id_metodo_pago  smallint NOT NULL REFERENCES metodo_pago (id) ON DELETE RESTRICT,
    monto           numeric(12, 2) NOT NULL CHECK (monto > 0),
    fecha           timestamptz NOT NULL DEFAULT now(),
    referencia      varchar(60)
);

CREATE INDEX idx_pago_factura ON pago (id_factura);

-- ---------------------------------------------------------------------------
-- Libro de inventario (append-only)
-- ---------------------------------------------------------------------------

CREATE TABLE movimiento_inventario (
    id           bigserial PRIMARY KEY,
    id_sucursal  smallint NOT NULL,
    id_producto  integer NOT NULL,
    tipo         varchar(12) NOT NULL
                 CHECK (tipo IN ('entrada', 'salida', 'venta', 'devolucion')),
    cantidad     integer NOT NULL CHECK (cantidad > 0),
    fecha        timestamptz NOT NULL DEFAULT now(),
    id_factura   bigint REFERENCES factura (id) ON DELETE SET NULL,
    motivo       varchar(160),
    FOREIGN KEY (id_sucursal, id_producto)
        REFERENCES inventario (id_sucursal, id_producto) ON DELETE RESTRICT,
    CHECK (tipo <> 'venta' OR id_factura IS NOT NULL)
);

CREATE INDEX idx_movimiento_inventario ON movimiento_inventario (id_sucursal, id_producto, fecha);

-- ---------------------------------------------------------------------------
-- Auditoría (append-only)
-- ---------------------------------------------------------------------------

CREATE TABLE auditoria (
    id             bigserial PRIMARY KEY,
    tabla          varchar(60) NOT NULL,
    operacion      char(1) NOT NULL CHECK (operacion IN ('I', 'U', 'D')),
    id_registro    text,
    datos_antes    jsonb,
    datos_despues  jsonb,
    usuario        text NOT NULL DEFAULT session_user,
    registrado_en  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_auditoria_tabla ON auditoria (tabla, registrado_en DESC);
CREATE INDEX idx_auditoria_fecha ON auditoria (registrado_en DESC);

-- ---------------------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------------------

-- Auditoría genérica: guarda la fila completa antes y después.
CREATE OR REPLACE FUNCTION fn_auditar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_antes    jsonb;
    v_despues  jsonb;
    v_id       text;
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        v_antes := to_jsonb(OLD);
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        v_despues := to_jsonb(NEW);
    END IF;

    v_id := COALESCE(v_despues ->> 'id', v_antes ->> 'id');

    IF v_id IS NULL THEN
        IF TG_TABLE_NAME = 'inventario' THEN
            v_id := COALESCE(v_despues ->> 'id_sucursal', v_antes ->> 'id_sucursal') || ':' ||
                    COALESCE(v_despues ->> 'id_producto', v_antes ->> 'id_producto');
        ELSIF TG_TABLE_NAME = 'factura_detalle' THEN
            v_id := COALESCE(v_despues ->> 'id_factura', v_antes ->> 'id_factura') || ':' ||
                    COALESCE(v_despues ->> 'linea', v_antes ->> 'linea');
        ELSIF TG_TABLE_NAME = 'cliente_telefono' THEN
            v_id := COALESCE(v_despues ->> 'id_cliente', v_antes ->> 'id_cliente') || ':' ||
                    COALESCE(v_despues ->> 'telefono', v_antes ->> 'telefono');
        END IF;
    END IF;

    INSERT INTO auditoria (tabla, operacion, id_registro, datos_antes, datos_despues, usuario)
    VALUES (TG_TABLE_NAME, left(TG_OP, 1), v_id, v_antes, v_despues, session_user);

    RETURN NULL;
END;
$$;

-- Bloquea UPDATE y DELETE en tablas append-only.
CREATE OR REPLACE FUNCTION fn_bloquear_mutacion()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'La tabla % es append-only y no admite %', TG_TABLE_NAME, TG_OP;
END;
$$;

-- Aplica un movimiento al saldo de inventario.
CREATE OR REPLACE FUNCTION fn_aplicar_movimiento()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_delta integer;
BEGIN
    v_delta := CASE NEW.tipo
        WHEN 'entrada'    THEN NEW.cantidad
        WHEN 'devolucion' THEN NEW.cantidad
        ELSE -NEW.cantidad
    END;

    UPDATE inventario
       SET stock_actual = stock_actual + v_delta,
           actualizado_en = now()
     WHERE id_sucursal = NEW.id_sucursal
       AND id_producto = NEW.id_producto;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No hay inventario para la sucursal % y el producto %',
            NEW.id_sucursal, NEW.id_producto;
    END IF;

    RETURN NULL;
END;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'region', 'estado', 'direccion', 'categoria', 'impuesto', 'cargo',
        'metodo_pago', 'sucursal', 'cliente', 'cliente_telefono', 'empleado',
        'horario', 'producto', 'inventario', 'factura', 'factura_detalle',
        'pago', 'movimiento_inventario'
    ] LOOP
        EXECUTE format(
            'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I
             FOR EACH ROW EXECUTE FUNCTION fn_auditar()',
            'trg_' || t || '_audit', t
        );
    END LOOP;
END;
$$;

CREATE TRIGGER trg_auditoria_append_only
BEFORE UPDATE OR DELETE ON auditoria
FOR EACH ROW EXECUTE FUNCTION fn_bloquear_mutacion();

CREATE TRIGGER trg_movimiento_append_only
BEFORE UPDATE OR DELETE ON movimiento_inventario
FOR EACH ROW EXECUTE FUNCTION fn_bloquear_mutacion();

CREATE TRIGGER trg_aplicar_movimiento
AFTER INSERT ON movimiento_inventario
FOR EACH ROW EXECUTE FUNCTION fn_aplicar_movimiento();

-- ---------------------------------------------------------------------------
-- Vistas
-- ---------------------------------------------------------------------------

CREATE VIEW v_factura_total AS
SELECT f.id,
       f.numero,
       f.fecha,
       f.id_sucursal,
       f.id_cliente,
       f.id_empleado,
       COALESCE(SUM(d.subtotal), 0)::numeric(14, 2) AS subtotal,
       COALESCE(SUM(d.monto_con_impuesto - d.subtotal), 0)::numeric(14, 2) AS impuesto,
       COALESCE(SUM(d.monto_con_impuesto), 0)::numeric(14, 2) AS total
FROM factura f
LEFT JOIN factura_detalle d ON d.id_factura = f.id
GROUP BY f.id, f.numero, f.fecha, f.id_sucursal, f.id_cliente, f.id_empleado;

CREATE VIEW v_auditoria AS
SELECT id,
       tabla,
       CASE operacion
           WHEN 'I' THEN 'INSERT'
           WHEN 'U' THEN 'UPDATE'
           ELSE 'DELETE'
       END AS operacion,
       id_registro,
       usuario,
       registrado_en,
       datos_antes,
       datos_despues
FROM auditoria;

-- ---------------------------------------------------------------------------
-- Comentarios para la defensa
-- ---------------------------------------------------------------------------

COMMENT ON TABLE inventario IS
    'Stock por sucursal y producto. El saldo lo mantiene movimiento_inventario.';
COMMENT ON TABLE movimiento_inventario IS
    'Libro append-only de entradas, salidas, ventas y devoluciones.';
COMMENT ON TABLE auditoria IS
    'Auditoría genérica con la fila completa antes y después de cada cambio.';
COMMENT ON TABLE factura_detalle IS
    'Líneas de factura con precio y tasa de impuesto congelados al momento de la venta.';
COMMENT ON VIEW v_factura_total IS
    'Totales de factura derivados del detalle; no se almacenan.';
