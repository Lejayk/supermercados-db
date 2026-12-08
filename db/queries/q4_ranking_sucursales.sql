-- Q4: ranking de sucursales por ventas.
WITH ventas AS (
    SELECT f.id_sucursal,
           COUNT(DISTINCT f.id) AS n_facturas,
           SUM(fd.subtotal * (1 + fd.tasa_impuesto / 100)) AS total
    FROM factura f
    JOIN factura_detalle fd ON fd.id_factura = f.id
    GROUP BY f.id_sucursal
)
SELECT RANK() OVER (ORDER BY v.total DESC) AS puesto,
       s.codigo,
       s.nombre,
       d.municipio,
       e.nombre AS estado,
       r.nombre AS region,
       v.n_facturas,
       ROUND(v.total, 2) AS ventas
FROM ventas v
JOIN sucursal s  ON s.id = v.id_sucursal
JOIN direccion d ON d.id = s.id_direccion
JOIN estado e    ON e.id = d.id_estado
JOIN region r    ON r.id = e.id_region
ORDER BY v.total DESC;
