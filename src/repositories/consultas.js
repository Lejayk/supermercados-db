import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from '../db/pool.js';

const queriesDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../db/queries'
);

const read = (file) => fs.readFileSync(path.join(queriesDir, file), 'utf8');

const SQL = {
  q1: read('q1_clientes_region.sql'),
  q2: read('q2_inventario_sucursal.sql'),
  q3: read('q3_horarios_ranking.sql'),
  q4: read('q4_ranking_sucursales.sql'),
};

export async function clientesPorRegion(idRegion) {
  const { rows } = await query(SQL.q1, [idRegion]);
  return rows;
}

export async function inventarioSucursal(idSucursal) {
  const { rows } = await query(SQL.q2, [idSucursal]);
  return rows;
}

export async function horariosRanking() {
  const { rows } = await query(SQL.q3);
  return rows;
}

export async function rankingSucursales() {
  const { rows } = await query(SQL.q4);
  return rows;
}
