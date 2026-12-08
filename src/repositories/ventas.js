import { query, withTransaction } from '../db/pool.js';
import { ValidationError } from './crud.js';

export async function getSaleFormOptions() {
  const [branches, clients, employees, products, methods] = await Promise.all([
    query('SELECT id, codigo, nombre FROM sucursal WHERE activa ORDER BY nombre'),
    query(
      'SELECT id, tipo_documento, documento, nombre FROM cliente ORDER BY nombre'
    ),
    query(`
      SELECT e.id,
             e.nombres || ' ' || e.apellidos AS nombre,
             e.id_sucursal,
             s.nombre AS sucursal,
             c.nombre AS cargo
      FROM empleado e
      JOIN sucursal s ON s.id = e.id_sucursal
      JOIN cargo c ON c.id = e.id_cargo
      WHERE e.activo AND c.nombre IN ('Cajero', 'Supervisor')
      ORDER BY s.nombre, e.apellidos, e.nombres
    `),
    query(`
      SELECT p.id, p.nombre, p.precio_unitario, i.tasa, c.nombre AS categoria
      FROM producto p
      JOIN impuesto i ON i.id = p.id_impuesto
      JOIN categoria c ON c.id = p.id_categoria
      WHERE p.activo
      ORDER BY p.nombre
    `),
    query('SELECT id, nombre FROM metodo_pago WHERE activo ORDER BY nombre'),
  ]);

  return {
    branches: branches.rows,
    clients: clients.rows,
    employees: employees.rows,
    products: products.rows,
    methods: methods.rows,
  };
}

function asArray(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

export async function createSale(payload) {
  const idSucursal = Number(payload.id_sucursal);
  const idCliente = Number(payload.id_cliente);
  const idEmpleado = Number(payload.id_empleado);
  const idMetodoPago = Number(payload.id_metodo_pago);

  if (!idSucursal || !idCliente || !idEmpleado || !idMetodoPago) {
    throw new ValidationError('Completá sucursal, cliente, empleado y método de pago.');
  }

  const products = asArray(payload.producto);
  const quantities = asArray(payload.cantidad);

  const lines = products
    .map((productId, index) => ({
      idProducto: Number(productId),
      cantidad: Number(quantities[index]),
    }))
    .filter((line) => line.idProducto && Number.isFinite(line.cantidad) && line.cantidad > 0);

  if (lines.length === 0) {
    throw new ValidationError('Agregá al menos una línea con producto y cantidad.');
  }

  return withTransaction(async (client) => {
    const employee = await client.query(
      'SELECT id_sucursal FROM empleado WHERE id = $1',
      [idEmpleado]
    );
    if (!employee.rows[0]) {
      throw new ValidationError('El empleado seleccionado no existe.');
    }
    if (Number(employee.rows[0].id_sucursal) !== idSucursal) {
      throw new ValidationError('El empleado no pertenece a la sucursal seleccionada.');
    }

    const invoice = await client.query(
      `INSERT INTO factura (id_sucursal, id_cliente, id_empleado)
       VALUES ($1, $2, $3)
       RETURNING id, numero, fecha`,
      [idSucursal, idCliente, idEmpleado]
    );
    const factura = invoice.rows[0];

    let linea = 1;
    for (const line of lines) {
      const productResult = await client.query(
        `SELECT p.id, p.nombre, p.precio_unitario, i.tasa
         FROM producto p
         JOIN impuesto i ON i.id = p.id_impuesto
         WHERE p.id = $1 AND p.activo`,
        [line.idProducto]
      );
      const product = productResult.rows[0];
      if (!product) {
        throw new ValidationError(`El producto ${line.idProducto} no existe o está inactivo.`);
      }

      await client.query(
        `INSERT INTO factura_detalle
           (id_factura, linea, id_producto, cantidad, precio_unitario, descuento, tasa_impuesto)
         VALUES ($1, $2, $3, $4, $5, 0, $6)`,
        [
          factura.id,
          linea,
          product.id,
          line.cantidad,
          product.precio_unitario,
          product.tasa,
        ]
      );

      await client.query(
        `INSERT INTO movimiento_inventario
           (id_sucursal, id_producto, tipo, cantidad, id_factura, motivo)
         VALUES ($1, $2, 'venta', $3, $4, $5)`,
        [idSucursal, product.id, line.cantidad, factura.id, `Venta ${factura.numero}`]
      );

      linea += 1;
    }

    const totalResult = await client.query(
      'SELECT total FROM v_factura_total WHERE id = $1',
      [factura.id]
    );
    const total = totalResult.rows[0].total;

    await client.query(
      `INSERT INTO pago (id_factura, id_metodo_pago, monto, referencia)
       VALUES ($1, $2, $3, $4)`,
      [factura.id, idMetodoPago, total, `POS-${factura.numero}`]
    );

    return { id: factura.id, numero: factura.numero, total };
  });
}

export async function getSale(id) {
  const header = await query(
    `SELECT f.id,
            f.numero,
            f.fecha,
            s.codigo AS sucursal_codigo,
            s.nombre AS sucursal,
            c.nombre AS cliente,
            c.tipo_documento || '-' || c.documento AS cliente_documento,
            e.nombres || ' ' || e.apellidos AS empleado,
            v.subtotal,
            v.impuesto,
            v.total
     FROM factura f
     JOIN sucursal s ON s.id = f.id_sucursal
     JOIN cliente c ON c.id = f.id_cliente
     JOIN empleado e ON e.id = f.id_empleado
     JOIN v_factura_total v ON v.id = f.id
     WHERE f.id = $1`,
    [id]
  );

  if (!header.rows[0]) return null;

  const lines = await query(
    `SELECT d.linea,
            p.nombre,
            d.cantidad,
            d.precio_unitario,
            d.descuento,
            d.tasa_impuesto,
            d.subtotal,
            d.monto_con_impuesto
     FROM factura_detalle d
     JOIN producto p ON p.id = d.id_producto
     WHERE d.id_factura = $1
     ORDER BY d.linea`,
    [id]
  );

  const payments = await query(
    `SELECT p.monto, p.fecha, p.referencia, m.nombre AS metodo
     FROM pago p
     JOIN metodo_pago m ON m.id = p.id_metodo_pago
     WHERE p.id_factura = $1
     ORDER BY p.id`,
    [id]
  );

  return { header: header.rows[0], lines: lines.rows, payments: payments.rows };
}
