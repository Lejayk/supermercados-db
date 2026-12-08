# Guía de defensa: Neilto Gandhi

**Tu parte:** clientes, personal, horarios y Q3.  
Sistema de gestión de supermercados · Base de Datos 2026C · Universidad Rafael Urdaneta

> **Tu parte en una frase.** Sos el que explica **quién compra y quién atiende**: clientes
> con sus teléfonos, empleados con su sucursal y cargo, horarios semanales, y el ranking
> de Q3 por facturas emitidas.
>
> **Qué te tienes que aprender.** `cliente`, `cliente_telefono`, `empleado` y `horario`;
> por qué el teléfono va aparte; y Q3 con `LEFT JOIN`, `string_agg` y `RANK`.
>
> **Lo que no puedes olvidar:**
> - Un cliente puede tener varios teléfonos: por eso hay tabla aparte (1FN).
> - El documento es único por **tipo + número**; no se mezcla cédula con RIF.
> - El horario es una tabla: un empleado tiene varios días y horas.
> - Q3 usa `LEFT JOIN` para que aparezcan empleados sin facturas, con 0.
>
> **Cómo usar esta guía.** Lee la guía general y después esta. Practica Q3 y el alta de un
> horario hasta poder explicar el `LEFT JOIN` y el `RANK` sin mirar.

---

## 1. Lo común, en 60 segundos

El caso es una cadena de supermercados. La base tiene 19 tablas y la app es
Node/Express/EJS sobre PostgreSQL. El profesor pidió base alojada, CRUD y cuatro
consultas. Tú defendés **clientes, empleados, horarios y Q3**.

**Tu frase de entrada:**

> “Q3 pide los horarios de los empleados y un ranking por facturas. Eso obliga a separar
> el horario del empleado —una fila por día y turno— y a unir con las facturas por
> `id_empleado`. El ranking se calcula con `RANK()` y el horario se agrupa con
> `string_agg`.”

---

## 2. Clientes

### 2.1 La tabla `cliente`

| Columna | Regla |
|---|---|
| `id` | PK autoincremental |
| `tipo_documento` | `V`, `E`, `J`, `G` (natural o jurídico) |
| `documento` | obligatorio; único junto con el tipo |
| `nombre` | nombre o razón social |
| `correo` | opcional; con formato válido |
| `id_direccion` | opcional; FK a `direccion` |
| `creado_en` | automático |

**¿Por qué tipo + documento?** Porque una cédula `V-12345678` y un RIF `J-12345678` no son
lo mismo. La única se define sobre la pareja, no sobre el número solo.

### 2.2 `cliente_telefono`: por qué va aparte

Un cliente puede tener celular, fijo y otro. Si `telefono` fuera una columna de `cliente`,
solo cabría uno, o habría que repetir columnas (`telefono1`, `telefono2`, ...). Eso viola
la **primera forma normal**: un atributo multivaluado.

La solución:

```sql
CREATE TABLE cliente_telefono (
    id_cliente integer NOT NULL REFERENCES cliente (id) ON DELETE CASCADE,
    telefono   varchar(20) NOT NULL,
    tipo       varchar(10) NOT NULL DEFAULT 'movil'
               CHECK (tipo IN ('movil', 'fijo', 'otro')),
    PRIMARY KEY (id_cliente, telefono)
);
```

La PK compuesta evita el mismo teléfono repetido para el mismo cliente. `ON DELETE
CASCADE` borra los teléfonos si se borra el cliente.

---

## 3. Empleados y horarios

### 3.1 `empleado`

| Columna | Regla |
|---|---|
| `id` | PK |
| `cedula` | única; formato `V`/`E` + 6 a 9 dígitos |
| `nombres`, `apellidos` | obligatorios |
| `id_sucursal` | FK; un empleado trabaja en una sucursal |
| `id_cargo` | FK al catálogo `cargo` |
| `fecha_ingreso` | fecha |
| `activo` | booleano |

**¿Por qué una sucursal?** Para Q3 y para la venta: el empleado que factura debe
pertenecer a la sucursal de la factura. La app lo valida en `createSale`.

**¿Por qué `cargo` es tabla?** Porque es un catálogo: Cajero, Supervisor, Gerente. Se
reutiliza y se valida por FK.

### 3.2 `horario`

```sql
CREATE TABLE horario (
    id           serial PRIMARY KEY,
    id_empleado  integer NOT NULL REFERENCES empleado (id) ON DELETE CASCADE,
    dia_semana   smallint NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
    hora_inicio  time NOT NULL,
    hora_fin     time NOT NULL,
    CHECK (hora_inicio < hora_fin),
    UNIQUE (id_empleado, dia_semana, hora_inicio)
);
```

- Un empleado tiene **varias filas**: lunes 07:00–15:00, martes 07:00–15:00, etc.
- El `CHECK` impide una hora de fin anterior al inicio.
- El `UNIQUE` impide el mismo turno repetido.
- **Limitación:** no se impide que dos turnos del mismo día se solapen (por ejemplo,
  07:00–15:00 y 14:00–22:00). Se podría agregar una restricción `EXCLUDE` con rangos; no
  se hizo. Es una mejora, no un error oculto.

---

## 4. Q3 línea por línea

