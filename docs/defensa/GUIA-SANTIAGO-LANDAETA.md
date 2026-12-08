# Guía de defensa: Santiago Landaeta

**Tu parte:** aplicación, CRUD genérico, venta transaccional y Q4.  
Sistema de gestión de supermercados · Base de Datos 2026C · Universidad Rafael Urdaneta

> **Tu parte en una frase.** Sos el que muestra **cómo la base se convierte en una app**:
> cómo una sola pantalla de CRUD cubre las 19 tablas, cómo se registra una venta completa
> sin dejar datos a medias y cómo se rankean las sucursales con Q4.
>
> **Qué te tienes que aprender.** El flujo de una petición (ruta → repositorio → SQL →
> vista), el CRUD por metadatos, la transacción de venta, el manejo de errores y Q4.
>
> **Lo que no puedes olvidar:**
> - La venta es **una transacción**: factura + líneas + movimiento + pago; si falla algo,
>   no queda nada.
> - El total **no se guarda**: sale de `v_factura_total`, que suma el detalle.
> - El CRUD no escribe SQL concatenado: los valores van parametrizados y los nombres de
>   tablas/columnas salen de un catálogo interno.
> - La app es **local**; la base es la que se aloja.
>
> **Cómo usar esta guía.** Lee la guía general y después esta. Practica la demo de venta
> al menos dos veces; es tu momento más visible.

---

## 1. Lo común, en 60 segundos

El caso es una cadena de supermercados. La base tiene 19 tablas y cuatro consultas. La
app es Node.js + Express + EJS + `pg`, sin build ni framework de frontend: el servidor
renderiza HTML y el navegador solo envía formularios. La base es PostgreSQL; el CRUD se
genera con metadatos y la venta se escribe a mano.

**Tu frase de entrada:**

> “La app es server-rendered: no hay una API separada ni React. Express recibe el
> formulario, el repositorio ejecuta SQL parametrizado y EJS arma la tabla. Eso nos deja
> el SQL visible para la defensa y evita un build.”

---

## 2. Arquitectura de la aplicación

```
Navegador
  │ GET/POST
  ▼
src/server.js
  ├── express.urlencoded  (formularios)
  ├── express.static      (CSS)
  ├── /consultas          → routes/consultas.js
  ├── /auditoria          → routes/auditoria.js
  ├── /ventas             → routes/ventas.js
  └── /:table             → routes/crud.js  (genérico)
        │
        ▼
src/repositories/*.js
  ├── crud.js        listar, obtener, insertar, actualizar, borrar
  ├── ventas.js      createSale / getSale
  └── consultas.js   carga db/queries/q1..q4.sql
        │
        ▼
src/db/pool.js  (pg.Pool, DATABASE_URL, withTransaction)
        │
        ▼
PostgreSQL
```

**Orden de rutas importante:** `/consultas`, `/auditoria` y `/ventas` se montan antes que
`/:table`; si no, `consultas` se tomaría como una tabla.

**Archivos que te tienen que ubicar:**

| Archivo | Qué hace |
|---|---|
| `src/server.js` | Configura Express, EJS, estáticas, locales y rutas |
| `src/config/tables.js` | Metadatos: tabla, PK, columnas, tipos, FK, etiquetas |
| `src/repositories/crud.js` | SQL genérico del CRUD |
| `src/routes/crud.js` | Lista, formulario, alta, edición, borrado |
| `src/repositories/ventas.js` | Transacción de venta y consulta de la factura |
| `src/routes/ventas.js` | `/ventas/nueva`, `POST /ventas`, `/ventas/:id` |
| `src/lib/format.js` | Fechas, números y valores para la vista |
| `public/styles.css` | Diseño y responsive |

---

## 3. El CRUD por metadatos

### 3.1 La idea

En vez de escribir 19 pantallas, `config/tables.js` describe cada tabla:

```js
sucursal: {
  label: 'Sucursales',
  pk: ['id'],
  columns: {
    id: { type: 'number', readonly: true, form: false },
    codigo: { type: 'text', required: true },
    id_direccion: { type: 'fk', table: 'direccion', displaySql: "municipio || ' · ' || detalle" },
    ...
  }
}
```

Con eso, dos vistas (`crud/list.ejs` y `crud/form.ejs`) generan:

- la lista con búsqueda;
- el formulario con inputs, selects, FKs y booleanos;
- las etiquetas y el orden.

El repositorio arma el SQL con los nombres de la metadata y **parametriza los valores**.

### 3.2 Claves compuestas

Hay tres tablas con PK de varias columnas:

- `inventario (id_sucursal, id_producto)`
- `cliente_telefono (id_cliente, telefono)`
- `factura_detalle (id_factura, linea)`

El CRUD guarda la PK en parámetros `k1`, `k2`, ... y arma:

```sql
WHERE id_sucursal = $1 AND id_producto = $2
```

En la lista, el enlace de edición y el formulario de borrado llevan esos valores ocultos.

### 3.3 FKs y selects

Para cada columna `fk`, el formulario carga opciones con:

```sql
SELECT id, <displaySql> AS label FROM <tabla> ORDER BY label
```

