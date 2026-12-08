import { Router } from 'express';
import { query } from '../db/pool.js';

export const auditoriaRouter = Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

auditoriaRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { tabla = '', operacion = '', desde = '', hasta = '' } = req.query;

    const conditions = [];
    const params = [];

    if (tabla) {
      params.push(tabla);
      conditions.push(`tabla = $${params.length}`);
    }
    if (operacion) {
      params.push(operacion);
      conditions.push(`operacion = $${params.length}`);
    }
    if (desde) {
      params.push(desde);
      conditions.push(`registrado_en >= $${params.length}::date`);
    }
    if (hasta) {
      params.push(hasta);
      conditions.push(`registrado_en < ($${params.length}::date + interval '1 day')`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = (
      await query(
        `SELECT * FROM v_auditoria ${where} ORDER BY registrado_en DESC, id DESC LIMIT 200`,
        params
      )
    ).rows;

    const tablas = (await query('SELECT DISTINCT tabla FROM auditoria ORDER BY 1')).rows.map(
      (row) => row.tabla
    );

    res.render('auditoria/list', {
      title: 'Auditoría',
      rows,
      tablas,
      filtros: { tabla, operacion, desde, hasta },
    });
  })
);
