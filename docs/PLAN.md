# Plan — Proyecto final Base de Datos 2026C

## Sistema de gestión de supermercados

**Estado:** esquema, seed, CRUD, venta y consultas implementados y probados en local
(2026-12-08). Falta aplicar el esquema en la base alojada (Neon).
**Repositorio:** https://github.com/Lejayk/supermercados-db
**Fecha:** 2026-12-06 · **Defensa:** miércoles 2026-12-09

---

## 1. Contexto

Enunciado elegido: **Supermercados**. Una asociación de inversores compró varios
supermercados y quiere un sistema común para administrarlos. Información base:
sucursales, inventarios, clientes, empleados y productos.

### Requisitos del profesor

1. La base de datos debe estar alojada en un host, **no** montada localmente.
2. La aplicación debe **insertar, actualizar y borrar** datos en **cada tabla**.
3. La aplicación debe resolver las **consultas del proyecto**.
4. Lenguaje de programación libre.

### Consultas del enunciado

- **Q1.** Mostrar los clientes con más compras realizadas en una región, con el
  producto que más han comprado.
- **Q2.** Mostrar los inventarios de una sucursal.
- **Q3.** Mostrar los horarios de los empleados y rankearlos según la cantidad de
  compras que facturaron.
- **Q4.** Rankear las sucursales con mayores ventas y mostrar su información.

### Punto de partida

El diagrama `ModeladoSuperMercado (1.2).drawio`, heredado de otro grupo, se toma como
**punto de partida conceptual**, no como modelo listo para implementar. La sección 2
explica por qué no alcanza y qué se conserva.

---

## 2. Diagnóstico crítico del diagrama heredado

El diagrama es un **boceto incompleto**, no un modelo implementable. El problema no es
de prolijidad: es estructural. **Ninguna de las cuatro consultas se puede responder
con esas entidades.**

### 2.1 Errores estructurales

1. **`CLIENTES` está dibujada pero huérfana.** No tiene una sola arista. Los datos que
   deberían ser del cliente (`nombre_completo`, `cedula_o_rif`, `correo`, `telefono`)
   están colgados de `ENTE`. Es decir: la entidad que se llama CLIENTES no participa
   del modelo y la que participa no se llama cliente. No hay clave de cliente.
2. **Las cardinalidades no existen.** Los `1` y `N` son cajas de texto sueltas, sin
   conectar a las aristas. `TRABAJA` sale de SUCURSALES y termina en una caja `1`
   flotante: no llega a EMPLEADO. No se puede defender una cardinalidad que no está
   declarada.
3. **El inventario está en el lugar equivocado.** `stock_actual`, `stock_minimo` y
   `ubicacion` cuelgan de PRODUCTO. El stock es **por sucursal y por producto**: el
   mismo producto tiene 20 unidades en una sucursal y 0 en otra. Sin una entidad
   INVENTARIO, **Q2 no se puede responder** y tampoco existen alertas de reposición
   por sucursal.
4. **No hay detalle de factura.** `registra` conecta FACTURA con PRODUCTO directamente,
   sin cantidad, sin precio de venta y sin impuesto. No se sabe cuántas unidades se
   vendieron de cada producto. **Q1 (producto más comprado) es imposible** y
   `monto_total` queda como un número mágico que no se puede recalcular.
5. **La factura no sabe en qué sucursal se emitió.** `EMITE` va de EMPLEADO a FACTURA;
   no hay relación SUCURSAL–FACTURA. **Q4 (rankear sucursales por ventas) es imposible**
   y tampoco se puede saber dónde trabaja cada empleado.
6. **No existe REGIÓN.** La dirección es un atributo de texto (`direccion`,
   `DIRECCION`). **Q1 pide "en una región"**; sin región/estado/municipio no hay filtro
   posible.
7. **No existe HORARIO.** **Q3 pide los horarios de los empleados**; no hay entidad,
   ni días, ni horas. La consulta no se puede ni empezar.
8. **Pago mal modelado.** `METODO DE PAGO` tiene `IDPAGO` y `tasa`. Eso mezcla tres
   cosas distintas: catálogo de métodos (efectivo, tarjeta, Pago Móvil), transacción de
   pago (monto, fecha, referencia) y tasa de cambio. `PAGA` no guarda monto ni fecha,
   así que no se puede auditar un pago.
9. **El IVA no está modelado.** `TIENEIVA` es una elipse colgada de PRODUCTO, como si
   fuera un atributo booleano. No hay tasa, no hay impuesto por línea y no hay forma de
   congelar el IVA al momento de la venta.
