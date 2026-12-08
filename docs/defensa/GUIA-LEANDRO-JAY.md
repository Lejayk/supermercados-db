# Guía de defensa: Leandro Jay

**Tu parte:** apertura, modelo de datos, integridad, auditoría, hosting y Q1.  
Sistema de gestión de supermercados · Base de Datos 2026C · Universidad Rafael Urdaneta

> **Tu parte en una frase.** Sos el que explica **por qué la base está diseñada así y por
> qué no se cae**: las 19 tablas, las claves, las restricciones, la auditoría, el stock y
> la consulta más difícil (Q1). Además abres la defensa y cierras con las mejoras.
>
> **Qué te tienes que aprender.** El mapa de las 19 tablas, las 5 tablas que explicas a
> fondo, los 3 triggers, Q1 y cómo se dejó la base alojada en Neon.
>
> **Lo que no puedes olvidar:**
> - El diagrama heredado **no alcanzaba**: no tenía detalle de factura, ni inventario por
>   sucursal, ni región, ni horario, ni sucursal en la factura.
> - El stock es **por sucursal y producto**; no es un atributo de `producto`.
> - La auditoría y los movimientos son **append-only**; las tablas operativas sí se
>   editan y se borran, y cada cambio queda auditado.
> - La base debe estar **en Neon**, no local. Ese es el requisito 1.
>
> **Cómo usar esta guía.** Lee primero la guía general. Después estudiá las secciones 2 a
> 6 y practica tus preguntas tapando la respuesta. Ten abierto el diagrama y el esquema.

---

## 1. Lo común, en 60 segundos

El caso es una cadena de supermercados. El profesor pidió una base **alojada**, CRUD en
cada tabla y cuatro consultas. Partimos de un draw.io heredado que era un boceto: lo
auditamos, encontramos que no respondía ninguna consulta y rediseñamos el núcleo.
Construimos 19 tablas, un seed de 500 facturas, una app local en Node/Express/EJS y un
diagrama en draw.io. La app corre en local; la base está alojada en Neon.

**Tu narrativa de apertura (30 segundos):**

> “El caso era una cadena de supermercados. El draw.io que nos pasaron no tenía detalle
> de factura, no tenía inventario por sucursal, no tenía región ni horario y la factura
> no sabía en qué sucursal se emitió. Con ese modelo no se podía responder ninguna de las
> cuatro consultas. Conservamos el alcance y rediseñamos el núcleo: 19 tablas, con
> auditoría y stock por sucursal. Después construimos la app y las cuatro consultas.”

---

## 2. Conceptos que necesitas

### 2.1 Clave primaria, clave foránea y clave compuesta

- **PK:** identifica una fila. `sucursal.id` identifica una sucursal.
- **FK:** apunta a la PK de otra tabla. `empleado.id_sucursal` apunta a `sucursal.id`.
- **Clave compuesta:** la PK tiene varias columnas. `inventario` se identifica por
  `(id_sucursal, id_producto)`: no hay “stock del arroz” en general; hay stock del arroz
  **en** una sucursal.

### 2.2 Restricciones

- `NOT NULL`: el dato es obligatorio.
- `UNIQUE`: no se repite. `cliente (tipo_documento, documento)`.
- `CHECK`: regla de valor. `stock_actual >= 0`, `tasa` entre 0 y 100, `hora_inicio <
  hora_fin`.
- `FOREIGN KEY`: no se puede referenciar algo que no existe. `ON DELETE RESTRICT` protege
  lo que está en uso; `CASCADE` borra dependientes.

### 2.3 Trigger

Es código que la base ejecuta sola ante un INSERT/UPDATE/DELETE. Se usa para tres cosas:

1. **Auditar** cada cambio (`fn_auditar`).
2. **Bloquear** cambios en los libros append-only (`fn_bloquear_mutacion`).
3. **Mantener el stock** cuando se inserta un movimiento (`fn_aplicar_movimiento`).

La ventaja frente a hacerlo en la app: **no se puede olvidar**. Cualquier cliente que
escriba en la base pasa por el trigger.

### 2.4 Vista y columna generada

