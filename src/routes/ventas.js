import { Router } from 'express';
import { getSaleFormOptions, createSale, getSale } from '../repositories/ventas.js';
import { pgErrorMessage } from './crud.js';

export const ventasRouter = Router();

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

ventasRouter.get(
  '/nueva',
  asyncHandler(async (req, res) => {
    res.render('ventas/nueva', {
      title: 'Nueva venta',
      options: await getSaleFormOptions(),
      old: null,
      error: null,
    });
  })
);

ventasRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    try {
      const sale = await createSale(req.body);
      res.redirect(
        `/ventas/${sale.id}?ok=${encodeURIComponent(`Venta ${sale.numero} registrada.`)}`
      );
    } catch (error) {
      res.status(400).render('ventas/nueva', {
        title: 'Nueva venta',
        options: await getSaleFormOptions(),
        old: req.body,
        error: pgErrorMessage(error),
      });
    }
  })
);

ventasRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).render('error', {
        title: 'Venta no encontrada',
        error: 'La venta solicitada no existe.',
      });
    }

    const sale = await getSale(id);
    if (!sale) {
      return res.status(404).render('error', {
        title: 'Venta no encontrada',
        error: 'La venta solicitada no existe.',
      });
    }

    res.render('ventas/detalle', {
      title: `Venta ${sale.header.numero}`,
      sale,
      message: typeof req.query.ok === 'string' ? req.query.ok : null,
    });
  })
);
