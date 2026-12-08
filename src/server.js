import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from './db/pool.js';
import { tables, groups } from './config/tables.js';
import { crudRouter, pgErrorMessage } from './routes/crud.js';
import { consultasRouter } from './routes/consultas.js';
import { auditoriaRouter } from './routes/auditoria.js';
import { ventasRouter } from './routes/ventas.js';
import { listColumns, formColumns, pkQueryString } from './repositories/crud.js';
import {
  displayValue,
  formValue,
  formatDate,
  formatDateTime,
  formatNumber,
} from './lib/format.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbHost = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL).host
  : 'sin DATABASE_URL';
const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(root, 'src', 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(root, 'public')));

app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

app.locals.tables = tables;
app.locals.groups = groups;
app.locals.listColumns = listColumns;
app.locals.formColumns = formColumns;
app.locals.pkQuery = (row, meta) => pkQueryString(meta, row);
app.locals.displayValue = displayValue;
app.locals.formValue = formValue;
app.locals.formatDate = formatDate;
app.locals.formatDateTime = formatDateTime;
app.locals.formatNumber = formatNumber;

app.get('/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({ ok: true, dbHost });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get('/', async (req, res, next) => {
  try {
    const counts = (
      await query(`
        SELECT
          (SELECT count(*) FROM sucursal)::int AS sucursales,
          (SELECT count(*) FROM cliente)::int AS clientes,
          (SELECT count(*) FROM empleado WHERE activo)::int AS empleados,
          (SELECT count(*) FROM producto WHERE activo)::int AS productos,
          (SELECT count(*) FROM factura)::int AS facturas,
          (SELECT COALESCE(SUM(total), 0) FROM v_factura_total)::numeric(14,2) AS ventas
      `)
    ).rows[0];

    const lowStock = (
      await query(`
        SELECT s.nombre AS sucursal,
               p.nombre AS producto,
               i.stock_actual,
               i.stock_minimo
        FROM inventario i
        JOIN sucursal s ON s.id = i.id_sucursal
        JOIN producto p ON p.id = i.id_producto
        WHERE i.stock_actual < i.stock_minimo
        ORDER BY (i.stock_minimo - i.stock_actual) DESC, s.nombre
        LIMIT 8
      `)
    ).rows;

    const lastInvoices = (
      await query(`
        SELECT f.id, f.numero, f.fecha, s.nombre AS sucursal, c.nombre AS cliente, v.total
        FROM factura f
        JOIN sucursal s ON s.id = f.id_sucursal
        JOIN cliente c ON c.id = f.id_cliente
        JOIN v_factura_total v ON v.id = f.id
        ORDER BY f.fecha DESC, f.id DESC
        LIMIT 8
      `)
    ).rows;

    res.render('home', {
      title: 'Inicio',
      counts,
      lowStock,
      lastInvoices,
    });
  } catch (error) {
    next(error);
  }
});

app.use('/consultas', consultasRouter);
app.use('/auditoria', auditoriaRouter);
app.use('/ventas', ventasRouter);
app.use('/', crudRouter);

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Página no encontrada',
    error: 'La página que buscás no existe.',
  });
});

app.use((error, req, res, next) => {
  console.error(error);
  const detail =
    process.env.NODE_ENV === 'production' ? '' : ` (${error.message})`;
  res.status(500).render('error', {
    title: 'Error',
    error: `${pgErrorMessage(error)}${detail}`,
  });
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`Servidor en http://localhost:${port} · Base: ${dbHost}`);
});
