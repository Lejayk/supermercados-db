import { query, pool } from '../src/db/pool.js';

const host = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL).host
  : 'sin DATABASE_URL';

const info = await query(`
  SELECT current_database() AS base,
         current_user AS usuario,
         inet_server_addr()::text AS direccion_servidor,
         version() AS version
`);

const counts = await query(`
  SELECT
    (SELECT count(*) FROM sucursal)::int AS sucursales,
    (SELECT count(*) FROM cliente)::int AS clientes,
    (SELECT count(*) FROM empleado)::int AS empleados,
    (SELECT count(*) FROM producto)::int AS productos,
    (SELECT count(*) FROM factura)::int AS facturas,
    (SELECT count(*) FROM factura_detalle)::int AS lineas,
    (SELECT count(*) FROM movimiento_inventario)::int AS movimientos,
    (SELECT count(*) FROM auditoria)::int AS auditoria
`);

console.log('Host configurado:', host);
console.table(info.rows);
console.table(counts.rows);

await pool.end();