10. **`EMPRESA` está vacía y "vende" productos.** Su único atributo es `d` y se conecta
    a PRODUCTO con `VENDE`. Si es un proveedor, falta la compra; si es un cliente
    jurídico, la relación está al revés. No se entiende qué representa.
11. **Problemas de 1FN y de identificadores.** `telefono` es multivaluado (va a tabla
    propia), `cedula_o_rif` mezcla persona natural y jurídica en un solo campo, y las
    direcciones son texto libre. Varias entidades no tienen clave primaria declarada
    (`ENTE`, `EMPLEADO`, `EMPRESA`, `CLIENTES`, `METODO DE PAGO`).
12. **Nombres inconsistentes.** `SUCURSALES` en plural y `PRODUCTO` en singular;
    `IDSUCURSAL`, `id_producto`, `id_factura`, `IDPAGO`; `registra` en minúscula;
    `TIENEIVA` sin espacio; marcadores `d` repetidos. No es estético: complica el
    pasaje a tablas y la defensa.

### 2.2 Las cuatro consultas contra el diagrama heredado

| Consulta | Qué falta | Resultado |
|---|---|---|
| Q1 clientes por región + producto top | REGIÓN, detalle de factura, cliente conectado | Imposible |
| Q2 inventario de una sucursal | INVENTARIO (stock por sucursal y producto) | Imposible |
| Q3 horarios + ranking de facturación | HORARIO y SUCURSAL en la factura | Imposible |
| Q4 ranking de sucursales por ventas | SUCURSAL en la factura | Imposible |

### 2.3 Qué se conserva

- El alcance del enunciado: sucursales, inventarios, clientes, empleados y productos.
- La idea general de factura, pago y producto.
- La notación de Chen como referencia visual.

**El resto se rehace.** No es un parche: el stock mal ubicado, la factura sin detalle y
la factura sin sucursal obligan a rediseñar el núcleo transaccional. Ese rediseño se
documenta y se defiende; no se oculta.

---

## 3. Modelo de datos corregido

### 3.1 Decisiones de diseño

1. **REGION → ESTADO → DIRECCION.** Una región agrupa estados; una dirección tiene
   estado, municipio, parroquia y detalle. La región se obtiene por la dirección de la
   sucursal donde se emitió la factura (Q1). Se evita guardar "región" como texto.
2. **INVENTARIO con clave compuesta** (`id_sucursal`, `id_producto`): stock actual,
   stock mínimo y ubicación física dentro de la sucursal.
3. **FACTURA con sucursal, cliente y empleado.** La sucursal responde Q4; el empleado
   que factura responde Q3; el cliente responde Q1.
4. **FACTURA_DETALLE** con cantidad, precio unitario, descuento y tasa de impuesto
   **congelados al momento de la venta**. El subtotal se calcula; el total de la factura
   es una vista, no un número almacenado que pueda contradecir al detalle.
5. **PAGO como transacción** (factura, método, monto, fecha, referencia). El catálogo
   `metodo_pago` queda separado.
6. **IMPUESTO como catálogo** y `producto.id_impuesto`. La tasa se copia a la línea de
   factura para que un cambio futuro de IVA no reescriba la historia.
7. **CLIENTE con tipo de documento** (`V`, `E`, `J`, `G`) y documento único por tipo.
   Teléfonos en tabla aparte.
8. **EMPLEADO con sucursal y cargo**; **HORARIO** semanal por empleado.
9. **MOVIMIENTO_INVENTARIO append-only** como libro de entradas y salidas; el stock
   actual es un saldo mantenido por trigger. Todo cambio de stock tiene un movimiento
   que lo explica.
10. **AUDITORÍA genérica** con trigger en todas las tablas operativas.

### 3.2 Tablas (19)

| Grupo | Tabla | Para qué |
|---|---|---|
| Geografía | `region` | Agrupa estados (Q1) |
| Geografía | `estado` | Estado federal de una dirección |
| Geografía | `direccion` | Estado, municipio, parroquia, detalle |
| Catálogos | `categoria` | Categoría de producto |
| Catálogos | `impuesto` | IVA y otras tasas |
| Catálogos | `cargo` | Cargo del empleado |
| Catálogos | `metodo_pago` | Efectivo, tarjeta, Pago Móvil, etc. |
| Núcleo | `sucursal` | Código, nombre, dirección, teléfono, estado |
| Núcleo | `cliente` | Natural o jurídico, documento, dirección |
| Núcleo | `cliente_telefono` | Teléfonos del cliente (1FN) |
| Núcleo | `empleado` | Cédula, nombres, sucursal, cargo, ingreso |
| Núcleo | `horario` | Día y horas de trabajo (Q3) |
| Núcleo | `producto` | Código de barras, nombre, categoría, impuesto, precio |
| Núcleo | `inventario` | Stock por sucursal y producto (Q2) |
| Ventas | `factura` | Sucursal, cliente, empleado, fecha (Q1, Q3, Q4) |
| Ventas | `factura_detalle` | Líneas con cantidad, precio e IVA congelados |
| Ventas | `pago` | Pago de una factura |
| Inventario | `movimiento_inventario` | Libro append-only de entradas y salidas |
| Auditoría | `auditoria` | Cambios de todas las tablas (JSONB) |