La lista muestra el nombre, no el id. Ejemplo: en `factura`, `id_sucursal` muestra
“S01 · Sucursal Centro”, no `1`.

### 3.4 Seguridad

- **Valores:** siempre `$1`, `$2`; nunca concatenados.
- **Tablas y columnas:** salen de `tables.js`, no del usuario.
- **Búsqueda:** `ILIKE $1` con el término parametrizado.
- **Credenciales:** `DATABASE_URL` en `.env`, fuera de Git.

### 3.5 Errores de PostgreSQL

`routes/crud.js` traduce los códigos a mensajes en español:

| Código | Significado | Mensaje |
|---|---|---|
| `23505` | unique | “Ya existe un registro con ese valor único.” |
| `23503` | foreign key | “El registro referencia un dato que no existe o está en uso.” |
| `23514` | check | “Algún valor no cumple una regla de la base.” |
| `23502` | not null | “Falta un campo obligatorio.” |
| `22P02` | formato | “El formato de un dato no es válido.” |
| `23P01` | exclusión | “El registro se solapa con otro.” |
| `P0001` | trigger | El mensaje que lanzó el trigger |

Además, si el `CHECK` de stock falla, el mensaje dice: “La operación dejaría el stock en
negativo.”

---

## 4. La venta, paso a paso

`POST /ventas` llama a `createSale` en `src/repositories/ventas.js`.

1. **Validar cabecera:** sucursal, cliente, empleado y método.
2. **Validar empleado:** existe y pertenece a la sucursal elegida.
3. **Abrir transacción** (`withTransaction`).
4. **Insertar factura** y obtener `id`, `numero`, `fecha`.
5. **Por cada línea:**
   - buscar el producto y su precio/tasa **en la base** (no confiar en el navegador);
   - insertar `factura_detalle` con precio y tasa congelados;
   - insertar `movimiento_inventario` tipo `venta` (el trigger descuenta stock).
6. **Leer el total** de `v_factura_total` (suma de líneas + IVA).
7. **Insertar el pago** con el total y el método.
8. **Commit.** Si cualquier paso falla, `ROLLBACK`.

**Qué garantiza:**

- No hay factura sin líneas ni pago sin factura.
- El stock se descuenta en la misma transacción; si el stock no alcanza, el `CHECK`
  revierte todo.
- El total del pago es el que calculó PostgreSQL, no el que mostró el navegador.

**Lo que no hace (y hay que reconocer):**

- No hay idempotencia: si se hace doble clic en “Registrar venta”, pueden quedar dos
  facturas. Se corrige con un token único o deshabilitando el botón.
- No hay anulación/devolución completa; el esquema tiene `devolucion` en movimientos,
  pero no una pantalla.
- La venta inserta un solo pago; el esquema soporta varios, pero la UI no los divide.

---

## 5. Q4: ranking de sucursales

```sql
WITH ventas AS (
    SELECT f.id_sucursal,
           COUNT(DISTINCT f.id) AS n_facturas,
           SUM(fd.subtotal * (1 + fd.tasa_impuesto / 100)) AS total
    FROM factura f
    JOIN factura_detalle fd ON fd.id_factura = f.id
    GROUP BY f.id_sucursal
)
SELECT RANK() OVER (ORDER BY v.total DESC) AS puesto,
       s.codigo, s.nombre, d.municipio, e.nombre AS estado, r.nombre AS region,
       v.n_facturas, ROUND(v.total, 2) AS ventas
FROM ventas v
JOIN sucursal s ON s.id = v.id_sucursal
JOIN direccion d ON d.id = s.id_direccion
JOIN estado e ON e.id = d.id_estado
JOIN region r ON r.id = e.id_region
ORDER BY v.total DESC;
```

**Explicación:**

- `COUNT(DISTINCT f.id)` cuenta facturas, no líneas; sin `DISTINCT`, una factura con 5
  líneas contaría 5.
- `SUM(fd.subtotal * (1 + tasa/100))` suma el total con IVA de cada línea.
- `RANK()` da el puesto; si dos sucursales empatan, comparten puesto y se salta el
  siguiente.
- Se une con dirección/estado/región para mostrar la información de la sucursal.

---

## 6. Tus preguntas

### 1. ¿Por qué Node/Express/EJS y no React/Next?

**Respuesta:** porque el problema es de base de datos, no de frontend. Server-rendered
elimina el build, el estado del cliente y una API separada; el SQL queda visible y la app
se defiende leyendo rutas y plantillas. React/Next habría agregado una capa que no se
necesita para CRUD y consultas. Flask era la otra opción; elegimos Node por la familiaridad
del equipo con JavaScript.

### 2. ¿Cómo una sola pantalla cubre 19 tablas?

**Respuesta:** `config/tables.js` describe cada tabla (PK, columnas, tipos, FKs,
etiquetas). Las vistas `crud/list.ejs` y `crud/form.ejs` se renderizan desde esa metadata.
El repositorio arma el SQL con esos nombres y parametriza los valores. No es magia: es un
catálogo interno, no entrada del usuario.

