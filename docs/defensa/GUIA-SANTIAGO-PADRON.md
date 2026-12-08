# Guía de defensa: Santiago Padrón

**Tu parte:** documentos de venta, pagos, auditoría visible y QA.  
Sistema de gestión de supermercados · Base de Datos 2026C · Universidad Rafael Urdaneta

> **Tu parte en una frase.** Sos el que muestra **qué queda registrado después de una
> venta**: la factura con su detalle, el pago, el movimiento de inventario y la auditoría
> con el antes/después. Además cierras la defensa con las pruebas y el resultado final.
>
> **Qué te tienes que aprender.** `factura`, `factura_detalle`, `pago`, `metodo_pago` y
> `auditoria`; por qué el detalle guarda precio e IVA; y el checklist de pruebas.
>
> **Lo que no puedes olvidar:**
> - El detalle guarda el precio y el IVA **congelados**; el total sale de una vista.
> - El pago es una transacción, no un atributo del método.
> - La auditoría guarda la fila completa antes y después en JSONB.
> - `auditoria` y `movimiento_inventario` son append-only.
>
> **Cómo usar esta guía.** Lee la guía general y después esta. Practica la demo de
> auditoría y el cierre; tu bloque es el que deja la sensación final.

---

## 1. Lo común, en 60 segundos

El caso es una cadena de supermercados. La base tiene 19 tablas; la app es
Node/Express/EJS sobre PostgreSQL. El profesor pidió base alojada, CRUD y cuatro
consultas. Tú defendés **factura, detalle, pagos, auditoría visible y QA**; apoyás Q4 con
los datos de venta.

**Tu frase de entrada:**

> “Una venta no es solo un total: es una factura, varias líneas con precio e IVA
> congelados, un pago y un movimiento de inventario. Todo queda auditado con la fila
> completa antes y después.”

---

## 2. La factura y su detalle

### 2.1 `factura`

| Columna | Regla |
|---|---|
| `id` | PK bigserial |
| `numero` | único; secuencia `F-000001` |
| `fecha` | `timestamptz`, por defecto `now()` |
| `id_sucursal` | FK; Q4 |
| `id_cliente` | FK; Q1 |
| `id_empleado` | FK; Q3 |
| — | **No guarda total** |

**¿Por qué no guarda el total?** Porque el total se deriva del detalle. Si se guardara,
podría quedar distinto de la suma de las líneas si alguien actualiza una. La vista
`v_factura_total` lo calcula:

```sql
SELECT f.id, SUM(d.monto_con_impuesto) AS total ...
```

### 2.2 `factura_detalle`

| Columna | Regla |
|---|---|
| `id_factura` | PK compuesta; FK a `factura` (`ON DELETE CASCADE`) |
| `linea` | PK compuesta; número dentro de la factura |
| `id_producto` | FK a `producto` |
| `cantidad` | entero > 0 |
| `precio_unitario` | precio **del momento de la venta** |
| `descuento` | >= 0, no mayor al subtotal |
| `tasa_impuesto` | tasa **del momento de la venta** |
| `subtotal` | generada: `cantidad * precio - descuento` |
| `monto_con_impuesto` | generada: `subtotal * (1 + tasa/100)` |

**¿Por qué guardar precio y tasa si ya están en `producto`?** Porque los precios y el IVA
cambian. Si la factura de ayer leyera el precio de hoy, la historia sería falsa. El detalle
**congela** el precio y la tasa; el producto puede cambiar sin reescribir la factura.

**¿Por qué `subtotal` y `monto_con_impuesto` son generadas?** Para que no se puedan
contradecir con la cantidad y el precio. PostgreSQL las calcula en cada inserción.

### 2.3 La línea y el producto

`factura_detalle.id_producto` es FK. No se guarda el nombre ni la categoría: se unen al
mostrar. El precio y la tasa sí se copian porque son historia, no catálogo.

---

## 3. Pagos y métodos

### 3.1 `metodo_pago`

Catálogo: Efectivo, Débito, Crédito, Pago Móvil, Zelle. Tiene `activo` para no ofrecer
métodos retirados. Es una tabla, no un texto, para validar y reutilizar.

### 3.2 `pago`

| Columna | Regla |
|---|---|
| `id` | PK |
| `id_factura` | FK `ON DELETE CASCADE` |
| `id_metodo_pago` | FK |
| `monto` | > 0 |
| `fecha` | `timestamptz` |
| `referencia` | opcional (POS, transferencia) |

