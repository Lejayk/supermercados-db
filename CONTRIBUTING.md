# Cómo contribuir

Proyecto final de Base de Datos 2026C. Repositorio:
https://github.com/Lejayk/supermercados-db

## Estado actual

MVP funcional: esquema, seed, CRUD de las 19 tablas, venta con detalle y las cuatro
consultas. La base está alojada en Neon y la app corre en local. La guía de defensa está
en `docs/defensa/`.
El plan está en [`docs/PLAN.md`](docs/PLAN.md); las tareas y su estado, en
[`docs/BACKLOG.md`](docs/BACKLOG.md).

## Requisitos

- Git.
- Node.js 24 o superior.
- PostgreSQL: Neon 18.7 para la entrega; 17 local para desarrollo.
- La cadena de conexión. Se comparte por canal privado; **no va al repositorio**.

## Cómo tomar una tarea

1. Elegí un issue abierto del [tablero](https://github.com/Lejayk/supermercados-db/issues).
2. Comentá que lo vas a tomar para que nadie lo duplique.
3. Creá una rama desde `main` con el nombre de la tarea.
4. Hacé el trabajo y abrí un Pull Request.
5. Pedí revisión a otro integrante.

## Flujo de ramas

```
main                  estable, siempre carga
feat/<tema>           funcionalidad nueva
fix/<tema>            corrección
docs/<tema>           documentación
```

Commits con [Conventional Commits](https://www.conventionalcommits.org/) en inglés:

```
feat(db): add schema v1
fix(app): handle duplicate barcode
docs(plan): clarify Q1 region filter
```

Un PR = una tarea. Si el cambio crece, se parte.

## Puesta en marcha

1. Clonar el repositorio:

   ```powershell
   git clone https://github.com/Lejayk/supermercados-db.git
   cd supermercados-db
   ```

2. Instalar dependencias:

   ```powershell
   npm install
   ```

3. Copiar las variables de entorno:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Completar `DATABASE_URL` en `.env` (local o Neon, con `sslmode=require` si aplica).

5. Recrear el esquema y cargar el seed:

   ```powershell
   npm run db:reset
   ```

   El comando ejecuta `db/01_schema.sql` y `scripts/seed.js`; no hace falta `psql`.

6. Levantar la aplicación:

   ```powershell
   npm start
   ```

   Queda en <http://localhost:3000> conectada a la base configurada.

Para probar las consultas sin abrir el navegador:

```powershell
node --env-file-if-exists=.env scripts/test-queries.js
```

## Convenciones

- **Base de datos:** nombres en español, `snake_case`; PK `id`; FK `id_<tabla>`;
  estados con `CHECK`; sin `ENUM` salvo que se justifique.
- **Código:** identificadores en inglés; textos de interfaz en español.
- **SQL:** siempre parametrizado; nunca concatenar valores.
- **Archivos:** UTF-8. No editar archivos con PowerShell redirection (`>`), porque
  rompe los acentos; usar el editor.
- **Secretos:** `.env` y credenciales fuera de Git. Si se filtra una clave, se rota.
- **Datos:** el seed debe ser reproducible; nada de datos inventados a mano en la base
  de producción.

## Criterio de terminado (Definition of Done)

- El cambio funciona desde una base vacía (`db:reset` cuando exista).
- No hay secretos ni credenciales en el diff.
- El issue está vinculado al PR (`Closes #N`).
- La documentación afectada está actualizada.
- Otro integrante revisó el PR.

## Dudas

Si el modelo o una regla no está clara, se pregunta antes de inventar. Las decisiones
de diseño se registran en `docs/PLAN.md` o en el issue correspondiente.