- **Vista:** consulta guardada. `v_factura_total` suma el detalle y devuelve subtotal,
  impuesto y total.
- **Columna generada:** la calcula PostgreSQL. `factura_detalle.subtotal` es
  `cantidad * precio_unitario - descuento`; `monto_con_impuesto` agrega el IVA. No se
  pueden contradecir con el resto de la fila.

### 2.5 Append-only

Solo se agregan filas; no se actualizan ni se borran. Aplicado a `auditoria` y
`movimiento_inventario`. La razón: son la historia. Si se pudieran editar, la auditoría
no probaría nada.

### 2.6 Transacción

Varias operaciones que se confirman juntas o no se confirma ninguna. La venta inserta
factura, líneas, movimiento y pago en una transacción: si falla el pago, no queda una
factura a medias.

### 2.7 CTE y función de ventana

- **CTE (`WITH`)**: nombra una consulta para usarla después. Q1 tiene `compras` y
  `productos`.
- **`ROW_NUMBER()`**: numera las filas dentro de un grupo. En Q1 numera los productos de
  cada cliente y deja el `1` como el más comprado.

---

## 3. El modelo: las 19 tablas

| Grupo | Tablas | Rol |
|---|---|---|
| Geografía | `region`, `estado`, `direccion` | Región de Q1 y direcciones |
| Catálogos | `categoria`, `impuesto`, `cargo`, `metodo_pago` | Valores reutilizables |
| Comercial | `sucursal`, `cliente`, `cliente_telefono` | Dónde y a quién se vende |
| Personal | `empleado`, `horario` | Quién factura y cuándo trabaja |
| Productos | `producto`, `inventario` | Qué se vende y stock por sucursal |
| Ventas | `factura`, `factura_detalle`, `pago`, `movimiento_inventario` | Operación e historia |
| Auditoría | `auditoria` | Antes/después de cada cambio |

**Relaciones que tienes que poder dibujar de memoria:**

```
region 1──N estado 1──N direccion 1──N sucursal
direccion 1──N cliente
categoria 1──N producto
impuesto 1──N producto
cargo 1──N empleado
sucursal 1──N empleado
empleado 1──N horario
cliente 1──N cliente_telefono
sucursal 1──N inventario N──1 producto
sucursal 1──N factura N──1 cliente
empleado 1──N factura
factura 1──N factura_detalle N──1 producto
factura 1──N pago N──1 metodo_pago
factura 1──N movimiento_inventario
inventario 1──N movimiento_inventario   (FK compuesta)
```

### 3.1 Las cinco que explicas a fondo

**`inventario`**

- PK `(id_sucursal, id_producto)`.
- `stock_actual`, `stock_minimo`, `ubicacion`.
- El stock **no** está en `producto`: el arroz tiene 400 unidades en una sucursal y 0 en
  otra. Ponerlo en `producto` haría imposible Q2 y las alertas por local.
- `stock_actual` no se edita a mano en el CRUD: se mueve con `movimiento_inventario`.

**`movimiento_inventario`**

- Libro append-only: `entrada`, `salida`, `venta`, `devolucion`.
- `fn_aplicar_movimiento` suma o resta al stock según el tipo.
- Si el movimiento dejaría el stock negativo, el `CHECK` de `inventario` falla y la
  transacción se revierte.
- La venta inserta un movimiento `venta` por cada línea.

**`factura_detalle`**

- PK `(id_factura, linea)`.
- Guarda `cantidad`, `precio_unitario` y `tasa_impuesto` **congelados al momento de la
  venta**. Si mañana cambia el precio del producto, la factura vieja no cambia.
- `subtotal` y `monto_con_impuesto` son columnas generadas.
- El total de la factura no se guarda: se calcula en `v_factura_total`.

**`auditoria`**

- `tabla`, `operacion` (I/U/D), `id_registro`, `datos_antes` JSONB, `datos_despues`
  JSONB, `usuario`, `registrado_en`.
- `fn_auditar` se dispara en las 18 tablas operativas.
- `id_registro` resuelve claves compuestas: `inventario` guarda `1:2`;
  `factura_detalle` guarda `501:3`.
