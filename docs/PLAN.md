# Plan — Proyecto final Base de Datos 2026C

## Sistema de administración de obras de construcción

**Estado:** borrador para revisión. No hay código todavía.
**Fecha:** 2026-12-06 · **Defensa:** miércoles 2026-12-09

---

## 1. Contexto

Enunciado elegido: **Obras de construcción** (TXT del profesor). Áreas pedidas:
proyectos, personal, contratos y recursos. La constructora lleva todo a mano y
quiere un sistema de administración; el primer paso es la base de datos y una
aplicación que la use.

### Requisitos del profesor

1. La base de datos debe estar alojada en un host, **no** montada de forma local.
2. La aplicación debe **insertar, actualizar y borrar** datos en **cada tabla**.
3. La aplicación debe resolver las **consultas del proyecto** asignado.
4. Lenguaje de programación libre.

### Consultas del enunciado

- **Q1.** Mostrar los proyectos o contratos en los cuales participe un empleado.
- **Q2.** Listar los datos de los recursos de un proyecto.
- **Q3.** Listar los contratos finalizados, en proceso y en revisión (ordenados por fechas).
- **Q4.** Mostrar las direcciones de cada obra con su líder ingeniero y arquitecto jefe.

### Aclaración sobre el draw.io adjunto

El archivo `ModeladoSuperMercado (1.2).drawio` corresponde al caso de **supermercados**
(otro grupo / otro enunciado). Se toma como **referencia de notación y nivel de detalle**,
no como modelo de datos. El modelo base de este proyecto es el **ER de Obras de
Construcción** ya trabajado en la materia
(`Base-De-Datos\ObrasDeConstruccion`, con su documento de preguntas de defensa).

### Decisión propia: historial append-only

Además de lo pedido, el sistema tendrá **auditoría explícita** e **historial reconstruible**:
cada cambio queda registrado y las tablas históricas no se modifican ni se borran.
Esto se justifica en la defensa y se detalla en la sección 3.4.

---

## 2. Alcance

### MVP (lo que se defiende)

- Esquema PostgreSQL completo, alojado en un host.
- Datos semilla realistas (constructora venezolana).
- Aplicación web con **CRUD en todas las tablas**.
- Las **4 consultas** en pantallas propias, con filtros.
- **Auditoría** visible desde la aplicación.
- README y guía de defensa.

### Fuera de alcance (se declara y se justifica)

- Login y roles de usuario.
- Valuaciones, pagos, fianzas (el enunciado pide diseño preliminar de 4 áreas).
- Conversión de moneda por tasa BCV (se guarda la moneda, no la tasa).
- Reportes en PDF y aplicación móvil.

---

## 3. Modelo de datos

### 3.1 Base conceptual

Del ER de Obras de Construcción:

- **Partes:** PARTE (PERSONA | ORGANIZACIÓN), dirección, teléfonos, REPRESENTA.
- **Personal:** EMPLEADO, CARGO, CONTRATO LABORAL, SALARIO, ASIGNACIÓN PERSONAL.
- **Proyectos:** PROYECTO, ETAPA, PARTIDA, UNIDAD DE MEDIDA.
- **Contratos:** CONTRATO, ADENDA, CUBRE (contrato–partida).
- **Recursos:** RECURSO (MATERIAL | EQUIPO), TIPO DE EQUIPO, ASIGNACIÓN EQUIPO,
  PRECIO RECURSO, ARRIENDA, CONSUME.

### 3.2 Ajustes al pasar a tablas

1. **ARRIENDA** deja de ser N:1 y pasa a ser una entidad con fechas: un equipo puede
   alquilarse varias veces. Corrige la debilidad más seria señalada en la defensa del ER.
2. **CONSUMO_MATERIAL** (proyecto, material, cantidad, fecha): sin esta tabla no se
   puede responder Q2. En el ER solo existía CONSUME como relación conceptual.
3. **Dirección de obra normalizada** (`direccion`: estado, municipio, parroquia, detalle)
   para Q4. En el ER era un atributo de PROYECTO.
