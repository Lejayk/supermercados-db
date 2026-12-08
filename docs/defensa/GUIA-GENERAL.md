# Guía general de defensa — Supermercados

**Proyecto:** Sistema de gestión de supermercados  
**Materia:** Base de Datos 2026C · Universidad Rafael Urdaneta  
**Defensa:** miércoles 9 de diciembre de 2026  
**Repositorio:** https://github.com/Lejayk/supermercados-db  
**Diagrama:** `docs/modelo-er.png` (vista) · `docs/modelo-er.drawio` (editable)

> **Cómo usar esta guía.** Esta es la guía común. Léela completa una vez. Después cada
> integrante estudia su guía individual y practica sus preguntas tapando la respuesta.
> Ten abierto el diagrama y, si se puede, la aplicación mientras lees.
>
> **La idea que hay que transmitir.** No hicimos “una app que usa una base”: diseñamos la
> base para que las cuatro consultas del enunciado se puedan responder, y después
> construimos la aplicación alrededor de ese modelo. El diagrama heredado fue el punto de
> partida, no el resultado.
>
> **Bloqueante antes de la defensa.** El profesor exige que la base esté **alojada**, no
> local. El código ya está listo para Neon: hay que crear el proyecto, cambiar
> `DATABASE_URL` y correr `npm run db:reset`. Si eso no está hecho, el requisito 1 queda
> en deuda. No se debe decir que está alojada si no lo está.

---

## 1. El caso y los tres requisitos

Una asociación de inversores compró varios supermercados y quiere administrarlos con un
solo sistema. La información base es: **sucursales, inventarios, clientes, empleados y
productos**. El profesor pidió una aplicación conectada a la base, con tres condiciones:

| Requisito | Cómo lo cumple el proyecto | Dónde se muestra |
|---|---|---|
| 1. Base alojada en un host, no local | PostgreSQL en Neon; la app se conecta por `DATABASE_URL` | Host de la cadena, panel de Neon, `db:reset` remoto |
| 2. Insertar, actualizar y borrar en cada tabla | CRUD por metadatos para las 17 tablas operativas; la venta cubre factura, detalle, pago y movimiento | Recorrido por el menú y una venta en vivo |
| 3. Resolver las consultas del proyecto | Q1–Q4 en pantallas propias | Menú Consultas |
| 4. Lenguaje libre | Node.js + Express + EJS + `pg` | `src/` y `package.json` |

**Las cuatro consultas del enunciado:**

- **Q1.** Clientes con más compras en una región, con el producto que más compraron.
- **Q2.** Inventario de una sucursal.
- **Q3.** Horarios de los empleados y ranking por cantidad de compras facturadas.
- **Q4.** Ranking de sucursales por ventas, con su información.

---

## 2. El resultado final, en números

- **19 tablas** y **21 claves foráneas**.
- **17 tablas operativas** con CRUD completo; **2 libros append-only**
  (`auditoria` y `movimiento_inventario`).
- **500 facturas**, **1.777 líneas**, **2.257 movimientos** de inventario y alrededor de
  **8.000 registros de auditoría** en el seed.
- **4 consultas** con filtros y SQL visible en `db/queries/`.
- **1 pantalla de venta** transaccional.
- **1 diagrama** físico en draw.io, con vista PNG.
- Aplicación **local**; base **preparada para Neon** (pendiente de cargar si todavía no
  está creada).

**Tablas por grupo lógico:**

| Grupo | Tablas | Para qué |
|---|---|---|
| Geografía | `region`, `estado`, `direccion` | Región de Q1, direcciones de sucursales y clientes |
| Catálogos | `categoria`, `impuesto`, `cargo`, `metodo_pago` | Valores reutilizables y validados por FK |
| Comercial | `sucursal`, `cliente`, `cliente_telefono` | Dónde se vende y a quién |
| Personal | `empleado`, `horario` | Quién factura y cuándo trabaja |
| Productos | `producto`, `inventario` | Qué se vende y cuánto hay por sucursal |
| Ventas | `factura`, `factura_detalle`, `pago`, `movimiento_inventario` | La operación y su historia |
| Auditoría | `auditoria` | El antes y después de cada cambio |

> El diagrama agrupa `categoria` e `impuesto` dentro de “Productos”, `cargo` dentro de
> “Personal” y `metodo_pago` dentro de “Ventas”. Son los mismos 19 objetos, agrupados por
> dominio.

---

## 3. Cómo se hizo, paso a paso