- Es append-only: `trg_auditoria_append_only` bloquea UPDATE y DELETE.

**`region` / `estado` / `direccion`**

- Q1 necesita “una región”. No se guarda como texto: `region` agrupa `estado`, y
  `direccion` tiene `estado`, municipio y parroquia.
- La región de una venta se obtiene por la dirección de la sucursal.

---

## 4. Los tres triggers, en detalle

### 4.1 `fn_auditar()`

```sql
IF TG_OP IN ('UPDATE','DELETE') THEN v_antes := to_jsonb(OLD); END IF;
IF TG_OP IN ('INSERT','UPDATE') THEN v_despues := to_jsonb(NEW); END IF;
v_id := COALESCE(v_despues->>'id', v_antes->>'id');
INSERT INTO auditoria (...);
```

- Guarda la fila completa, no solo un campo.
- En un UPDATE guarda antes y después; en un DELETE guarda antes; en un INSERT guarda
  después.
- `usuario` es `session_user`: quién ejecutó el cambio.
- **Costo:** más escritura. **Beneficio:** historia completa sin depender de la app.

### 4.2 `fn_bloquear_mutacion()`

```sql
RAISE EXCEPTION 'La tabla % es append-only y no admite %', TG_TABLE_NAME, TG_OP;
```

- Se instala en `auditoria` y `movimiento_inventario`.
- Cualquier UPDATE/DELETE falla.
- En producción se agregan permisos (`REVOKE`) para que ni siquiera el cliente pueda
  intentarlo; el trigger es la última barrera.

### 4.3 `fn_aplicar_movimiento()`

```sql
v_delta := CASE NEW.tipo
  WHEN 'entrada' THEN NEW.cantidad
  WHEN 'devolucion' THEN NEW.cantidad
  ELSE -NEW.cantidad
END;
UPDATE inventario SET stock_actual = stock_actual + v_delta ...
```

- `entrada` y `devolucion` suman; `salida` y `venta` restan.
- El `UPDATE` bloquea la fila del inventario: dos ventas simultáneas se serializan y el
  `CHECK` impide el stock negativo.
- Si no existe la fila de inventario, lanza excepción.

---

## 5. Q1: la consulta más difícil

**Objetivo:** clientes con más compras en una región y el producto que más compraron.

```sql
WITH compras AS (
    SELECT f.id_cliente, COUNT(*) AS n_compras
    FROM factura f
    JOIN sucursal s ON s.id = f.id_sucursal
    JOIN direccion d ON d.id = s.id_direccion
    JOIN estado e ON e.id = d.id_estado
    WHERE e.id_region = $1
    GROUP BY f.id_cliente
),
productos AS (
    SELECT f.id_cliente, fd.id_producto,
           SUM(fd.cantidad) AS unidades,
           ROW_NUMBER() OVER (
               PARTITION BY f.id_cliente
               ORDER BY SUM(fd.cantidad) DESC
           ) AS rn
    FROM factura f
    JOIN factura_detalle fd ON fd.id_factura = f.id
    JOIN sucursal s ON s.id = f.id_sucursal
    JOIN direccion d ON d.id = s.id_direccion
    JOIN estado e ON e.id = d.id_estado
    WHERE e.id_region = $1
    GROUP BY f.id_cliente, fd.id_producto
)
SELECT c.nombre, co.n_compras, p.nombre AS producto_top, pr.unidades
FROM compras co
JOIN cliente c ON c.id = co.id_cliente
LEFT JOIN productos pr ON pr.id_cliente = co.id_cliente AND pr.rn = 1
LEFT JOIN producto p ON p.id = pr.id_producto
ORDER BY co.n_compras DESC
LIMIT 20;
```

**Cómo explicarla en tres pasos:**

1. `compras`: cuenta las facturas por cliente **en la región** (la región se obtiene por
   la dirección de la sucursal).
2. `productos`: suma unidades por cliente y producto, y `ROW_NUMBER()` deja en `rn = 1`
   el producto más comprado de cada cliente.