Notas:

- PK simple `id` autoincremental, salvo claves compuestas de `inventario`,
  `cliente_telefono` y `factura_detalle`.
- FKs nombradas `id_<tabla>`.
- Estados y tipos con `CHECK`, no `ENUM`, para poder ampliarlos sin migración de tipo.
- `factura` no guarda totales: se calculan en `v_factura_total` a partir del detalle.
- `factura_detalle.subtotal` y `monto_con_impuesto` son columnas generadas.

### 3.3 Reglas de integridad

- `inventario.stock_actual >= 0`; alerta cuando `stock_actual < stock_minimo`.
- `producto.precio_unitario >= 0`; `impuesto.tasa` entre 0 y 100.
- `horario`: `hora_inicio < hora_fin`; sin solapamientos por empleado y día.
- `cliente`: documento único por tipo; correo con formato válido.
- `factura_detalle`: cantidad > 0; precio y tasa se copian del producto al insertar.
- **Flujo de venta:** la pantalla de venta inserta factura, líneas, pago y movimientos de
  inventario en una sola transacción. El trigger de movimiento actualiza
  `inventario.stock_actual` y rechaza stock negativo; `movimiento_inventario` es
  append-only.
- **Totales:** vista `v_factura_total` (subtotal + impuesto por factura).
- **Borrado:** `RESTRICT` en entidades fuertes (sucursal, producto, cliente, empleado,
  factura) y `CASCADE` en dependientes (teléfonos, horarios, detalle, pagos). La app
  ofrece archivar cuando el registro tiene historia.

### 3.4 Auditoría e historial append-only

- `auditoria` (`id`, `tabla`, `operacion` I/U/D, `id_registro`, `datos_antes` JSONB,
  `datos_despues` JSONB, `usuario`, `registrado_en`).
- Función genérica `fn_auditar()` + trigger `AFTER INSERT/UPDATE/DELETE` en las 18 tablas
  operativas.
- **Append-only estricto** en `auditoria` y `movimiento_inventario`: sin `UPDATE` ni
  `DELETE` (permisos + trigger de bloqueo).
- Las tablas operativas sí se actualizan y borran (lo exige el requisito 2); cada cambio
  queda en la auditoría. La distinción para la defensa: **la historia es append-only,
  la operación no**.
- Al borrar una fila, `datos_antes` permite reconstruirla; el borrado no destruye la
  historia.
- Vista `v_auditoria` legible para mostrar en la aplicación.

### 3.5 Datos semilla

Cadena ficticia con nombres venezolanos: 3 regiones, 6 estados, 8 sucursales,
30 clientes, 25 empleados con horarios, 8 categorías, 60 productos, inventario en todas
las sucursales, ~500 facturas de 12 meses con 1 a 6 líneas, pagos y movimientos de
inventario. Seed determinista en `scripts/seed.js` (PRNG con semilla fija), reproducible
desde cero con `npm run db:reset`.

---

## 4. Consultas obligatorias

### Q1 — Clientes con más compras en una región y su producto top

Región = región de la sucursal donde se emitió la factura. Producto top = más unidades
compradas. Se usan CTE y `ROW_NUMBER()`.

```sql
WITH compras AS (
  SELECT f.id_cliente, COUNT(*) AS n_compras
  FROM factura f
  JOIN sucursal s  ON s.id = f.id_sucursal
  JOIN direccion d ON d.id = s.id_direccion
  JOIN estado e    ON e.id = d.id_estado
  WHERE e.id_region = $1
  GROUP BY f.id_cliente
),
productos AS (
  SELECT f.id_cliente, fd.id_producto, SUM(fd.cantidad) AS unidades,
         ROW_NUMBER() OVER (
           PARTITION BY f.id_cliente
           ORDER BY SUM(fd.cantidad) DESC
         ) AS rn
  FROM factura f
  JOIN factura_detalle fd ON fd.id_factura = f.id
  JOIN sucursal s  ON s.id = f.id_sucursal
  JOIN direccion d ON d.id = s.id_direccion
  JOIN estado e    ON e.id = d.id_estado
  WHERE e.id_region = $1
  GROUP BY f.id_cliente, fd.id_producto
)
SELECT c.nombre, co.n_compras, p.nombre AS producto_top, pr.unidades
FROM compras co
JOIN cliente c ON c.id = co.id_cliente
LEFT JOIN productos pr ON pr.id_cliente = co.id_cliente AND pr.rn = 1
LEFT JOIN producto p   ON p.id = pr.id_producto
ORDER BY co.n_compras DESC
LIMIT 20;
```

