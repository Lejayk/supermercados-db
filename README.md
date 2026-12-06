# Supermercados — Sistema de gestión

Proyecto final de **Base de Datos 2026C** (Universidad Rafael Urdaneta).

PostgreSQL alojado en un host + aplicación web con CRUD en todas las tablas y las
cuatro consultas del enunciado.

**Repositorio:** https://github.com/Lejayk/supermercados-db
**Estado:** planificación. Todavía no hay código. Ver [`docs/PLAN.md`](docs/PLAN.md).

## Requisitos del profesor

1. La base de datos debe estar alojada en un host, no montada localmente.
2. El programa debe insertar, actualizar y borrar datos en cada tabla.
3. El programa debe resolver las consultas del proyecto asignado.
4. Lenguaje de programación libre.

## Dominio

Cadena de supermercados: **sucursales, inventarios, clientes, empleados y productos**.
El punto de partida es el diagrama en draw.io heredado de otro grupo; el plan incluye
un diagnóstico crítico de ese diagrama y el modelo corregido que sí responde las
consultas.

## Estructura prevista

```
db/           esquema, seed y consultas SQL
src/          aplicación (Node.js + Express + pg + EJS)
docs/         plan, diagnóstico, modelo físico y guía de defensa
```

## Equipo

Por confirmar.