3. El `SELECT` final une las dos CTE, muestra el top y ordena por cantidad de compras.

**Si preguntan por el empate:** si dos productos tienen las mismas unidades, `ROW_NUMBER`
elige uno; para desempatar se agrega `, fd.id_producto` al `ORDER BY`. Es una mejora
posible, no un error de negocio.

**Si preguntan por qué no `MAX`:** `MAX` devuelve la cantidad, pero no el producto. Se
necesita la fila completa; para eso sirve `ROW_NUMBER`.

---

## 6. Hosting: el requisito 1

**Estado:** la base está alojada en **Neon** (PostgreSQL 18.7, AWS US East 1). La app
local se conecta por `DATABASE_URL`; el PostgreSQL 17 local quedó como entorno de
desarrollo.

**Cómo se dejó lista:**

1. Se creó el proyecto y la base en Neon.
2. Se copió la cadena de conexión directa con `sslmode=require`.
3. Se guardó en `.env` (no se commitea).
4. Se ejecutó `npm run db:reset` para aplicar `db/01_schema.sql` y el seed.
5. `npm start`; `/health` devuelve `dbHost`.
6. Se verificó que el host no es `localhost`; en el panel de Neon se ven las tablas.

**Cómo probar que no es local:**

```sql
SELECT current_database(), inet_server_addr(), version();
```

En Neon, `inet_server_addr()` no es la IP de tu máquina y la base aparece en el panel.
También se puede mostrar el host de la cadena sin mostrar la clave.

**Plan B:** si Neon o internet fallan durante la defensa, se muestra el PostgreSQL local
y las capturas; no se dice que la base local es la alojada. La base de la entrega es la
de Neon.

---

## 7. Tus preguntas

### 1. ¿Por qué no usaron el drawio heredado tal cual?

**Respuesta:** lo usamos como punto de partida, pero no alcanzaba. No tenía detalle de
factura, el stock estaba en `producto`, la factura no tenía sucursal, no existían región
ni horario y el cliente estaba desconectado. Con ese modelo no se podía responder
ninguna de las cuatro consultas. Conservamos el alcance y rediseñamos el núcleo.

### 2. ¿Qué le faltaba exactamente?

**Respuesta:** `REGION` (Q1), `HORARIO` (Q3), `INVENTARIO` por sucursal (Q2),
`FACTURA_DETALLE` (Q1 y totales), `SUCURSAL` en la factura (Q4), y separar `PAGO` de
`METODO_PAGO`. También normalizar teléfonos y direcciones.

### 3. ¿No es demasiado: 19 tablas?

**Respuesta:** son 19 porque el dominio tiene cinco áreas y cada una necesita catálogos,
historia y detalle. La alternativa era meter todo en menos tablas y repetir datos. Cada
tabla tiene una responsabilidad: geografía, catálogos, comercial, personal, productos,
ventas y auditoría. El CRUD se genera desde metadatos, así que el costo de tener 19 no
es 19 pantallas.

### 4. ¿Cómo garantizan la integridad?

**Respuesta:** con tres capas. Las claves y `CHECK` (stock no negativo, tasas válidas,
horas coherentes); las FK (no se referencia algo inexistente); y los triggers (auditoría,
stock y append-only). La app valida, pero la base no confía en la app.

### 5. ¿Cómo funciona la auditoría?

**Respuesta:** `fn_auditar` se dispara después de cada INSERT/UPDATE/DELETE en las 18
tablas operativas y guarda `datos_antes` y `datos_despues` en JSONB, con tabla, operación,
id del registro y usuario. Se consulta con `v_auditoria`. La tabla es append-only.

### 6. ¿Se puede borrar la auditoría?

**Respuesta:** por la app no: `trg_auditoria_append_only` lanza excepción ante UPDATE o
DELETE. En producción se agregan permisos para que el usuario de la app no tenga esos
privilegios. Un superusuario siempre puede desactivar un trigger; por eso la defensa
completa combina trigger y permisos.

### 7. ¿Por qué el stock no está en `producto`?

