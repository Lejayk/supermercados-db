# Guía de defensa: Miguel Luzardo

**Tu parte:** geografía, catálogos, inventario y Q2.  
Sistema de gestión de supermercados · Base de Datos 2026C · Universidad Rafael Urdaneta

> **Tu parte en una frase.** Sos el que explica **dónde está cada cosa y cuánto hay**:
> región/estado/dirección para ubicar sucursales y clientes, catálogos para no repetir
> datos, e inventario por sucursal para responder Q2 y avisar qué reponer.
>
> **Qué te tienes que aprender.** Las tablas `region`, `estado`, `direccion`,
> `categoria`, `impuesto`, `cargo`, `metodo_pago` e `inventario`; la clave compuesta; y
> Q2 con su alerta de reposición.
>
> **Lo que no puedes olvidar:**
> - El stock es **por sucursal y producto**; no es un dato de `producto`.
> - `stock_actual` no se edita a mano: se mueve con `movimiento_inventario`.
> - La región no es un texto: sale de `direccion → estado → region`.
> - Q2 no muestra historia: muestra el stock **actual** y la alerta.
>
> **Cómo usar esta guía.** Lee la guía general, después esta. Practica Q2 y un movimiento
> de stock hasta que puedas explicar el antes y el después sin mirar.

---

## 1. Lo común, en 60 segundos

El caso es una cadena de supermercados. La base tiene 19 tablas; la app es
Node/Express/EJS y la base es PostgreSQL. El profesor pidió base alojada, CRUD en cada
tabla y cuatro consultas. Tú defendés la parte de **geografía, catálogos e inventario**, y
la consulta **Q2**.

**Tu frase de entrada:**

> “Para responder ‘inventario de una sucursal’ no alcanza con un campo `stock` en el
> producto: el mismo producto tiene distinto stock en cada local. Por eso el inventario
> tiene clave compuesta sucursal + producto, y una alerta cuando el stock actual baja del
> mínimo.”

---

## 2. Geografía: región, estado y dirección

### 2.1 Las tres tablas

| Tabla | Qué guarda | Clave |
|---|---|---|
| `region` | Capital, Central, Occidente | `id` |
| `estado` | Distrito Capital, Miranda, Carabobo, Aragua, Zulia, Lara | `id`; FK `id_region` |
| `direccion` | Estado, municipio, parroquia y detalle | `id`; FK `id_estado` |

**Relación:** `region 1──N estado 1──N direccion`.

Una sucursal y un cliente apuntan a una dirección:

- `sucursal.id_direccion` (obligatoria y única: una dirección por sucursal).
- `cliente.id_direccion` (opcional).

### 2.2 ¿Por qué no un campo “región” de texto?

Porque Q1 pide “clientes con más compras en una región” y hay que filtrar de verdad. Si
la región fuera texto libre, habría “Capital”, “capital”, “Distrito Capital” y no se
podría agrupar. Con `region/estado/direccion` la región se obtiene por la dirección de la
sucursal donde se emitió la factura:

```sql
JOIN sucursal s  ON s.id = f.id_sucursal
JOIN direccion d ON d.id = s.id_direccion
JOIN estado e    ON e.id = d.id_estado
JOIN region r    ON r.id = e.id_region
```

**Idea para defender:** la región no se guarda en la factura; se **deriva** del local. Si
mañana cambia la dirección de una sucursal, las ventas históricas se reagrupan por la
dirección actual. Es una decisión de simplicidad; para una auditoría histórica estricta se
podría congelar la región en la factura.

---

## 3. Catálogos: no repetir texto

| Tabla | Para qué | Ejemplo |
|---|---|---|
| `categoria` | Agrupar productos | Alimentos, Bebidas, Limpieza |
| `impuesto` | Tasa de IVA | Exento 0 %, General 16 % |
| `cargo` | Puesto del empleado | Cajero, Supervisor, Gerente |
| `metodo_pago` | Forma de pago | Efectivo, Débito, Pago Móvil |

**¿Por qué son tablas y no texto?**