### Q2 — Inventario de una sucursal

```sql
SELECT p.codigo_barras, p.nombre, cat.nombre AS categoria,
       i.stock_actual, i.stock_minimo, i.ubicacion,
       ROUND(i.stock_actual * p.precio_unitario, 2) AS valor_stock,
       CASE WHEN i.stock_actual < i.stock_minimo THEN 'REPONER' ELSE 'OK' END AS alerta
FROM inventario i
JOIN producto p    ON p.id = i.id_producto
JOIN categoria cat ON cat.id = p.id_categoria
WHERE i.id_sucursal = $1
ORDER BY cat.nombre, p.nombre;
```

### Q3 — Horarios y ranking de facturación por empleado

```sql
WITH facturado AS (
  SELECT id_empleado, COUNT(*) AS n_facturas,
         RANK() OVER (ORDER BY COUNT(*) DESC) AS puesto
  FROM factura
  GROUP BY id_empleado
)
SELECT e.nombres || ' ' || e.apellidos AS empleado,
       s.nombre AS sucursal,
       string_agg(
         CASE h.dia_semana
           WHEN 1 THEN 'Lun' WHEN 2 THEN 'Mar' WHEN 3 THEN 'Mié'
           WHEN 4 THEN 'Jue' WHEN 5 THEN 'Vie' WHEN 6 THEN 'Sáb'
           WHEN 7 THEN 'Dom'
         END || ' ' ||
         to_char(h.hora_inicio, 'HH24:MI') || '-' ||
         to_char(h.hora_fin, 'HH24:MI'),
         ', ' ORDER BY h.dia_semana, h.hora_inicio
       ) AS horario,
       COALESCE(f.n_facturas, 0) AS facturas,
       f.puesto
FROM empleado e
JOIN sucursal s ON s.id = e.id_sucursal
LEFT JOIN horario h ON h.id_empleado = e.id
LEFT JOIN facturado f ON f.id_empleado = e.id
GROUP BY e.id, e.nombres, e.apellidos, s.nombre, f.n_facturas, f.puesto
ORDER BY f.puesto NULLS LAST, e.apellidos;
```

### Q4 — Ranking de sucursales por ventas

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
       s.codigo, s.nombre,
       d.municipio, e.nombre AS estado, r.nombre AS region,
       v.n_facturas, ROUND(v.total, 2) AS ventas
FROM ventas v
JOIN sucursal s  ON s.id = v.id_sucursal
JOIN direccion d ON d.id = s.id_direccion
JOIN estado e    ON e.id = d.id_estado
JOIN region r    ON r.id = e.id_region
ORDER BY v.total DESC;
```

---

## 5. Aplicación

### Stack

**Node.js + Express + `pg` + EJS.** Motivos: el equipo ya trabaja JavaScript, un solo
lenguaje, render del lado del servidor sin build y SQL visible para la defensa.
Alternativa descartada: Flask (menos familiar para el equipo).

La aplicación corre en **local** y se conecta a la base alojada; no se despliega. El
profesor exige host únicamente para la base de datos.

### Arquitectura

```
src/
  server.js
  config/          variables y metadatos de tablas
  db/              pool, transacciones, helpers
  repositories/    SQL por tabla y por consulta
  routes/          CRUD y consultas
  views/           layout, partials, CRUD genérico, consultas
  public/          CSS y JS mínimo
