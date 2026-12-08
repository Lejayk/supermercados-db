-- Q2: inventario de una sucursal.
-- Parámetro: $1 = id de sucursal.
SELECT p.codigo_barras,
       p.nombre,
       cat.nombre AS categoria,
       i.stock_actual,
       i.stock_minimo,
       i.ubicacion,
       ROUND(i.stock_actual * p.precio_unitario, 2) AS valor_stock,
       CASE WHEN i.stock_actual < i.stock_minimo THEN 'REPONER' ELSE 'OK' END AS alerta
FROM inventario i
JOIN producto p    ON p.id = i.id_producto
JOIN categoria cat ON cat.id = p.id_categoria
WHERE i.id_sucursal = $1
ORDER BY cat.nombre, p.nombre;