- **Integridad:** una factura no puede tener un método de pago que no existe.
- **Reutilización:** “Alimentos” se escribe una vez y se referencia desde 60 productos.
- **Cambios:** cambiar el nombre de una categoría se hace en un solo lugar.
- **Reportes:** agrupar por categoría o método es un `JOIN`, no un `LIKE`.

**Regla de negocio:** si un catálogo está en uso, no se borra (`ON DELETE RESTRICT`). Se
desactiva o se deja; la FK protege la historia.

---

## 4. Inventario: la tabla clave de tu parte

```sql
CREATE TABLE inventario (
    id_sucursal     smallint NOT NULL REFERENCES sucursal (id) ON DELETE CASCADE,
    id_producto     integer  NOT NULL REFERENCES producto (id) ON DELETE CASCADE,
    stock_actual    integer  NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo    integer  NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
    ubicacion       varchar(40),
    actualizado_en  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (id_sucursal, id_producto)
);
```

### 4.1 La clave compuesta

`(id_sucursal, id_producto)` significa: **una fila por producto en cada sucursal**.
No existe “el stock del arroz”; existe “el stock del arroz en la sucursal S01”.

- 8 sucursales × 60 productos = 480 filas de inventario.
- El mismo producto puede tener 400 unidades en una sucursal y 0 en otra.
- Si el stock estuviera en `producto`, no habría forma de saber dónde están las 400.

### 4.2 `stock_actual` no se edita a mano

En el CRUD, `stock_actual` es de solo lectura. El stock se mueve con
`movimiento_inventario`:

- `entrada`: suma (carga inicial, compra).
- `salida`: resta (merma, traslado).
- `venta`: resta (la inserta la pantalla de venta).
- `devolucion`: suma.

El trigger `fn_aplicar_movimiento` actualiza `stock_actual`; si el resultado sería
negativo, el `CHECK` falla y la operación se revierte. **La historia del stock es el
libro de movimientos, no el número actual.**

### 4.3 Stock mínimo y alerta

`stock_minimo` es el punto de reposición de **esa sucursal**. La alerta no es un dato
guardado: se calcula en Q2:

```sql
CASE WHEN i.stock_actual < i.stock_minimo THEN 'REPONER' ELSE 'OK' END AS alerta
```

El seed deja algunos productos por debajo del mínimo a propósito, para que la demo de Q2
muestre `REPONER`.

---

## 5. Q2 línea por línea

```sql
SELECT p.codigo_barras,
       p.nombre,
       cat.nombre AS categoria,
       i.stock_actual,
       i.stock_minimo,
       i.ubicacion,
       ROUND(i.stock_actual * p.precio_unitario, 2) AS valor_stock,
       CASE WHEN i.stock_actual < i.stock_minimo THEN 'REPONER' ELSE 'OK' END AS alerta
FROM inventario i
JOIN producto p    ON p.id = i.id_producto
JOIN categoria cat ON cat.id = p.id_categoria
WHERE i.id_sucursal = $1
ORDER BY cat.nombre, p.nombre;
```

**Qué hace cada parte:**

- `WHERE i.id_sucursal = $1`: una sucursal; el parámetro lo elige la pantalla.
- `JOIN producto`: nombre, código y precio.
- `JOIN categoria`: para agrupar y ordenar.
- `valor_stock`: stock × precio; es un cálculo, no una columna.
- `alerta`: compara con el mínimo de esa fila.

**Qué no muestra:** la historia de movimientos. Para eso está la pantalla de
`movimiento_inventario`. Es una mejora posible: agregar una pestaña “Movimientos” dentro
de Q2.

---

## 6. Tus preguntas

### 1. ¿Por qué el inventario no está en `producto`?

**Respuesta:** porque el stock es por sucursal. El mismo producto tiene distinto stock en
cada local. Si estuviera en `producto`, no se podría responder Q2 ni avisar qué reponer
en una sucursal concreta. `inventario` usa clave compuesta `(id_sucursal, id_producto)`.

### 2. ¿Qué es una clave compuesta?

**Respuesta:** una PK formada por dos columnas. En `inventario`, la pareja sucursal +
producto identifica la fila. No hay dos filas para el mismo producto en la misma sucursal.
En `cliente_telefono` la pareja es cliente + teléfono; en `factura_detalle`, factura +
línea.