**¿Por qué separado?** Porque un pago es una transacción: tiene monto, fecha, método y
referencia. El método es un catálogo; el pago es un hecho. Además, el esquema permite
**varios pagos por factura** (por ejemplo, efectivo + transferencia), aunque la pantalla
actual registra uno solo.

**Lo que no hace:** no valida que la suma de pagos no supere el total. La app inserta el
total de la vista, pero el esquema no impone esa regla. Es una mejora posible con un
trigger o una validación en la app.

---

## 4. Auditoría visible

### 4.1 Cómo se llena

`fn_auditar` se dispara en las 18 tablas operativas después de INSERT/UPDATE/DELETE y
guarda:

- `tabla`;
- `operacion` (`I`, `U`, `D`);
- `id_registro` (incluye claves compuestas como `501:2`);
- `datos_antes` JSONB;
- `datos_despues` JSONB;
- `usuario` (`session_user`);
- `registrado_en`.

### 4.2 Cómo se muestra

`v_auditoria` traduce `I/U/D` a `INSERT/UPDATE/DELETE`. La pantalla `/auditoria` filtra
por tabla, operación y fecha, muestra los últimos 200 registros y abre el JSON en un
`<details>`.

**Qué se puede mostrar en la demo:**

- Una venta: `factura` (INSERT), `factura_detalle` (INSERT), `pago` (INSERT),
  `movimiento_inventario` (INSERT) y `inventario` (UPDATE, por el trigger de stock).
- Un cambio de precio: `producto` (UPDATE) con el precio anterior y el nuevo.

### 4.3 Append-only

`trg_auditoria_append_only` bloquea UPDATE y DELETE con una excepción. La idea: la
auditoría es la historia; si se pudiera editar, no probaría nada. En producción se suman
permisos (`REVOKE`) para que el usuario de la app no tenga esos privilegios.

**Punto de tensión con el requisito 2:** el profesor pidió CRUD en cada tabla. La
auditoría es de solo lectura por diseño; las 17 tablas operativas tienen CRUD. La
respuesta es: “La auditoría no se edita porque es la evidencia; si se exigiera CRUD literal,
se podría habilitar una pantalla de administración, pero perdería la garantía.”

---

## 5. Qué pasa al borrar

- **Factura:** `factura_detalle` y `pago` tienen `ON DELETE CASCADE`; los movimientos
  quedan con `id_factura = NULL` (`ON DELETE SET NULL`). La auditoría guarda el antes.
- **Cliente/sucursal/producto:** las ventas tienen `RESTRICT`; no se borran si tienen
  historia. En la práctica se desactivan.
- **Línea de factura:** se puede borrar por el CRUD genérico, pero **no devuelve el
  stock**. La pantalla de venta es el camino canónico; la mejora es un trigger en el
  detalle que ajuste el inventario.
- **Auditoría:** no se borra (trigger).

**Reconocerlo:** borrar una factura no revierte el stock automáticamente. Para una
devolución real hace falta una pantalla de anulación/devolución que inserte un movimiento
`devolucion`. Es una mejora clara.

---

## 6. Q4 y los datos de venta

Q4 la defiende Landaeta, pero tú muestras los datos que la alimentan:

- `factura` aporta la sucursal y la fecha;
- `factura_detalle` aporta `subtotal` y `tasa_impuesto`;
- `pago` no entra en Q4 (se rankea por venta, no por cobro).

La consulta:

```sql
SUM(fd.subtotal * (1 + fd.tasa_impuesto / 100)) AS total
```

`COUNT(DISTINCT f.id)` evita contar una factura varias veces por sus líneas. `RANK()`
asigna el puesto.

---

## 7. Tus preguntas

### 1. ¿Por qué el detalle no está dentro de `factura`?

**Respuesta:** porque una factura tiene varias líneas. Si se guardaran en la cabecera,
habría que repetir la factura por cada producto o guardar un texto con las líneas. El
detalle es una tabla con PK `(id_factura, linea)`; cada línea tiene su producto,
cantidad, precio e IVA.

### 2. ¿Por qué guardar precio e IVA si están en `producto`?

