# Backlog

Cada tarea tiene su issue en GitHub:
https://github.com/Lejayk/supermercados-db/issues

## Tareas

| # | Tarea | Depende de | Entregable | Estado |
|---|---|---|---|---|
| [#1](https://github.com/Lejayk/supermercados-db/issues/1) | Esquema SQL v1 (19 tablas, constraints y vistas) | — | `db/01_schema.sql` | Hecho |
| [#2](https://github.com/Lejayk/supermercados-db/issues/2) | Seed determinista (12 meses de ventas) | #1 | `scripts/seed.js` | Hecho |
| [#3](https://github.com/Lejayk/supermercados-db/issues/3) | Triggers de stock y auditoría | #1 | Funciones y triggers en el esquema | Hecho |
| [#4](https://github.com/Lejayk/supermercados-db/issues/4) | Esqueleto Express + EJS + pg | — | `src/`, `package.json` | Hecho |
| [#5](https://github.com/Lejayk/supermercados-db/issues/5) | CRUD por metadatos para las 19 tablas | #1, #4 | `src/config/tables.js` y vistas | Hecho |
| [#6](https://github.com/Lejayk/supermercados-db/issues/6) | Pantalla de venta con líneas y totales | #1, #4, #5 | Factura con detalle | Hecho |
| [#7](https://github.com/Lejayk/supermercados-db/issues/7) | Consultas Q1–Q4 con filtros | #1, #2 | `db/queries/*.sql` y pantallas | Hecho |
| [#8](https://github.com/Lejayk/supermercados-db/issues/8) | Modelo físico y guía de defensa | #1 | `docs/modelo.md`, `docs/defensa.md` | Pendiente |
| [#9](https://github.com/Lejayk/supermercados-db/issues/9) | Neon y conexión verificada | — | `DATABASE_URL` funcionando | Pendiente |
| [#10](https://github.com/Lejayk/supermercados-db/issues/10) | Pruebas de aceptación y ensayo | Todo | Checklist y ensayo | Pendiente |

## Orden sugerido

1. **#1** esquema y **#9** Neon en paralelo (el esquema se puede escribir sin host).
2. **#2** seed y **#3** triggers sobre el esquema.
3. **#4** esqueleto de la app.
4. **#5** CRUD genérico.
5. **#6** pantalla de venta y **#7** consultas.
6. **#8** documentación y **#10** ensayo.

Camino crítico: **#1 → #2 → #7**. Sin esquema y seed no hay consultas que mostrar.
Camino de la app: **#4 → #5 → #6**.

## Reglas

- Una tarea por rama y por PR.
- Si una tarea depende de otra, no se empieza hasta que la anterior esté en `main`.
- Si aparece trabajo no previsto, se crea un issue nuevo; no se mete en un PR ajeno.
