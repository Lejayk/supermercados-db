import { query } from '../db/pool.js';
import { tables } from '../config/tables.js';

export class ValidationError extends Error {}

function metaFor(tableName) {
  const meta = tables[tableName];
  if (!meta) throw new ValidationError(`Tabla desconocida: ${tableName}`);
  return meta;
}

function convertValue(column, raw) {
  if (column.type === 'boolean') {
    return raw === 'true' || raw === '1' || raw === 'on';
  }
  if (column.type === 'number') {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      throw new ValidationError(`El campo "${column.label}" debe ser numérico.`);
    }
    return value;
  }
  return raw === '' ? null : raw;
}

function formEntries(meta, { forUpdate = false } = {}) {
  return Object.entries(meta.columns).filter(([name, column]) => {
    if (column.form === false || column.readonly) return false;
    if (forUpdate && meta.pk.includes(name)) return false;
    return true;
  });
}

export function listColumns(meta) {
  return Object.entries(meta.columns).filter(([, column]) => column.list !== false);
}

export function formColumns(meta) {
  return formEntries(meta);
}

export function pkValuesFromQuery(meta, queryParams) {
  return meta.pk.map((column, index) => {
    const value = queryParams[`k${index + 1}`];
    if (value === undefined || value === '') {
      throw new ValidationError('Falta la clave del registro.');
    }
    return value;
  });
}

export function pkValuesFromRow(meta, row) {
  return meta.pk.map((column) => row[column]);
}

export function pkQueryString(meta, row) {
  const params = new URLSearchParams();
  meta.pk.forEach((column, index) => params.set(`k${index + 1}`, row[column]));
  return params.toString();
}

export function pkWhere(meta, values) {
  const clause = meta.pk.map((column, index) => `${column} = $${index + 1}`).join(' AND ');
  return { clause, params: values };
}

export async function listRows(tableName, { search = '', limit = 100 } = {}) {
  const meta = metaFor(tableName);
  const params = [];
  let where = '';

  const term = search.trim();
  if (term && meta.search?.length) {
    params.push(`%${term}%`);
    where = `WHERE ${meta.search.map((column) => `${column}::text ILIKE $1`).join(' OR ')}`;
  }

  params.push(limit);
  const sql = `SELECT * FROM ${tableName} ${where} ORDER BY ${meta.orderBy} LIMIT $${params.length}`;
  const { rows } = await query(sql, params);
  return rows;
}

export async function getRow(tableName, pkValues) {
  const meta = metaFor(tableName);
  const { clause, params } = pkWhere(meta, pkValues);
  const { rows } = await query(`SELECT * FROM ${tableName} WHERE ${clause}`, params);
  return rows[0] ?? null;
}

export async function insertRow(tableName, data) {
  const meta = metaFor(tableName);
  if (meta.canCreate === false) {
    throw new ValidationError('Esta tabla no permite altas desde la interfaz.');
  }

  const columns = [];
  const values = [];

  for (const [name, column] of formEntries(meta)) {
    const raw = data[name];

    if (raw === undefined || raw === null || raw === '') {
      if (column.required) {
        throw new ValidationError(`El campo "${column.label}" es obligatorio.`);
      }
      if (column.default !== undefined && raw === undefined) {
        columns.push(name);
        values.push(column.default);
      }
      continue;
    }

    columns.push(name);
    values.push(convertValue(column, raw));
  }

  if (columns.length === 0) {
    throw new ValidationError('No hay datos para insertar.');
  }

  const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
  const sql = `INSERT INTO ${tableName} (${columns.join(', ')}) VALUES (${placeholders}) RETURNING *`;
  const { rows } = await query(sql, values);
  return rows[0];
}

export async function updateRow(tableName, pkValues, data) {
  const meta = metaFor(tableName);
  if (meta.canEdit === false) {
    throw new ValidationError('Esta tabla no permite ediciones desde la interfaz.');
  }

  const assignments = [];
  const values = [];

  for (const [name, column] of formEntries(meta, { forUpdate: true })) {
    const raw = data[name];
    if (raw === undefined) continue;
    if (raw === '' && !column.required) {
      assignments.push(`${name} = NULL`);
      continue;
    }
    if (raw === '' && column.required) {
      throw new ValidationError(`El campo "${column.label}" es obligatorio.`);
    }
    values.push(convertValue(column, raw));
    assignments.push(`${name} = $${values.length}`);
  }

  if (assignments.length === 0) {
    throw new ValidationError('No hay cambios para guardar.');
  }

  const { clause, params: pkParams } = pkWhere(meta, pkValues);
  const offset = values.length;
  const pkClause = meta.pk
    .map((column, index) => `${column} = $${offset + index + 1}`)
    .join(' AND ');

  const sql = `UPDATE ${tableName} SET ${assignments.join(', ')} WHERE ${pkClause} RETURNING *`;
  const { rows } = await query(sql, [...values, ...pkParams]);
  return rows[0] ?? null;
}

export async function deleteRow(tableName, pkValues) {
  const meta = metaFor(tableName);
  if (meta.canDelete === false) {
    throw new ValidationError('Esta tabla no permite borrados desde la interfaz.');
  }
  const { clause, params } = pkWhere(meta, pkValues);
  await query(`DELETE FROM ${tableName} WHERE ${clause}`, params);
}

export async function lookupOptions(tableName) {
  const meta = metaFor(tableName);
  const displaySql = meta.displaySql ?? 'nombre';
  const { rows } = await query(
    `SELECT id, ${displaySql} AS label FROM ${tableName} ORDER BY label`
  );
  return rows;
}

export async function lookupMap(tableName) {
  const rows = await lookupOptions(tableName);
  return Object.fromEntries(rows.map((row) => [String(row.id), row.label]));
}

export function fkTablesFor(meta, { forForm = false } = {}) {
  const entries = forForm ? formEntries(meta) : listColumns(meta);
  return [...new Set(entries.filter(([, column]) => column.type === 'fk').map(([, column]) => column.table))];
}