```

- **CRUD por metadatos:** `config/tables.js` describe tabla, PK, columnas, tipos, FKs,
  etiquetas y columnas de solo lectura. Una vista de lista y una de formulario generan
  el CRUD de las 19 tablas. Cumple el requisito 2 sin escribir 19 pantallas a mano.
- **Pantalla de venta:** factura con líneas dinámicas, cálculo de subtotal/IVA/total y
  transacción única. Es la pantalla que se muestra en la defensa.
- **Consultas Q1–Q4** con filtros por región, sucursal y empleado.
- **Auditoría** con filtros por tabla, operación y fecha.
- **Validación** del lado del servidor; errores de PostgreSQL mapeados a mensajes en
  español (`23505` único, `23503` FK, `23514` CHECK, `23P01` solapamiento).
- **Seguridad:** consultas parametrizadas, credenciales en `.env`, sin SQL concatenado.
- **UI:** español, sidebar (Sucursales, Clientes, Empleados, Productos, Inventario,
  Ventas, Consultas, Auditoría), tablas con búsqueda y formularios accesibles.

---

## 6. Base de datos alojada

**Estado: cumplido.** La base de la entrega está en **Neon** (PostgreSQL 18.7, AWS US
East 1). Se ejecutaron `npm run db:reset` y `npm run db:verify`; `/health` devuelve
`dbHost`. El PostgreSQL 17 local quedó como entorno de desarrollo.

Opciones evaluadas: **Neon** (elegida), Supabase, Railway/Aiven.

Pasos de referencia:

1. Crear el proyecto y la base.
2. Copiar la cadena de conexión (`DATABASE_URL`, con `sslmode=require`).
3. Aplicar el esquema y el seed con `npm run db:reset` (usa `pg`, no hace falta `psql`).
4. Verificar la conexión desde la app y desde otra red.
5. Compartir las credenciales por canal privado; **nunca** en el repositorio.

`.env.example` documenta las variables; `.env` queda fuera de Git.

---

## 7. Repositorio y colaboración

**Repositorio:** `supermercados-db` · público ·
https://github.com/Lejayk/supermercados-db

Estructura:

```
README.md
CONTRIBUTING.md
docs/PLAN.md
docs/BACKLOG.md
docs/modelo-er.drawio
docs/modelo-er.png
docs/defensa/GUIA-GENERAL.md
docs/defensa/GUIA-LEANDRO-JAY.md
docs/defensa/GUIA-SANTIAGO-LANDAETA.md
docs/defensa/GUIA-MIGUEL-LUZARDO.md
docs/defensa/GUIA-NEILTO-GANDHI.md
docs/defensa/GUIA-SANTIAGO-PADRON.md
docs/modelo.md          (se completa al implementar)
db/01_schema.sql
db/queries/q1..q4.sql
scripts/db-reset.js
scripts/seed.js
src/
.env.example
.gitignore
package.json
```

Flujo: `main` estable + ramas `feat/*` + PR con al menos una revisión. Issues para
repartir trabajo. Los compañeros se agregan como colaboradores (hacen falta sus usuarios
de GitHub).

---

## 8. Estado y cronograma (defensa miércoles 9)

| Fecha | Estado |
|---|---|
| Dom 6 | Plan, repositorio y esquema v1 |
| Lun 7 | Seed, consultas y base de la app |
| Mar 8 | CRUD, venta, auditoría y pruebas locales |
| Mié 9 | Conectar Neon y defensa |

Criterios de aceptación: el esquema carga limpio en el host; cada tabla se puede
listar/crear/editar/borrar; las 4 consultas devuelven datos reales; la auditoría muestra
los cambios; la app corre con `npm start` y un `.env` propio.

---

## 9. Riesgos

- **19 tablas y una pantalla de venta en 3 días:** se mitiga con CRUD por metadatos y
  seed generado. La pantalla de venta es la única pieza que se escribe a mano.
- **Triggers de stock y auditoría:** pueden complicar la carga inicial; el seed se
  prueba desde cero y en orden.
- **Hosting:** la cuenta y la cadena de conexión son el primer bloqueo; se resuelven hoy.
- **Diferencia entre el diagrama heredado y el modelo:** se documenta y se defiende como
  decisión de implementación, no se esconde.
- **Internet en la defensa:** tener capturas y un plan B de conexión (móvil).
- **Encoding:** los archivos se editan en UTF-8 con la herramienta del editor, no con
  PowerShell, para no romper acentos.

---

## 10. Decisiones abiertas

- [x] Cuenta de Neon y base alojada; cadena verificada con `db:reset`.
- [ ] Usuarios de GitHub de los compañeros para colaborar.
- [x] Q1 confirmada: región de la sucursal; producto top por unidades.
- [x] Aplicación local; solo la base de datos se aloja (decisión 2026-12-06).
- [ ] Compras y proveedores quedan fuera de alcance (el enunciado no los pide); se
      declara en la defensa.

---

## 11. Referencias

- Enunciado del profesor (TXT): opciones Obras / Pokémon / Supermercados y sus consultas.
- `ModeladoSuperMercado (1.2).drawio`: punto de partida, con las limitaciones de la
  sección 2.
- A2 Softway y ERP de supermercados: referencia funcional, sin copiar código.