### 3.1 Leer el enunciado y el draw.io heredado

El enunciado traía tres casos (obras, Pokémon y supermercados). El proyecto asignado fue
**supermercados**. El draw.io que pasó el profesor era del caso de supermercados y se
tomó como **punto de partida conceptual**.

### 3.2 Diagnosticar el diagrama heredado

El diagrama era un boceto, no un modelo implementable. Los problemas estructurales:

1. `CLIENTES` estaba dibujada pero sin una sola relación; los datos del cliente vivían en
   `ENTE`.
2. Las cardinalidades eran cajas `1`/`N` sueltas; `TRABAJA` ni siquiera llegaba a
   `EMPLEADO`.
3. `stock_actual`, `stock_minimo` y `ubicacion` colgaban de `PRODUCTO`: el stock es por
   **sucursal y producto**, no por producto.
4. No había detalle de factura: `FACTURA`–`PRODUCTO` directo, sin cantidad, precio ni IVA.
5. La factura no tenía sucursal: no se podía rankear sucursales.
6. No existían `REGION` ni `HORARIO`: Q1 y Q3 no tenían de dónde salir.
7. `METODO DE PAGO` mezclaba catálogo, transacción y tasa; `TIENEIVA` era un booleano;
   `EMPRESA` estaba vacía y “vendía” productos.

**Consecuencia:** ninguna de las cuatro consultas se podía responder con ese diagrama.
Por eso se conservó el alcance y se rediseñó el núcleo transaccional.

### 3.3 Decidir el alcance

Entra: sucursales, inventario por sucursal, clientes, empleados con horarios, productos,
facturas con detalle, pagos, movimientos de inventario y auditoría.

Queda fuera, y se declara: compras y proveedores, devoluciones/anulaciones, login y
roles, reportes PDF, conversión de moneda por tasa y despliegue de la aplicación. El
profesor solo exige host para la base.

### 3.4 Diseñar el modelo físico

Las correcciones principales:

- `REGION → ESTADO → DIRECCION`: Q1 necesita una región real.
- `INVENTARIO` con clave compuesta `(id_sucursal, id_producto)`: el stock es por local.
- `FACTURA` con sucursal, cliente y empleado: Q4, Q1 y Q3.
- `FACTURA_DETALLE` con cantidad, precio y tasa de IVA **congelados**: Q1 y totales.
- `PAGO` separado de `METODO_PAGO`: una transacción no es un catálogo.
- `HORARIO` semanal: Q3.
- `MOVIMIENTO_INVENTARIO` append-only y `AUDITORIA` con trigger JSONB.
- Totales de factura en vista, no almacenados: `v_factura_total`.

### 3.5 Implementar la base

`db/01_schema.sql` crea las 19 tablas, las claves, los `CHECK`, las vistas, las funciones
y los triggers. `scripts/seed.js` genera datos deterministas. `npm run db:reset` recrea
todo desde cero en una sola transacción.

### 3.6 Construir la aplicación

Node.js + Express + EJS + `pg`, render del lado del servidor, sin build. El CRUD se genera
desde `src/config/tables.js` (metadatos); la venta se escribe a mano; las consultas leen
SQL desde `db/queries/`.

### 3.7 Probar y preparar la defensa

Se probó: `/health`, las 19 tablas, alta/edición/borrado, una venta real, descuento de
stock, las 4 consultas y la auditoría. Se exportó el diagrama y se armó este paquete de
guías.

---

## 4. Lluvia de ideas y decisiones

| Tema | Decisión | Alternativa descartada | Por qué |
|---|---|---|---|
| Punto de partida | Auditar el drawio heredado y rediseñar el núcleo | Usarlo tal cual | No respondía ninguna consulta |
| Base de datos | PostgreSQL en Neon | Solo local | Requisito 1 del profesor |
| Aplicación | Local, server-rendered | Desplegarla también | Solo la base debe estar alojada |
| Stack | Node + Express + EJS + `pg` | React/Next o Flask | Un lenguaje, sin build, SQL visible para defender |
| CRUD | Metadatos + vistas genéricas | 19 pantallas a mano | Tiempo y consistencia |
| Historia | Trigger de auditoría con JSONB + libros append-only | Logs de la app | La app no puede olvidar auditar |
| Factura | Detalle con precio e IVA congelados | Un `monto_total` en la cabecera | El total se puede recalcular y no se contradice |
| Inventario | Por sucursal y producto | `stock` en `producto` | El mismo producto tiene distinto stock por local |
| Región | `region`/`estado`/`direccion` | Un texto “región” | Q1 y direcciones normalizadas |
| Pagos | Tabla `pago` + catálogo `metodo_pago` | Método dentro de la factura | Una factura puede tener varios pagos |
| Seed | Script determinista | Cargar datos a mano | Reproducible y con volumen para rankings |
| Diagrama | draw.io agrupado por dominio | El drawio heredado | Claridad para la defensa |
| App desplegada | No | Sí | El requisito es solo la base |

