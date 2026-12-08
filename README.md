# Supermercados — Sistema de gestión

Proyecto final de **Base de Datos 2026C** (Universidad Rafael Urdaneta).

PostgreSQL alojado en Neon + aplicación web con CRUD en las 19 tablas, venta con detalle
y las cuatro consultas del enunciado.

**Repositorio:** https://github.com/Lejayk/supermercados-db
**Estado:** MVP funcional; base alojada en Neon (PostgreSQL 18.7) y aplicación local.

## Documentación

- [`docs/PLAN.md`](docs/PLAN.md): requisitos, diagnóstico crítico del diagrama heredado
  y modelo corregido.
- [`docs/BACKLOG.md`](docs/BACKLOG.md): tareas y estado.
- [`CONTRIBUTING.md`](CONTRIBUTING.md): cómo clonar, configurar y enviar cambios.
- [`docs/modelo-er.drawio`](docs/modelo-er.drawio): diagrama físico editable en draw.io
  (también hay una vista en [`docs/modelo-er.png`](docs/modelo-er.png)).
- [`docs/defensa/GUIA-GENERAL.md`](docs/defensa/GUIA-GENERAL.md): reparto, guion y
  preguntas de la defensa; cada integrante tiene su guía individual en `docs/defensa/`.

## Qué incluye

- Esquema de **19 tablas** con claves, `CHECK`, vistas y comentarios.
- **Auditoría genérica** con trigger en todas las tablas operativas y `auditoria`
  append-only.
- **Inventario** por sucursal y producto, con libro append-only de movimientos y trigger
  que mantiene el saldo.
- **Seed determinista**: 8 sucursales, 30 clientes, 25 empleados, 60 productos,
  500 facturas y ~1.800 líneas.
- **CRUD genérico** para todas las tablas, con búsqueda y soporte de claves compuestas.
- **Pantalla de venta** con líneas, totales calculados en PostgreSQL y pago.
- **Consultas Q1–Q4** con filtros.
- **Auditoría** visible desde la app.

## Modelo de datos

![Modelo físico de la base de datos](docs/modelo-er.png)

El archivo `.drawio` es la fuente editable; el PNG es la vista para el README y la
defensa.

## Cómo correr

Requisitos: Node.js 24+ y PostgreSQL (Neon 18.7 para la entrega; 17 en el entorno local
de desarrollo).

```powershell
npm install
Copy-Item .env.example .env
# completar DATABASE_URL en .env
npm run db:reset
npm start
```

Abrir <http://localhost:3000>. `npm run db:reset` recrea el esquema y carga el seed.

Prueba rápida de las consultas y del hosting:

```powershell
node --env-file-if-exists=.env scripts/test-queries.js
npm run db:verify
```

`db:verify` muestra el host configurado, la versión de PostgreSQL y los conteos de la
base; no imprime la clave.

## Estructura

```
db/
  01_schema.sql            esquema completo
  queries/q1..q4.sql       las cuatro consultas
src/
  config/tables.js         metadatos del CRUD
  db/pool.js               pool de PostgreSQL
  repositories/            SQL de tablas, consultas y ventas
  routes/                  CRUD, consultas, auditoría y ventas
  views/                   EJS
  server.js
scripts/
  db-reset.js              esquema + seed
  seed.js                  datos deterministas
public/styles.css
```

## Base de datos alojada

La base de la entrega está en **Neon** (PostgreSQL 18.7), en la región AWS US East 1.
La aplicación corre en local y se conecta por `DATABASE_URL`; el host se puede ver en
`/health`, que devuelve `dbHost` sin exponer la clave. Las credenciales viven en `.env`
y no se suben al repositorio.

El PostgreSQL 17 local quedó como entorno de desarrollo. El esquema y el seed son los
mismos; `npm run db:reset` se puede apuntar a cualquiera de los dos cambiando
`DATABASE_URL`.

## Equipo

- Leandro Jay
- Santiago Landaeta
- Miguel Luzardo
- Neilto Gandhi
- Santiago Padrón