4. **Líder ingeniero y arquitecto jefe** no son columnas nuevas: son **cargos** dentro de
   ASIGNACIÓN PERSONAL. `cargo.requiere_civ` distingue al ingeniero.
5. **Teléfonos multivaluados** pasan a tabla propia (`telefono`).
6. **Monto actual del contrato** = vista (`monto_original` + adendas). No se almacena
   para evitar contradicciones.
7. **RIF de persona natural** se calcula a partir de la cédula; solo la organización
   guarda RIF propio. Se resuelve con vista o columna generada.
8. Reglas que el ER no puede expresar y se implementan con constraints/triggers:
   - la partida cubierta por un contrato pertenece al mismo proyecto del contrato;
   - contratos laborales y asignaciones de un mismo empleado no se solapan en fechas
     (`EXCLUDE USING gist`, requiere `btree_gist`);
   - contrato laboral por obra determinada exige proyecto;
   - un equipo figura como alquilado solo si tiene arriendo vigente.

### 3.3 Tablas físicas (borrador, 27)

| Grupo | Tablas |
|---|---|
| Ubicación | `direccion` |
| Partes | `parte`, `persona`, `organizacion`, `telefono`, `representacion` |
| Personal | `empleado`, `cargo`, `contrato_laboral`, `salario`, `asignacion_personal` |
| Proyectos | `proyecto`, `etapa`, `unidad_medida`, `partida` |
| Contratos | `contrato`, `adenda`, `contrato_partida` |
| Recursos | `recurso`, `material`, `tipo_equipo`, `equipo`, `precio_recurso`, `asignacion_equipo`, `consumo_material`, `arriendo` |
| Auditoría | `auditoria` |

Notas de implementación:

- PK simple `id` autoincremental; FKs nombradas `id_<tabla>`.
- Estados y tipos con `CHECK` (más simple de defender que `ENUM` y más fácil de ampliar).
- Catálogos reales en tablas: `cargo`, `unidad_medida`, `tipo_equipo`.
- `parte` es supertipo: `persona` y `organizacion` comparten su PK.
- Borrado real permitido; las FKs fuertes usan `ON DELETE RESTRICT` y las débiles
  `ON DELETE CASCADE`. La app ofrece **Archivar** cuando el registro tiene historia.

### 3.4 Auditoría e historial append-only

- Tabla `auditoria` (`id`, `tabla`, `operacion` I/U/D, `id_registro`, `datos_antes` JSONB,
  `datos_despues` JSONB, `usuario`, `registrado_en`).
- Función genérica `fn_auditar()` + trigger `AFTER INSERT/UPDATE/DELETE` en todas las
  tablas operativas. Guarda la fila completa antes y después.
- **Append-only estricto** en `auditoria`, `salario`, `precio_recurso`, `adenda` y
  `consumo_material`: sin `UPDATE` ni `DELETE` (permisos + trigger de bloqueo).
- Las tablas operativas sí admiten `UPDATE` (lo exige el requisito 2); cada cambio queda
  en la auditoría. Esa es la distinción que se explica en la defensa: **la historia es
  append-only, la operación no**.
- Al borrar una fila, `datos_antes` permite reconstruirla. El borrado no destruye historia.
- Vista `v_auditoria` con nombres de tabla y operación legibles para mostrar en la app.

### 3.5 Datos semilla

Constructora ficticia con nombres venezolanos: 3 proyectos (residencial, galpón
industrial, vialidad), 10 empleados, 12 contratos en distintos estados, ~30 partidas,
materiales y equipos con precios históricos, asignaciones y consumos de 2 años.
Seed determinista en SQL, sin dependencias externas.

---

## 4. Consultas obligatorias

### Q1 — Participación de un empleado

Interpretación: dado un empleado, listar los proyectos en los que tuvo asignación y los
contratos asociados a esos proyectos. Se muestran dos bloques en la misma pantalla
(proyectos y contratos) para no mezclar granularidades.

