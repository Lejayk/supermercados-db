import {
  clientesPorRegion,
  inventarioSucursal,
  horariosRanking,
  rankingSucursales,
} from '../src/repositories/consultas.js';
import { pool } from '../src/db/pool.js';

const q1 = await clientesPorRegion(1);
console.log('Q1 filas:', q1.length);
console.table(q1.slice(0, 5));

const q2 = await inventarioSucursal(1);
console.log('Q2 filas:', q2.length);
console.table(q2.slice(0, 5));

const q3 = await horariosRanking();
console.log('Q3 filas:', q3.length);
console.table(q3.slice(0, 5));

const q4 = await rankingSucursales();
console.log('Q4 filas:', q4.length);
console.table(q4);

await pool.end();