**Limitaciones que reconocemos (y cómo se corrigen):**

- `auditoria` y `movimiento_inventario` son append-only: no tienen edición ni borrado
  desde la app. Es una decisión de integridad. Si se exigiera CRUD literal, se podría
  habilitar una pantalla de administración, pero se perdería la trazabilidad.
- La pantalla de venta es el camino canónico para descontar stock. Si alguien edita una
  línea de `factura_detalle` por el CRUD genérico, el stock no se ajusta; la mejora es un
  trigger en el detalle.
- No hay login ni roles.
- No hay compras/proveedores ni anulación de facturas.
- Q1 desempata el producto más comprado de forma arbitraria si hay empate; se puede
  desempatar por id o nombre.
- La FK compuesta de `movimiento_inventario` se documenta como nota en el diagrama para
  no cruzar todo el dibujo con una línea.

---

## 5. La aplicación en una página

```
Navegador
   │  formularios y enlaces
   ▼
Express + EJS  ──────────────►  src/config/tables.js (metadatos del CRUD)
   │                                   │
   │  SQL parametrizado                │  lista / formulario genéricos
   ▼                                   ▼
pg Pool  ─────────────────────►  PostgreSQL (Neon)
   │                                   │
   │  venta: transacción               │  triggers:
   │  factura + detalle + pago         │  · auditoría JSONB
   │  + movimiento                     │  · stock desde movimientos
   ▼                                   ▼
v_factura_total, v_auditoria, db/queries/q1..q4.sql
```

**Módulos visibles en el menú:** Inicio · Operación (Sucursales, Clientes, Teléfonos,
Empleados, Horarios, Productos, Inventario) · Ventas (Facturas, Detalle, Pagos,
Movimientos) · Catálogos · Geografía · Auditoría · Consultas.

**Archivos que conviene saber ubicar:**

| Archivo | Qué contiene |
|---|---|
| `db/01_schema.sql` | Tablas, claves, CHECK, vistas, funciones y triggers |
| `db/queries/q1..q4.sql` | Las cuatro consultas |
| `scripts/seed.js` | Datos deterministas |
| `src/config/tables.js` | Metadatos del CRUD |
| `src/repositories/crud.js` | SQL genérico de listar/crear/editar/borrar |
| `src/repositories/ventas.js` | Transacción de venta y detalle |
| `src/repositories/consultas.js` | Carga y ejecuta las consultas |
| `src/routes/` | Rutas de CRUD, ventas, consultas y auditoría |
| `docs/modelo-er.drawio` | Diagrama editable |

---

## 6. Las cuatro consultas

| Consulta | Qué hace | Recurso SQL | Encargado |
|---|---|---|---|
| Q1 | Clientes con más compras en una región y su producto top | CTE + `ROW_NUMBER()` | Leandro |
| Q2 | Inventario de una sucursal, con alerta de reposición | `JOIN` + `CASE` | Miguel |
| Q3 | Horarios y ranking de empleados por facturas | `string_agg`, `LEFT JOIN`, `RANK()` | Neil |
| Q4 | Ranking de sucursales por ventas | `SUM`, `COUNT(DISTINCT)`, `RANK()` | Landaeta |

---

## 7. Reparto de la defensa

La dificultad está repartida a propósito: Leandro toma el núcleo de datos y hosting;
Landaeta la aplicación y la venta; los otros tres toman bloques acotados y verificables.

| Persona | Bloque | Nivel | Tablas / archivos | Consulta | Demo |
|---|---|---|---|---|---|
| **Leandro Jay** | Apertura, modelo, integridad, auditoría, hosting | Núcleo | Las 19 tablas, `01_schema.sql`, triggers, `q1` | Q1 | Mapa, auditoría, Q1, Neon |
| **Santiago Landaeta** | Aplicación, CRUD, venta, Q4 | Alto | `server.js`, `tables.js`, `crud.js`, `ventas.js`, `q4` | Q4 | Venta en vivo, stock, Q4 |
| **Miguel Luzardo** | Geografía, catálogos, inventario | Medio | `region`, `estado`, `direccion`, catálogos, `inventario` | Q2 | Q2 y movimiento de stock |
| **Neilto Gandhi** | Clientes, personal, horarios | Medio | `cliente`, `cliente_telefono`, `empleado`, `horario` | Q3 | Q3 y alta de horario |
| **Santiago Padrón** | Documentos de venta, pagos, auditoría visible, QA | Medio | `factura`, `factura_detalle`, `pago`, `auditoria` | Apoya Q4 | Factura, auditoría, cierre |