### 3. ¿No es peligroso generar SQL dinámicamente?

**Respuesta:** los nombres de tablas y columnas salen de un objeto fijo del código; los
valores van como `$1`, `$2`. El usuario no puede inyectar una tabla ni una columna. La
búsqueda también usa parámetro. Es el mismo patrón que un ORM, pero con el SQL a la vista.

### 4. ¿Qué pasa si falla la venta a mitad de camino?

**Respuesta:** `withTransaction` hace `BEGIN` y, si cualquier paso lanza un error, hace
`ROLLBACK`. No queda factura sin pago, ni movimiento sin factura, ni stock descontado a
medias.

### 5. ¿Cómo se calcula el total?

**Respuesta:** `factura_detalle.subtotal` es una columna generada
(`cantidad * precio - descuento`) y `monto_con_impuesto` agrega el IVA. `v_factura_total`
suma las líneas. La app no guarda un total que pueda contradecir al detalle; lo lee de la
vista antes de insertar el pago.

### 6. ¿Qué pasa si el stock no alcanza?

**Respuesta:** el trigger de movimiento intenta restar; el `CHECK stock_actual >= 0` falla
y la transacción se revierte. El usuario ve “La operación dejaría el stock en negativo”.

### 7. ¿Qué pasa si el empleado no es de la sucursal?

**Respuesta:** `createSale` lo valida antes de insertar y devuelve un error de formulario.
La FK no lo detectaría, porque el empleado existe; es una regla de negocio.

### 8. ¿Cómo se manejan los errores de la base?

**Respuesta:** se capturan por código (`23505`, `23503`, `23514`, etc.) y se traducen a
mensajes en español. Los triggers lanzan `P0001` con un mensaje legible. El formulario se
vuelve a mostrar con los valores cargados.

### 9. ¿Por qué Q4 usa `RANK` y no `ORDER BY`?

**Respuesta:** `ORDER BY` ordena, pero no numera el puesto. `RANK()` calcula el puesto
según las ventas y maneja empates. `ORDER BY` se usa además para mostrar el orden.

### 10. ¿Por qué `COUNT(DISTINCT f.id)`?

**Respuesta:** porque el `JOIN` con `factura_detalle` repite la factura por cada línea. Sin
`DISTINCT`, una factura de 5 líneas contaría 5 veces. `SUM` sí debe sumar todas las
líneas.

### 11. ¿Qué pasa si no hay ventas?

**Respuesta:** Q4 devuelve una tabla vacía; la vista muestra “No hay ventas registradas”.
Las consultas no fallan por ausencia de datos.

### 12. ¿Por qué no hay login?

**Respuesta:** el enunciado no lo pide y el alcance era CRUD + consultas + base alojada.
Se podría agregar con una tabla `usuario`, sesiones y roles; no se hizo para no desviar el
tiempo. Es una mejora clara.

### 13. ¿Por qué la app no está desplegada?

**Respuesta:** el requisito 1 es que la **base** esté alojada; la app puede correr local.
Desplegarla habría agregado otro host y otro riesgo. Si se pide, se despliega en Render o
Railway con la misma `DATABASE_URL`.

### 14. ¿Qué mejorarías de la app?

**Respuesta:** idempotencia en la venta (doble clic), un trigger de detalle para que
cualquier edición de línea ajuste stock, anulación/devolución, login y un test automático
de humo. También separar pagos múltiples en la UI.

### 15. ¿Cómo se navega el CRUD?

**Respuesta:** el menú arma los enlaces desde los metadatos; `/:table` lista,
`/:table/nuevo` crea, `/:table/editar?k1=...` edita y `POST /:table/eliminar` borra. Las
tablas append-only no muestran editar/borrar; `auditoria` es solo lectura.

### 16. ¿Por qué el formulario de factura permite crearla sin líneas?

**Respuesta:** el CRUD genérico permite altas simples; la pantalla de venta es el camino
completo. Es una decisión de alcance: la factura creada por el CRUD es un registro de
administración, no una venta. Para el requisito 2, alcanza; para la operación real, se usa
`/ventas/nueva`.

---

## 7. Tu demo

1. Abrir `/ventas/nueva`.
2. Elegir sucursal, cliente, empleado de esa sucursal y método.
3. Cargar dos productos, con cantidades.
4. Guardar y mostrar la factura con total, líneas y pago.
5. Volver a Q2 y mostrar que el stock bajó.
6. Abrir Auditoría y mostrar la factura y el movimiento.
7. Abrir Q4 y mostrar el ranking; explicar `RANK` y `COUNT(DISTINCT)`.
8. Pasar a Padrón: “Padrón les muestra la auditoría y el cierre”.

**Frase de cierre:**

> “La venta demuestra las tres capas juntas: la app valida, PostgreSQL calcula el total y
> el trigger descuenta el stock. Si algo falla, la transacción no deja basura.”

---

## 8. Handoff

- Modelo, triggers, Q1, hosting → Leandro.
- Inventario, Q2, catálogos → Miguel.
- Clientes, horarios, Q3 → Neil.
- Factura, pagos, auditoría visible, QA → Padrón.