### 3. ¿Por qué región, estado y dirección están separados?

**Respuesta:** porque Q1 necesita una región real y las direcciones se repiten. `region`
agrupa estados; `estado` agrupa direcciones. Si todo fuera un texto, no se podría filtrar
ni agrupar de forma confiable.

### 4. ¿Por qué la región no está en la factura?

**Respuesta:** se deriva de la sucursal. La factura guarda `id_sucursal`; la región sale de
la dirección de esa sucursal. Es una decisión de normalización: no se repite la región en
cada factura. La contra es que un cambio de dirección reagrupa la historia; para una
auditoría estricta se podría congelar la región en la factura.

### 5. ¿Cómo se calcula la alerta de reposición?

**Respuesta:** en Q2, con un `CASE`: si `stock_actual < stock_minimo`, `REPONER`; si no,
`OK`. No es un dato guardado; se recalcula cada vez. El mínimo es por sucursal y producto.

### 6. ¿Cómo se actualiza el stock?

**Respuesta:** solo con movimientos. La venta inserta un movimiento `venta`; el trigger
`fn_aplicar_movimiento` resta la cantidad y actualiza `inventario.stock_actual`. Si el
resultado sería negativo, el `CHECK` impide la operación. `stock_actual` no se edita a
mano en el CRUD.

### 7. ¿Qué pasa si se borra una sucursal o un producto?

**Respuesta:** el inventario tiene `ON DELETE CASCADE` hacia sucursal y producto, pero las
ventas y movimientos tienen `RESTRICT` o `SET NULL`. En la práctica no se borra una
sucursal con historia: se desactiva. La FK y la auditoría protegen la información.

### 8. ¿Por qué categorías, impuestos y cargos son tablas?

**Respuesta:** para no repetir texto y para que la base valide. Una categoría se escribe
una vez y se referencia; un impuesto tiene una tasa; un cargo se reutiliza. Si fueran
texto, habría “Alimentos”, “alimentos” y “Alimento”, y los reportes no agruparían.

### 9. ¿Qué es `valor_stock`?

**Respuesta:** `stock_actual * precio_unitario`. Es el valor del inventario en esa
sucursal, calculado en la consulta. No se guarda porque el precio puede cambiar; el valor
de hoy no es el de ayer.

### 10. ¿Qué pasa si un producto no tiene fila de inventario?

**Respuesta:** el movimiento falla con “No hay inventario para la sucursal y el producto”.
El seed crea las 480 filas (8 × 60); si se agrega un producto nuevo, hay que crear su
inventario en cada sucursal o el movimiento no se puede aplicar.

### 11. ¿Q2 muestra la historia?

**Respuesta:** no; muestra el stock actual. La historia está en
`movimiento_inventario`, que es append-only. Una mejora sería una pestaña de movimientos
por sucursal/producto.

### 12. ¿Por qué el seed deja productos bajo el mínimo?

**Respuesta:** para que Q2 y el inicio muestren `REPONER` en la demo. Es data de prueba
realista: un supermercado siempre tiene algo para reponer.

---

## 7. Tu demo

1. Inicio: mostrar “Reposición pendiente”.
2. Q2: elegir una sucursal; señalar un producto en `REPONER`.
3. Abrir `movimiento_inventario/nuevo`; registrar una `salida` de ese producto.
4. Volver a Q2: mostrar que el stock bajó y la alerta cambió.
5. Abrir un catálogo (`categoria` o `impuesto`) y mostrar el CRUD.
6. Pasar a Neil: “Neil les muestra clientes, horarios y Q3”.

**Frase de cierre:**

> “El inventario no es un número en el producto: es una tabla por sucursal, con su mínimo
> y su historia en movimientos. Q2 es la prueba de que el modelo responde la consulta.”

---

## 8. Handoff

- Modelo, triggers, Q1, hosting → Leandro.
- App, venta, Q4 → Landaeta.
- Clientes, personal, Q3 → Neil.
- Factura, pagos, auditoría, QA → Padrón.
