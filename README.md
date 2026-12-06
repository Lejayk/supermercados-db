# Obras de Construcción — Sistema de administración

Proyecto final de **Base de Datos 2026C** (Universidad Rafael Urdaneta).

PostgreSQL alojado en un host + aplicación web con CRUD en todas las tablas y las
consultas del enunciado.

**Estado:** planificación. Todavía no hay código. Ver [`docs/PLAN.md`](docs/PLAN.md).

## Requisitos del profesor

1. La base de datos debe estar alojada en un host, no montada localmente.
2. El programa debe insertar, actualizar y borrar datos en cada tabla.
3. El programa debe resolver las consultas del proyecto asignado.
4. Lenguaje de programación libre.

## Dominio

Constructora que administra **proyectos, personal, contratos y recursos**.
El modelo parte del diagrama ER de Obras de Construcción ya defendido en la materia.

## Estructura prevista

```
db/           esquema, seed y consultas SQL
src/          aplicación (Node.js + Express + pg + EJS)
docs/         plan, modelo físico, guía de defensa
```

## Equipo

Por confirmar.
