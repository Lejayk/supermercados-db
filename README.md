# Supermercados — Sistema de gestión

Proyecto final de **Base de Datos 2026C** (Universidad Rafael Urdaneta).

PostgreSQL alojado en un host + aplicación web local con CRUD en todas las tablas y las
cuatro consultas del enunciado.

**Repositorio:** https://github.com/Lejayk/supermercados-db
**Estado:** diseño. Todavía no hay código; el primer trabajo es el esquema SQL.

## Documentación

- [`docs/PLAN.md`](docs/PLAN.md): requisitos, diagnóstico crítico del diagrama heredado
  y modelo corregido de 19 tablas.
- [`docs/BACKLOG.md`](docs/BACKLOG.md): tareas, dependencias y orden de trabajo.
- [`CONTRIBUTING.md`](CONTRIBUTING.md): cómo clonar, configurar y enviar cambios.

## Requisitos del profesor

1. La base de datos debe estar alojada en un host, no montada localmente.
2. El programa debe insertar, actualizar y borrar datos en cada tabla.
3. El programa debe resolver las consultas del proyecto asignado.
4. Lenguaje de programación libre.

## Decisión de despliegue

- **Base de datos:** alojada en Neon (PostgreSQL administrado).
- **Aplicación:** local (`npm start`) conectada a esa base. El profesor solo exige host
  para la base de datos; desplegar la app queda fuera de alcance.

## Dominio

Cadena de supermercados: **sucursales, inventarios, clientes, empleados y productos**.
El punto de partida es el diagrama en draw.io heredado de otro grupo; el plan incluye un
diagnóstico de por qué no responde las consultas y el modelo que las resuelve.

## Estructura prevista

```
db/                     esquema, seed y consultas SQL
src/                    aplicación (Node.js + Express + pg + EJS)
docs/                   plan, backlog, modelo y defensa
.github/                plantillas de issues y PR
CONTRIBUTING.md         guía de colaboración
.env.example            variables de entorno
```

## Cómo colaborar

1. Leer [`docs/PLAN.md`](docs/PLAN.md) y [`docs/BACKLOG.md`](docs/BACKLOG.md).
2. Elegir un issue abierto y comentarlo.
3. Crear una rama `feat/*`, `fix/*` o `docs/*`.
4. Abrir un Pull Request con el checklist de la plantilla.

## Equipo

Por confirmar.