### Guion sugerido (15 minutos)

| Minutos | Quién | Qué |
|---|---|---|
| 0–2 | Leandro | Caso, requisitos y diagnóstico del drawio heredado |
| 2–5 | Leandro | Modelo de 19 tablas, triggers, auditoría y Q1 |
| 5–7 | Miguel | Geografía, catálogos, inventario y Q2 |
| 7–9 | Neil | Clientes, personal, horarios y Q3 |
| 9–12 | Landaeta | App, CRUD, venta transaccional y Q4 |
| 12–14 | Padrón | Factura, pagos, auditoría visible y pruebas |
| 14–15 | Leandro | Cierre: resultado, límites y mejoras |

Si el profesor pide otro orden, se adapta: primero se muestra la app, después se explica
el modelo. Lo importante es que cada uno tenga su bloque y sepa a quién pasarle la
pregunta.

---

## 8. Mapa de preguntas y responsable

| # | Pregunta probable | Responde |
|---|---|---|
| 1 | ¿Por qué no usaron el drawio heredado tal cual? | Leandro |
| 2 | ¿Qué le faltaba a ese diagrama? | Leandro |
| 3 | ¿Cómo garantizan la integridad de los datos? | Leandro |
| 4 | ¿Cómo funciona la auditoría? | Leandro / Padrón |
| 5 | ¿Cómo se actualiza el stock? | Leandro / Miguel |
| 6 | ¿Por qué Q1 usa CTE y `ROW_NUMBER`? | Leandro |
| 7 | ¿Cómo cubre el CRUD las 19 tablas? | Landaeta |
| 8 | ¿Qué pasa si falla una venta a mitad de camino? | Landaeta |
| 9 | ¿Cómo se calcula el total de una factura? | Landaeta |
| 10 | ¿Por qué Q4 usa `RANK`? | Landaeta |
| 11 | ¿Por qué el inventario no está en `producto`? | Miguel |
| 12 | ¿Cómo se calcula la alerta de Q2? | Miguel |
| 13 | ¿Por qué categorías, impuestos y cargos son tablas? | Miguel |
| 14 | ¿Por qué los teléfonos están en otra tabla? | Neil |
| 15 | ¿Cómo se arma el ranking de Q3? | Neil |
| 16 | ¿Por qué el horario es una tabla aparte? | Neil |
| 17 | ¿Por qué el detalle de factura guarda precio e IVA? | Padrón |
| 18 | ¿Por qué los pagos están separados del método? | Padrón |
| 19 | ¿Se puede borrar la auditoría? ¿Y una factura? | Padrón / Leandro |
| 20 | ¿Qué probaron y qué faltaría? | Padrón |
| 21 | ¿La base está alojada? ¿Cómo lo prueban? | Leandro |
| 22 | ¿Qué es lo más débil del proyecto? | Leandro |
| 23 | ¿Por qué no hay login? | Landaeta |
| 24 | ¿Qué agregarían con una semana más? | Cualquiera, según su bloque |

---

## 9. Demo en vivo (orden recomendado)

1. **Inicio:** mostrar los contadores (8 sucursales, 30 clientes, 25 empleados,
   60 productos, 500 facturas y ventas acumuladas).
2. **Q2:** elegir una sucursal y mostrar un producto en `REPONER`.
3. **Q3:** mostrar horarios y el ranking; señalar que un empleado sin facturas aparece
   con 0.
4. **Venta:** elegir sucursal, cliente, empleado y método; cargar dos productos; guardar.
   Mostrar la factura, el total y el pago.
5. **Stock:** volver a Q2 y mostrar que el stock bajó; abrir el movimiento generado.
6. **Auditoría:** filtrar por `factura` o `movimiento_inventario` y abrir el JSON
   antes/después.