**Respuesta:** porque son historia. Si el precio cambia mañana, la factura de hoy debe
seguir mostrando el precio de hoy. El detalle congela `precio_unitario` y `tasa_impuesto`;
el catálogo puede cambiar sin reescribir la factura.

### 3. ¿Por qué el total no se guarda?

**Respuesta:** porque se puede calcular del detalle y, si se guardara, podría contradecirlo.
`v_factura_total` suma `monto_con_impuesto`; la app lo lee para el pago. Es una decisión
de integridad, no una omisión.

### 4. ¿Qué pasa si se edita una línea?

**Respuesta:** el subtotal y el monto con impuesto se recalculan solos porque son columnas
generadas. El total de la vista cambia. Lo que **no** cambia es el stock: la línea no tiene
un trigger que ajuste inventario; la pantalla de venta es el camino canónico. Es una
mejora pendiente.

### 5. ¿Por qué los pagos están separados?

**Respuesta:** porque un pago es una transacción con monto, fecha, método y referencia. El
método es un catálogo. Además, una factura puede tener varios pagos; el esquema lo permite
aunque la UI actual registre uno.

### 6. ¿Se puede pagar dos veces la misma factura?

**Respuesta:** el esquema no lo impide; la app inserta un pago con el total. Para un
control estricto se agrega una validación: la suma de pagos no puede superar el total. Es
una mejora de negocio.

### 7. ¿Cómo se audita una venta?

**Respuesta:** al insertar la factura, sus líneas, el pago y el movimiento, los triggers
guardan cada fila en `auditoria` con antes/después. El trigger de stock además actualiza
`inventario`, y ese UPDATE también queda auditado.

### 8. ¿Se puede borrar la auditoría?

**Respuesta:** desde la app no; `trg_auditoria_append_only` lanza excepción ante UPDATE o
DELETE. En producción se agregan permisos. Un superusuario siempre puede desactivar un
trigger; por eso la defensa combina trigger y permisos.

### 9. ¿Qué pasa si se borra una factura?

**Respuesta:** se borran sus líneas y pagos (`CASCADE`); los movimientos quedan con
`id_factura = NULL`; la auditoría guarda el antes. **El stock no se devuelve**: borrar no
es anular. Para una devolución real hace falta un movimiento `devolucion` y una pantalla
de anulación. Lo reconocemos.

### 10. ¿Cómo se muestra la auditoría?

**Respuesta:** `/auditoria` filtra por tabla, operación y fecha; `v_auditoria` traduce
`I/U/D`; cada fila abre un JSON con `datos_antes` y `datos_despues`. Se ven los últimos
200.

### 11. ¿Qué pruebas hicieron?

**Respuesta:** `npm run db:reset` desde cero; `/health`; las 17 tablas con alta/edición/
borrado; una venta completa con stock y pago; Q1–Q4; auditoría; y el diagrama. El script
`scripts/test-queries.js` ejecuta las cuatro consultas y muestra filas.

### 12. ¿Qué falta?

**Respuesta:** anulación/devolución, trigger de detalle para stock, login/roles, compras y
proveedores, pagos múltiples en la UI, app desplegada. La base y las consultas están
completas.

### 13. ¿Cómo se cierra la defensa?

**Respuesta:** “El resultado es una base de 19 tablas que responde las cuatro consultas,
con venta transaccional, stock por sucursal y auditoría de cada cambio. Lo que falta es
anulación, login y despliegue de la app; la base ya está lista para Neon.”

---

## 8. Tu demo y cierre

1. Abrir una factura (`/ventas/:id`); mostrar líneas, total y pago.
2. Abrir `/auditoria`; filtrar por `factura` y abrir el JSON.
3. Filtrar por `movimiento_inventario`; mostrar el movimiento de la venta.
4. Abrir Q4 y señalar que los datos salen de factura + detalle.
5. Cerrar con el resultado y las mejoras.

**Frase de cierre:**

> “La venta deja rastro completo: factura, líneas con precio e IVA congelados, pago y
> movimiento de stock. La auditoría guarda el antes y el después; nada se pierde. Eso es
> lo que pedía el profesor: una base viva, no una maqueta.”

---

## 9. Handoff

- Modelo, triggers, Q1, hosting → Leandro.
- App, CRUD, venta, Q4 → Landaeta.
- Inventario, catálogos, Q2 → Miguel.
- Clientes, personal, Q3 → Neil.