```sql
-- proyectos
SELECT p.codigo, p.nombre, ap.fecha_inicio, ap.fecha_fin, c.nombre AS cargo_en_obra
FROM asignacion_personal ap
JOIN proyecto p ON p.id = ap.id_proyecto
JOIN cargo c    ON c.id = ap.id_cargo
WHERE ap.id_empleado = $1
ORDER BY ap.fecha_inicio;

-- contratos de esos proyectos
SELECT DISTINCT c.numero, c.objeto, c.estatus, c.fecha_inicio, c.fecha_fin
FROM contrato c
JOIN asignacion_personal ap ON ap.id_proyecto = c.id_proyecto
WHERE ap.id_empleado = $1
ORDER BY c.fecha_inicio;
```

### Q2 — Recursos de un proyecto

Materiales consumidos + equipos asignados, con cantidades, fechas y costo estimado.

```sql
SELECT r.nombre AS recurso, 'material' AS tipo, cm.cantidad, cm.fecha
FROM consumo_material cm
JOIN material m ON m.id_recurso = cm.id_material
JOIN recurso r  ON r.id = m.id_recurso
WHERE cm.id_proyecto = $1
UNION ALL
SELECT r.nombre, 'equipo', NULL, ae.fecha_inicio
FROM asignacion_equipo ae
JOIN equipo e  ON e.id_recurso = ae.id_equipo
JOIN recurso r ON r.id = e.id_recurso
WHERE ae.id_proyecto = $1
ORDER BY tipo, recurso;
```

### Q3 — Contratos por estado y fecha

```sql
SELECT numero, objeto, estatus, fecha_inicio, fecha_fin, fecha_firma
FROM contrato
WHERE estatus IN ('finalizado', 'en_proceso', 'en_revision')
ORDER BY estatus, fecha_inicio, fecha_fin;
```

### Q4 — Direcciones de obra con líder y arquitecto

```sql
SELECT p.codigo, p.nombre, d.estado, d.municipio, d.parroquia, d.detalle,
       li.nombres AS lider_ingeniero,
       aj.nombres AS arquitecto_jefe
FROM proyecto p
JOIN direccion d ON d.id = p.id_direccion
LEFT JOIN LATERAL (
  SELECT pe.nombres || ' ' || pe.apellidos AS nombres
  FROM asignacion_personal ap
  JOIN empleado e ON e.id_persona = ap.id_empleado
  JOIN persona pe ON pe.id_parte = e.id_persona
  JOIN cargo c    ON c.id = ap.id_cargo
  WHERE ap.id_proyecto = p.id AND c.nombre = 'Ingeniero Líder'
  ORDER BY ap.fecha_inicio DESC LIMIT 1
) li ON true
LEFT JOIN LATERAL (
  SELECT pe.nombres || ' ' || pe.apellidos AS nombres
  FROM asignacion_personal ap
  JOIN empleado e ON e.id_persona = ap.id_empleado
  JOIN persona pe ON pe.id_parte = e.id_persona
  JOIN cargo c    ON c.id = ap.id_cargo
  WHERE ap.id_proyecto = p.id AND c.nombre = 'Arquitecto Jefe'
  ORDER BY ap.fecha_inicio DESC LIMIT 1
) aj ON true
ORDER BY p.codigo;
```

---

## 5. Aplicación

### Stack

**Node.js + Express + `pg` + EJS.** Motivos: el equipo ya trabaja JavaScript
(Clientes Web), un solo lenguaje, render del lado del servidor sin build, y SQL visible
para la defensa. Alternativa descartada: Flask (menos familiar para el equipo).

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
  etiquetas y columnas de solo lectura. Una sola vista de lista y una de formulario
  generan el CRUD de las 27 tablas. Cumple el requisito 2 sin escribir 27 pantallas.
- **Pantallas específicas** para proyecto y contrato (más contexto y validación).
- **Consultas** en un módulo aparte, con filtros por empleado/proyecto.
- **Validación** del lado del servidor; mensajes de error en español a partir de los
  códigos de PostgreSQL (`23505` único, `23503` FK, `23514` CHECK, `23P01` solapamiento).
