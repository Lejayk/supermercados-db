-- Q1: clientes con más compras en una región y el producto que más compraron.
-- Parámetro: $1 = id de región.
WITH compras AS (
    SELECT f.id_cliente, COUNT(*) AS n_compras
    FROM factura f
    JOIN sucursal s  ON s.id = f.id_sucursal
    JOIN direccion d ON d.id = s.id_direccion
    JOIN estado e    ON e.id = d.id_estado
    WHERE e.id_region = $1
    GROUP BY f.id_cliente
),
productos AS (
    SELECT f.id_cliente,
           fd.id_producto,
           SUM(fd.cantidad) AS unidades,
           ROW_NUMBER() OVER (
               PARTITION BY f.id_cliente
               ORDER BY SUM(fd.cantidad) DESC
           ) AS rn
    FROM factura f
    JOIN factura_detalle fd ON fd.id_factura = f.id
    JOIN sucursal s  ON s.id = f.id_sucursal
    JOIN direccion d ON d.id = s.id_direccion
    JOIN estado e    ON e.id = d.id_estado
    WHERE e.id_region = $1
    GROUP BY f.id_cliente, fd.id_producto
)
SELECT c.nombre,
       c.tipo_documento || '-' || c.documento AS documento,
       co.n_compras,
       p.nombre AS producto_top,
       pr.unidades
FROM compras co
JOIN cliente c ON c.id = co.id_cliente
LEFT JOIN productos pr ON pr.id_cliente = co.id_cliente AND pr.rn = 1
LEFT JOIN producto p   ON p.id = pr.id_producto
ORDER BY co.n_compras DESC, c.nombre
LIMIT 20;