**Respuesta:** porque el stock es por sucursal. El arroz tiene 400 unidades en una
sucursal y 0 en otra. Si estuviera en `producto`, Q2 no se podría responder y no habría
alertas por local. `inventario` tiene PK compuesta `(id_sucursal, id_producto)`.

### 8. ¿Cómo se actualiza el stock?

**Respuesta:** con `movimiento_inventario`. Cada venta inserta un movimiento `venta`; el
trigger `fn_aplicar_movimiento` resta la cantidad y actualiza `inventario.stock_actual`.
Si el stock quedaría negativo, el `CHECK` falla y la transacción se revierte.

### 9. ¿Dos ventas simultáneas pueden dejar el stock mal?

**Respuesta:** no. El `UPDATE` del trigger bloquea la fila de inventario; la segunda venta
espera y luego se recalcula. El `CHECK stock_actual >= 0` impide que la suma quede
negativa. La venta completa es una transacción.

### 10. ¿Por qué Q1 usa CTE y `ROW_NUMBER`?

**Respuesta:** porque hay dos agregaciones distintas: cantidad de compras por cliente y
unidades por producto. Las CTE separan cada cálculo y `ROW_NUMBER` deja el producto top
de cada cliente en `rn = 1`. Sin ventana habría que hacer una subconsulta correlacionada
o perder el producto.

### 11. ¿Qué pasa si dos productos empatan como el más comprado?

**Respuesta:** `ROW_NUMBER` elige uno. Es un desempate arbitrario; se corrige agregando
`fd.id_producto` al `ORDER BY` de la ventana. Lo reconocemos como mejora.

### 12. ¿Cómo se calcula el total de una factura?

**Respuesta:** no se guarda. `factura_detalle.subtotal` y `monto_con_impuesto` son
columnas generadas, y `v_factura_total` suma el detalle. Así el total no puede
contradecir a las líneas. La app lee el total de la vista para registrar el pago.

### 13. ¿Por qué `timestamptz` y no `timestamp`?

**Respuesta:** porque una venta tiene una hora real y la base guarda el instante con
zona. Así no se corre una hora si el servidor o el cliente están en otra zona.

### 14. ¿Por qué usan `CHECK` y no `ENUM`?

**Respuesta:** `CHECK` es más simple de ampliar y de explicar; un `ENUM` obliga a una
migración de tipo para agregar un valor. Para estados cortos, `CHECK` alcanza.

### 15. ¿Qué es lo más débil del proyecto?

**Respuesta:** tres cosas: la auditoría y los movimientos son append-only (decisión de
integridad, no olvido); si se edita una línea de factura por el CRUD genérico el stock no
se ajusta (falta un trigger de detalle); y no hay login. La base está alojada en Neon,
pero la app no se despliega. Todo tiene una corrección clara.

### 16. ¿Cómo se prueba que la base está alojada?

**Respuesta:** se muestra el host de `DATABASE_URL`, el panel de Neon y una consulta
`SELECT current_database(), inet_server_addr()`; no es `localhost`. Si la base está local,
no se afirma lo contrario.

---

## 8. Tu demo

1. Abrir Inicio y leer los contadores.
2. Abrir Q1, elegir una región y mostrar cliente + producto top.
3. Abrir Auditoría y filtrar por `movimiento_inventario`; abrir un JSON antes/después.
4. Mostrar el diagrama y ubicar `inventario`, `factura_detalle` y `auditoria`.
5. Abrir `/health` y mostrar `dbHost`; después, el panel de Neon (sin la clave).
6. Pasar a Landaeta: “Ahora Landaeta les muestra la venta completa”.

**Frase de cierre:**

> “El resultado es una base de 19 tablas que responde las cuatro consultas, con
> integridad en la base y auditoría de cada cambio. Lo que falta es la app desplegada y
> el trigger de detalle; la base ya está lista para producción.”

---

## 9. Handoff

- Si la pregunta es de **venta o CRUD**: Landaeta.
- Si es de **inventario o Q2**: Miguel.
- Si es de **horarios o Q3**: Neil.
- Si es de **factura, pagos o auditoría visible**: Padrón.
- Si es de **modelo, triggers, Q1 o hosting**: vos.