- **Seguridad:** consultas parametrizadas, credenciales en `.env`, sin SQL concatenado.
- **UI:** español, sidebar (Proyectos, Contratos, Personal, Recursos, Consultas,
  Auditoría), tablas con búsqueda, formularios accesibles y responsive.

---

## 6. Base de datos alojada

Opciones evaluadas: **Neon** (recomendada), Supabase (alternativa), Railway/Aiven.

Recomendación: **Neon** por ser PostgreSQL administrado, con plan gratuito y cadena de
conexión directa con SSL, sin necesidad de tarjeta.

Pasos:

1. Crear el proyecto y la base.
2. Copiar la cadena de conexión (`DATABASE_URL`, con `sslmode=require`).
3. Aplicar `db/01_schema.sql` y `db/02_seed.sql` con `psql` o `npm run db:reset`.
4. Verificar la conexión desde la app y desde otra red.
5. Compartir las credenciales por canal privado; **nunca** en el repositorio.

`.env.example` documenta las variables; `.env` queda fuera de Git.

---

## 7. Repositorio y colaboración

**Nombre propuesto:** `obras-construccion-db` · **público**.

Estructura:

```
README.md
docs/PLAN.md
docs/modelo.md          (se completa al implementar)
docs/defensa.md
db/01_schema.sql
db/02_seed.sql
db/03_queries.sql
src/
.env.example
.gitignore
package.json
```

Flujo: `main` estable + ramas `feat/*` + PR con al menos una revisión. Issues para
repartir trabajo. Los compañeros se agregan como colaboradores (hacen falta sus
usuarios de GitHub).

---

## 8. Cronograma (hoy domingo 6 → defensa miércoles 9)

| Día | Entregable |
|---|---|
| Dom 6 | Plan aprobado · repo creado · cuenta de BD · esquema v1 · seed inicial |
| Lun 7 | App conectada al host · CRUD genérico · las 4 consultas funcionando |
| Mar 8 | Auditoría y reglas · datos demo · pruebas · README y guía de defensa · ensayo |
| Mié 9 | Defensa (buffer la mañana) |

Criterios de aceptación: el esquema carga limpio en el host; cada tabla se puede
listar/crear/editar/borrar; las 4 consultas devuelven datos reales; la auditoría
muestra los cambios; la app corre con `npm start` y un `.env` propio.

---

## 9. Riesgos

- **27 tablas en 3 días:** se mitiga con CRUD por metadatos y seed generado.
- **Reglas en triggers:** pueden complicar la carga inicial; el seed se ordena y se
  prueba desde cero.
- **Hosting:** la cuenta y la cadena de conexión son el primer bloqueo; se resuelven hoy.
- **Diferencia ER → tablas:** se documenta en `docs/modelo.md` y se defiende como
  decisión de implementación.
- **Internet en la defensa:** tener capturas y un plan B de conexión (móvil).
- **Encoding:** los archivos se editan en UTF-8 con la herramienta del editor, no con
  PowerShell, para no romper acentos.

---

## 10. Decisiones abiertas

- [ ] Nombre definitivo del repositorio (propuesto: `obras-construccion-db`).
- [ ] Autenticación de GitHub para crear el repositorio.
- [ ] Cuenta de Neon (o Supabase) y cadena de conexión.
- [ ] Usuarios de GitHub de los compañeros para colaborar.
- [ ] Confirmar la interpretación de Q1 (proyectos asignados + contratos de esos proyectos).
- [ ] ¿Se despliega también la aplicación o solo la base de datos? (el profesor exige
      solo la base de datos).

---

## 11. Referencias

- Enunciado del profesor (TXT): opciones Obras / Pokémon / Supermercados y sus consultas.
- ER de Obras de Construcción + `PREGUNTAS-DEFENSA-ObrasDeConstruccion.md`.
- `ModeladoSuperMercado (1.2).drawio`: referencia de notación, no de dominio.
- A2 Softway y ERP de construcción: referencia funcional, sin copiar código.
