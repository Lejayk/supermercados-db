import { Router } from 'express';
import { tables } from '../config/tables.js';
import * as crud from '../repositories/crud.js';

export const crudRouter = Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function pgErrorMessage(error) {
  if (error instanceof crud.ValidationError) return error.message;

  if (error.code === '23505') return 'Ya existe un registro con ese valor único.';
  if (error.code === '23001') {
    if (error.constraint === 'factura_detalle_id_producto_fkey') {
      return 'No se puede borrar el producto: tiene ventas registradas. Cambiá "Activo" a No para archivarlo.';
    }
    if (String(error.constraint ?? '').startsWith('movimiento_inventario')) {
      return 'No se puede borrar: tiene movimientos de inventario. Archivalo en lugar de borrarlo.';
    }
    return 'No se puede borrar: el registro está en uso por otros datos. Archivalo en lugar de borrarlo.';
  }
  if (error.code === '23503') {
    return 'El registro referencia un dato que no existe o que está en uso.';
  }
  if (error.code === '23514' && error.constraint === 'inventario_stock_actual_check') {
    return 'La operación dejaría el stock en negativo.';
  }
  if (error.code === '23514') return 'Algún valor no cumple una regla de la base de datos.';
  if (error.code === '23502') return 'Falta un campo obligatorio.';
  if (error.code === '22P02') return 'El formato de un dato no es válido.';
  if (error.code === '23P01') return 'El registro se solapa con otro existente.';
  if (error.code === 'P0001') return error.message;
  return 'Ocurrió un error al guardar el registro.';
}

function metaFor(req, res) {
  const meta = tables[req.params.table];
  if (!meta || meta.custom) return null;
  return meta;
}

async function loadFkOptions(meta) {
  const options = {};
  for (const tableName of crud.fkTablesFor(meta, { forForm: true })) {
    options[tableName] = await crud.lookupOptions(tableName);
  }
  return options;
}

function flashFromQuery(req) {
  return {
    message: typeof req.query.ok === 'string' ? req.query.ok : null,
    error: typeof req.query.error === 'string' ? req.query.error : null,
  };
}

crudRouter.get(
  '/:table',
  asyncHandler(async (req, res, next) => {
    const meta = metaFor(req, res);
    if (!meta) return next();

    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const rows = await crud.listRows(req.params.table, { search });

    const fkMaps = {};
    for (const tableName of crud.fkTablesFor(meta)) {
      fkMaps[tableName] = await crud.lookupMap(tableName);
    }

    res.render('crud/list', {
      title: meta.label,
      table: req.params.table,
      meta,
      rows,
      fkMaps,
      search,
      ...flashFromQuery(req),
    });
  })
);

crudRouter.get(
  '/:table/nuevo',
  asyncHandler(async (req, res, next) => {
    const meta = metaFor(req, res);
    if (!meta) return next();
    if (meta.canCreate === false) {
      return res.redirect(`/${req.params.table}?error=${encodeURIComponent('Esta tabla no permite altas.')}`);
    }

    res.render('crud/form', {
      title: `Nuevo — ${meta.singular}`,
      table: req.params.table,
      meta,
      row: {},
      isEdit: false,
      fkOptions: await loadFkOptions(meta),
      error: null,
    });
  })
);

crudRouter.post(
  '/:table',
  asyncHandler(async (req, res, next) => {
    const meta = metaFor(req, res);
    if (!meta) return next();

    try {
      await crud.insertRow(req.params.table, req.body);
      res.redirect(
        `/${req.params.table}?ok=${encodeURIComponent(`${meta.singular} creado correctamente.`)}`
      );
    } catch (error) {
      res.status(400).render('crud/form', {
        title: `Nuevo — ${meta.singular}`,
        table: req.params.table,
        meta,
        row: req.body,
        isEdit: false,
        fkOptions: await loadFkOptions(meta),
        error: pgErrorMessage(error),
      });
    }
  })
);

crudRouter.get(
  '/:table/editar',
  asyncHandler(async (req, res, next) => {
    const meta = metaFor(req, res);
    if (!meta) return next();
    if (meta.canEdit === false) {
      return res.redirect(`/${req.params.table}?error=${encodeURIComponent('Esta tabla no permite ediciones.')}`);
    }

    try {
      const pkValues = crud.pkValuesFromQuery(meta, req.query);
      const row = await crud.getRow(req.params.table, pkValues);
      if (!row) {
        return res.redirect(`/${req.params.table}?error=${encodeURIComponent('El registro no existe.')}`);
      }

      res.render('crud/form', {
        title: `Editar — ${meta.singular}`,
        table: req.params.table,
        meta,
        row,
        isEdit: true,
        pkValues,
        fkOptions: await loadFkOptions(meta),
        error: null,
      });
    } catch (error) {
      res.redirect(`/${req.params.table}?error=${encodeURIComponent(pgErrorMessage(error))}`);
    }
  })
);

crudRouter.post(
  '/:table/editar',
  asyncHandler(async (req, res, next) => {
    const meta = metaFor(req, res);
    if (!meta) return next();

    try {
      const pkValues = crud.pkValuesFromQuery(meta, req.body);
      await crud.updateRow(req.params.table, pkValues, req.body);
      res.redirect(
        `/${req.params.table}?ok=${encodeURIComponent(`${meta.singular} actualizado correctamente.`)}`
      );
    } catch (error) {
      let pkValues = [];
      try {
        pkValues = crud.pkValuesFromQuery(meta, req.body);
      } catch {
        // Si ni siquiera hay clave, se vuelve al listado.
      }
      res.status(400).render('crud/form', {
        title: `Editar — ${meta.singular}`,
        table: req.params.table,
        meta,
        row: req.body,
        isEdit: true,
        pkValues,
        fkOptions: await loadFkOptions(meta),
        error: pgErrorMessage(error),
      });
    }
  })
);

crudRouter.post(
  '/:table/eliminar',
  asyncHandler(async (req, res, next) => {
    const meta = metaFor(req, res);
    if (!meta) return next();

    try {
      const pkValues = crud.pkValuesFromQuery(meta, req.body);
      await crud.deleteRow(req.params.table, pkValues);
      res.redirect(
        `/${req.params.table}?ok=${encodeURIComponent(`${meta.singular} eliminado correctamente.`)}`
      );
    } catch (error) {
      res.redirect(
        `/${req.params.table}?error=${encodeURIComponent(pgErrorMessage(error))}`
      );
    }
  })
);
