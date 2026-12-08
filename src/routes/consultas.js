import { Router } from 'express';
import { query } from '../db/pool.js';
import {
  clientesPorRegion,
  inventarioSucursal,
  horariosRanking,
  rankingSucursales,
} from '../repositories/consultas.js';

export const consultasRouter = Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

consultasRouter.get('/', (req, res) => {
  res.render('consultas/index', { title: 'Consultas' });
});

consultasRouter.get(
  '/q1',
  asyncHandler(async (req, res) => {
    const regions = (await query('SELECT id, nombre FROM region ORDER BY nombre')).rows;
    const selected = Number(req.query.region ?? regions[0]?.id ?? 0);
    const rows = selected ? await clientesPorRegion(selected) : [];

    res.render('consultas/q1', {
      title: 'Q1 · Clientes por región',
      regions,
      selected,
      rows,
    });
  })
);

consultasRouter.get(
  '/q2',
  asyncHandler(async (req, res) => {
    const sucursales = (
      await query('SELECT id, codigo, nombre FROM sucursal ORDER BY nombre')
    ).rows;
    const selected = Number(req.query.sucursal ?? sucursales[0]?.id ?? 0);
    const rows = selected ? await inventarioSucursal(selected) : [];

    res.render('consultas/q2', {
      title: 'Q2 · Inventario por sucursal',
      sucursales,
      selected,
      rows,
    });
  })
);

consultasRouter.get(
  '/q3',
  asyncHandler(async (req, res) => {
    const rows = await horariosRanking();
    res.render('consultas/q3', { title: 'Q3 · Horarios y ranking', rows });
  })
);

consultasRouter.get(
  '/q4',
  asyncHandler(async (req, res) => {
    const rows = await rankingSucursales();
    res.render('consultas/q4', { title: 'Q4 · Ranking de sucursales', rows });
  })
);