```sql
WITH facturado AS (
    SELECT id_empleado,
           COUNT(*) AS n_facturas,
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

**Qué hace cada parte:**

1. `facturado`: cuenta las facturas por empleado y calcula el puesto con `RANK()`.
2. `JOIN sucursal`: muestra dónde trabaja.
3. `LEFT JOIN horario`: si un empleado no tiene horario, igual aparece; `string_agg` da
   `NULL`.
4. `string_agg`: convierte las 5 filas de horario en un solo texto por empleado.
5. `LEFT JOIN facturado`: si no facturó, aparece con 0 y `puesto` nulo.
6. `ORDER BY f.puesto NULLS LAST`: los que facturaron primero; los que no, al final.

**Detalles para defender:**

- `RANK()` se calcula **después** de agrupar; por eso va en la CTE.
- Si dos empleados empatan en facturas, comparten puesto y se salta el siguiente.
- `COUNT(*)` cuenta facturas, no líneas.
- `LEFT JOIN` es lo que permite mostrar a todos; con `INNER JOIN` desaparecerían los que
  no tienen horario o facturas.

---

## 5. Tus preguntas

### 1. ¿Por qué el teléfono no está en `cliente`?

**Respuesta:** porque un cliente puede tener varios. Una columna solo guarda uno; repetir
`telefono1`, `telefono2` viola 1FN y complica las consultas. `cliente_telefono` tiene una
fila por teléfono, con PK `(id_cliente, telefono)`.

### 2. ¿Por qué el documento es único por tipo + número?

**Respuesta:** porque una cédula y un RIF pueden compartir dígitos y no son la misma
persona. La única se define sobre `(tipo_documento, documento)`. Además el tipo distingue
persona natural (`V`, `E`) de jurídica (`J`, `G`).

### 3. ¿Por qué un empleado tiene una sola sucursal?

**Respuesta:** el modelo lo simplifica así. Un empleado pertenece a una sucursal; si
trabajara en varias, haría falta una tabla de asignaciones con fechas. Para Q3 y la venta,
una sucursal alcanza. Es una decisión de alcance.

### 4. ¿Por qué el horario es una tabla y no un texto?

**Respuesta:** porque son varios días y turnos. Un texto “lunes a viernes de 7 a 3” no se
puede filtrar ni comparar. La tabla permite validar horas, ordenar por día y agregar con
`string_agg` para mostrarlo.

### 5. ¿Qué impide un horario con hora de fin antes del inicio?

**Respuesta:** el `CHECK (hora_inicio < hora_fin)`. Además `dia_semana` está entre 1 y 7 y
el `UNIQUE` evita el mismo turno repetido.

### 6. ¿Y dos turnos solapados el mismo día?

**Respuesta:** no se impiden. El `CHECK` solo compara inicio y fin de la misma fila. Para
impedir solapamientos haría falta una restricción `EXCLUDE` con rangos o un trigger. Es una
mejora pendiente; no afecta Q3, que solo muestra los turnos.

### 7. ¿Cómo se calcula el ranking de Q3?

**Respuesta:** en la CTE `facturado`: `COUNT(*)` por empleado y `RANK() OVER (ORDER BY
COUNT(*) DESC)`. `RANK` numera y comparte puesto en empates. Luego se une con empleado y
sucursal.

### 8. ¿Por qué `LEFT JOIN` y no `JOIN`?

**Respuesta:** para que aparezcan los empleados sin horario o sin facturas. Con `JOIN`
desaparecerían. `COALESCE(f.n_facturas, 0)` muestra 0 en lugar de nulo.

### 9. ¿Qué pasa si un empleado tiene dos horarios el mismo día?

**Respuesta:** `string_agg` los muestra separados por coma, ordenados por día y hora. Es
correcto si son turnos distintos; el problema sería que se solapen, que no está prohibido.

### 10. ¿Quién facturó una venta?

**Respuesta:** `factura.id_empleado`. La pantalla de venta elige un empleado de la
sucursal; la base lo guarda en la factura. Q3 cuenta esas facturas.

### 11. ¿Q3 incluye empleados inactivos?

**Respuesta:** la consulta no filtra `activo`; muestra a todos. En el seed todos están
activos. Si se quisiera solo el personal vigente, se agrega `WHERE e.activo`. Es una
mejora de reporte.

### 12. ¿Por qué `string_agg` y no una fila por horario?

**Respuesta:** Q3 pide “los horarios de los empleados” y un ranking; una fila por empleado
es más legible. `string_agg` junta los turnos en un solo campo. Si se quisiera el detalle,
se haría una consulta aparte o se quitaría el `GROUP BY`.

### 13. ¿Qué pasa si no hay facturas?

**Respuesta:** Q3 devuelve todos los empleados con 0 facturas y puesto nulo; la vista los
muestra al final. No falla.

---

## 6. Tu demo

1. Abrir Q3; mostrar un empleado con horario y facturas.
2. Señalar un empleado con 0 facturas al final (si hay) y explicar el `LEFT JOIN`.
3. Abrir `horario/nuevo`; crear un turno para un empleado y mostrarlo en Q3.
4. Abrir `cliente/nuevo`; mostrar tipo de documento y teléfono.
5. Pasar a Landaeta: “Landaeta les muestra la venta y Q4”.

**Frase de cierre:**

> “Q3 junta dos cosas que viven en tablas distintas: el horario, que es del empleado, y
> las facturas, que son de la venta. El `LEFT JOIN` y el `RANK` permiten mostrarlas juntas
> sin perder a nadie.”

---

## 7. Handoff

- Modelo, triggers, Q1, hosting → Leandro.
- App, venta, Q4 → Landaeta.
- Inventario, catálogos, Q2 → Miguel.
- Factura, pagos, auditoría, QA → Padrón.