7. **Q4:** mostrar el ranking de sucursales actualizado.
8. **Q1:** elegir una región y mostrar clientes + producto top.
9. **Diagrama:** abrir `docs/modelo-er.png` y ubicar las tablas de cada bloque.
10. **Hosting:** mostrar el host de `DATABASE_URL` y el panel de Neon (no la clave).

**No reiniciar la base en vivo.** Tener un respaldo o una base de demo ya cargada.

---

## 10. Checklist antes de la defensa

- [ ] Proyecto creado en Neon y `DATABASE_URL` con SSL en `.env` (no commitear).
- [ ] `npm run db:reset` ejecutado contra Neon.
- [ ] `npm start` y `/health` en verde.
- [ ] Recorrido por las 17 tablas operativas: listar, crear, editar, borrar un registro
      de prueba.
- [ ] Q1–Q4 con datos.
- [ ] Una venta completa, con stock y auditoría.
- [ ] `docs/modelo-er.png` y `.drawio` abiertos y probados.
- [ ] Capturas de respaldo de Inicio, Q1–Q4, venta, auditoría y diagrama.
- [ ] Repositorio limpio y pusheado.
- [ ] Cada integrante leyó su guía y practicó sus preguntas.
- [ ] Ensayo cronometrado con el orden del guion.
- [ ] Notebook/cargador, internet y plan B.

---

## 11. Plan B

- **Si falla Neon o internet:** usar el PostgreSQL local (`postgres-dev`), mostrar las
  capturas y explicar que la base es la misma; no decir que está alojada.
- **Si falla la app:** abrir las consultas y el esquema en el editor SQL de Neon o en
  `psql`, y mostrar el diagrama. La defensa es del modelo, no de la laptop.
- **Si los datos se ven raros:** no reiniciar en vivo; usar la base de respaldo o las
  capturas.
- **Si una pregunta no se sabe:** “Eso no lo implementamos; lo resolveríamos así…”. Es
  mejor un límite honesto con una corrección que una invención.

---

## 12. Reglas de oro

1. **Una persona habla a la vez.** Al terminar, pasa la palabra con una frase:
   “Mi parte era el modelo; Landaeta les muestra la venta”.
2. **No leer código en vivo.** Explicar con el diagrama y la pantalla.
3. **Reconocer los límites con una corrección.** Los puntos débiles valen más si se
   explican.
4. **No decir que el diagrama heredado era “basura”.** Decir que “no alcanzaba para las
   consultas” y que se corrigió.
5. **No prometer lo que no está.** La app es local; la base es la que está alojada (o se
   está alojando). No hay login ni compras.
6. **Mostrar, no contar.** Cada afirmación se apoya en una pantalla, una tabla o una
   consulta.

---

## 13. Glosario mínimo

- **PK:** clave primaria; identifica una fila.
- **FK:** clave foránea; referencia la PK de otra tabla.
- **Clave compuesta:** PK formada por dos o más columnas; por ejemplo,
  `(id_sucursal, id_producto)` en inventario.
- **CHECK:** restricción de valores; por ejemplo, stock no negativo.
- **Trigger:** código que se ejecuta solo cuando ocurre un INSERT/UPDATE/DELETE.
- **Vista:** consulta guardada; por ejemplo, `v_factura_total`.
- **Columna generada:** se calcula sola; por ejemplo, `subtotal`.
- **Transacción:** varias operaciones que se confirman todas o no se confirma ninguna.
- **Append-only:** solo se agregan filas; no se editan ni se borran.
- **CTE:** bloque `WITH` que nombra una consulta para usarla después.
- **Función de ventana:** calcula un ranking sin agrupar las filas; `RANK()`,
  `ROW_NUMBER()`.
- **Seed:** datos de prueba reproducibles.
- **CRUD:** crear, leer, actualizar y borrar.

---

## 14. Guías individuales

- [`GUIA-LEANDRO-JAY.md`](GUIA-LEANDRO-JAY.md) — modelo, integridad, auditoría, hosting y Q1.
- [`GUIA-SANTIAGO-LANDAETA.md`](GUIA-SANTIAGO-LANDAETA.md) — aplicación, CRUD, venta y Q4.
- [`GUIA-MIGUEL-LUZARDO.md`](GUIA-MIGUEL-LUZARDO.md) — geografía, catálogos, inventario y Q2.
- [`GUIA-NEILTO-GANDHI.md`](GUIA-NEILTO-GANDHI.md) — clientes, personal, horarios y Q3.
- [`GUIA-SANTIAGO-PADRON.md`](GUIA-SANTIAGO-PADRON.md) — factura, pagos, auditoría visible y QA.
