-- Q3: horarios de los empleados y ranking por cantidad de facturas emitidas.
SELECT e.nombres || ' ' || e.apellidos AS empleado,
       s.nombre AS sucursal,
       string_agg(
           CASE h.dia_semana
               WHEN 1 THEN 'Lun' WHEN 2 THEN 'Mar' WHEN 3 THEN 'Mié'
               WHEN 4 THEN 'Jue' WHEN 5 THEN 'Vie' WHEN 6 THEN 'Sáb'
               WHEN 7 THEN 'Dom'
           END || ' ' ||
           to_char(h.hora_inicio, 'HH24:MI') || '-' ||
           to_char(h.hora_fin, 'HH24:MI'),
           ', ' ORDER BY h.dia_semana, h.hora_inicio
       ) AS horario,
       COALESCE(f.n_facturas, 0) AS facturas,
       f.puesto
FROM empleado e
JOIN sucursal s ON s.id = e.id_sucursal
LEFT JOIN horario h ON h.id_empleado = e.id
LEFT JOIN (
    SELECT id_empleado,
           COUNT(*) AS n_facturas,
           RANK() OVER (ORDER BY COUNT(*) DESC) AS puesto
    FROM factura
    GROUP BY id_empleado
) f ON f.id_empleado = e.id
GROUP BY e.id, e.nombres, e.apellidos, s.nombre, f.n_facturas, f.puesto
ORDER BY f.puesto NULLS LAST, e.apellidos;
