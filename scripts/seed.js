// Seed determinista del proyecto Supermercados.
// Se puede ejecutar solo (npm run db:seed) o desde db-reset.js.

import { pool } from '../src/db/pool.js';

// PRNG determinista para que los datos sean reproducibles.
function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20261206);
const int = (min, max) => Math.floor(rnd() * (max - min + 1)) + min;
const pick = (arr) => arr[int(0, arr.length - 1)];
const chance = (p) => rnd() < p;
const round2 = (n) => Number(n.toFixed(2));
const pad = (n, size) => String(n).padStart(size, '0');

function dateOnly(year, month, day) {
  return `${year}-${pad(month, 2)}-${pad(day, 2)}`;
}

async function insert(client, table, row) {
  const cols = Object.keys(row);
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
  const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`;
  const { rows } = await client.query(sql, Object.values(row));
  return rows[0];
}

export async function seed(client) {
  console.log('Seed: catálogos y geografía...');

  const regionNames = ['Capital', 'Central', 'Occidente'];
  const regionByName = {};
  for (const nombre of regionNames) {
    regionByName[nombre] = await insert(client, 'region', { nombre });
  }

  const stateDefs = [
    { nombre: 'Distrito Capital', region: 'Capital' },
    { nombre: 'Miranda', region: 'Capital' },
    { nombre: 'Carabobo', region: 'Central' },
    { nombre: 'Aragua', region: 'Central' },
    { nombre: 'Zulia', region: 'Occidente' },
    { nombre: 'Lara', region: 'Occidente' },
  ];
  const stateByName = {};
  for (const def of stateDefs) {
    stateByName[def.nombre] = await insert(client, 'estado', {
      id_region: regionByName[def.region].id,
      nombre: def.nombre,
    });
  }

  const categorias = [
    'Alimentos',
    'Bebidas',
    'Limpieza',
    'Cuidado personal',
    'Carnes',
    'Frutas y verduras',
    'Panadería',
    'Congelados',
  ];
  const categoriaByName = {};
  for (const nombre of categorias) {
    categoriaByName[nombre] = await insert(client, 'categoria', { nombre });
  }

  const impuestoDefs = [
    { nombre: 'Exento', tasa: 0 },
    { nombre: 'IVA Reducido', tasa: 8 },
    { nombre: 'IVA General', tasa: 16 },
  ];
  const impuestoByName = {};
  for (const def of impuestoDefs) {
    impuestoByName[def.nombre] = await insert(client, 'impuesto', def);
  }

  const cargos = ['Cajero', 'Reponedor', 'Supervisor', 'Gerente', 'Almacenista', 'Seguridad'];
  const cargoByName = {};
  for (const nombre of cargos) {
    cargoByName[nombre] = await insert(client, 'cargo', { nombre });
  }

  const metodos = ['Efectivo', 'Débito', 'Crédito', 'Pago Móvil', 'Zelle'];
  const metodoByName = {};
  for (const nombre of metodos) {
    metodoByName[nombre] = await insert(client, 'metodo_pago', { nombre });
  }

  console.log('Seed: sucursales...');

  const branchDefs = [
    {
      codigo: 'S01',
      nombre: 'Sucursal Centro',
      estado: 'Distrito Capital',
      municipio: 'Libertador',
      parroquia: 'Catedral',
      detalle: 'Av. Urdaneta, Local 1',
      telefono: '+58 212 5550101',
    },
    {
      codigo: 'S02',
      nombre: 'Sucursal Sabana Grande',
      estado: 'Distrito Capital',
      municipio: 'Libertador',
      parroquia: 'El Recreo',
      detalle: 'Av. Casanova, Local 12',
      telefono: '+58 212 5550102',
    },
    {
      codigo: 'S03',
      nombre: 'Sucursal Chacao',
      estado: 'Miranda',
      municipio: 'Chacao',
      parroquia: 'El Rosal',
      detalle: 'Av. Francisco de Miranda, Local 4',
      telefono: '+58 212 5550103',
    },
    {
      codigo: 'S04',
      nombre: 'Sucursal Valencia',
      estado: 'Carabobo',
      municipio: 'Valencia',
      parroquia: 'San José',
      detalle: 'Av. Bolívar, Local 8',
      telefono: '+58 241 5550201',
    },
    {
      codigo: 'S05',
      nombre: 'Sucursal Naguanagua',
      estado: 'Carabobo',
      municipio: 'Naguanagua',
      parroquia: 'Naguanagua',
      detalle: 'Av. Universidad, Local 3',
      telefono: '+58 241 5550202',
    },
    {
      codigo: 'S06',
      nombre: 'Sucursal Maracay',
      estado: 'Aragua',
      municipio: 'Girardot',
      parroquia: 'Las Delicias',
      detalle: 'Av. Las Delicias, Local 6',
      telefono: '+58 243 5550301',
    },
    {
      codigo: 'S07',
      nombre: 'Sucursal Maracaibo',
      estado: 'Zulia',
      municipio: 'Maracaibo',
      parroquia: 'Bolívar',
      detalle: 'Av. 5 de Julio, Local 2',
      telefono: '+58 261 5550401',
    },
    {
      codigo: 'S08',
      nombre: 'Sucursal Barquisimeto',
      estado: 'Lara',
      municipio: 'Iribarren',
      parroquia: 'Concepción',
      detalle: 'Av. 20, Local 9',
      telefono: '+58 251 5550501',
    },
  ];

  const branches = [];
  for (const def of branchDefs) {
    const direccion = await insert(client, 'direccion', {
      id_estado: stateByName[def.estado].id,
      municipio: def.municipio,
      parroquia: def.parroquia,
      detalle: def.detalle,
    });
    const sucursal = await insert(client, 'sucursal', {
      codigo: def.codigo,
      nombre: def.nombre,
      id_direccion: direccion.id,
      telefono: def.telefono,
      fecha_apertura: dateOnly(2010 + int(0, 12), int(1, 12), int(1, 28)),
      activa: true,
    });
    branches.push(sucursal);
  }

  console.log('Seed: clientes...');

  const municipalities = {
    'Distrito Capital': ['Libertador'],
    Miranda: ['Chacao', 'Sucre', 'Baruta'],
    Carabobo: ['Valencia', 'Naguanagua', 'San Diego'],
    Aragua: ['Girardot', 'Santiago Mariño'],
    Zulia: ['Maracaibo', 'San Francisco'],
    Lara: ['Iribarren', 'Palavecino'],
  };
  const parroquias = ['Catedral', 'El Recreo', 'San José', 'La Candelaria', 'Bolívar', 'Concepción'];
  const calles = ['Av. Bolívar', 'Av. Libertador', 'Calle 5', 'Av. Universidad', 'Calle 20', 'Av. Principal'];

  const firstNames = [
    'Ana', 'Luis', 'María', 'Carlos', 'José', 'Daniela', 'Pedro', 'Rosa',
    'Jorge', 'Gabriela', 'Miguel', 'Sofía', 'Rafael', 'Valeria', 'Andrés',
    'Carmen', 'Fernando', 'Paola', 'Ricardo', 'Laura', 'Manuel', 'Elena',
    'Diego', 'Lucía', 'Alejandro',
  ];
  const lastNames = [
    'González', 'Rodríguez', 'Pérez', 'Hernández', 'García', 'Martínez',
    'López', 'Sánchez', 'Ramírez', 'Torres', 'Flores', 'Rivas', 'Mendoza',
    'Castillo', 'Ortiz', 'Silva', 'Vargas', 'Romero', 'Suárez', 'Peña',
    'Navarro', 'Cabrera', 'Molina', 'Acosta', 'Reyes',
  ];
  const companies = [
    'Inversiones La Estrella, C.A.',
    'Comercial El Trigal, C.A.',
    'Distribuidora Delta, C.A.',
    'Alimentos Andinos, C.A.',
    'Servicios Integrales Centro, C.A.',
    'Grupo Mercantil Bolívar, C.A.',
  ];

  const clients = [];
  for (let i = 0; i < 30; i += 1) {
    const isCompany = i >= 24;
    const stateName = pick(Object.keys(municipalities));
    const direccion = await insert(client, 'direccion', {
      id_estado: stateByName[stateName].id,
      municipio: pick(municipalities[stateName]),
      parroquia: pick(parroquias),
      detalle: `${pick(calles)}, Casa ${int(1, 120)}`,
    });

    const tipoDocumento = isCompany ? 'J' : i % 9 === 0 ? 'E' : 'V';
    const documento = isCompany
      ? String(30000000 + i)
      : String(12000000 + i * 137);
    const nombre = isCompany
      ? companies[i - 24]
      : `${firstNames[i % firstNames.length]} ${lastNames[i % lastNames.length]} ${lastNames[(i + 5) % lastNames.length]}`;

    const cliente = await insert(client, 'cliente', {
      tipo_documento: tipoDocumento,
      documento,
      nombre,
      correo: `cliente${i + 1}@correo.com`,
      id_direccion: direccion.id,
    });
    clients.push(cliente);

    const phoneCount = int(1, 2);
    for (let p = 0; p < phoneCount; p += 1) {
      await insert(client, 'cliente_telefono', {
        id_cliente: cliente.id,
        telefono: `+58 4${int(12, 24)} ${int(100, 999)}${int(1000, 9999)}`,
        tipo: p === 0 ? 'movil' : 'fijo',
      });
    }
  }

  console.log('Seed: empleados y horarios...');

  const employees = [];
  let employeeIndex = 0;
  for (let b = 0; b < branches.length; b += 1) {
    for (let k = 0; k < 3; k += 1) {
      const cargoNombre = k < 2 ? 'Cajero' : 'Supervisor';
      const empleado = await insert(client, 'empleado', {
        cedula: `${employeeIndex % 9 === 0 ? 'E' : 'V'}${15000000 + employeeIndex * 173}`,
        nombres: firstNames[employeeIndex],
        apellidos: `${lastNames[employeeIndex]} ${lastNames[(employeeIndex + 7) % lastNames.length]}`,
        id_sucursal: branches[b].id,
        id_cargo: cargoByName[cargoNombre].id,
        fecha_ingreso: dateOnly(2018 + int(0, 7), int(1, 12), int(1, 28)),
        activo: true,
      });
      employees.push({ ...empleado, cargoNombre });
      employeeIndex += 1;
    }
  }

  const gerente = await insert(client, 'empleado', {
    cedula: `V${15000000 + employeeIndex * 173}`,
    nombres: firstNames[employeeIndex],
    apellidos: `${lastNames[employeeIndex]} ${lastNames[(employeeIndex + 7) % lastNames.length]}`,
    id_sucursal: branches[0].id,
    id_cargo: cargoByName.Gerente.id,
    fecha_ingreso: dateOnly(2017, 3, 15),
    activo: true,
  });
  employees.push({ ...gerente, cargoNombre: 'Gerente' });

  const shifts = [
    ['07:00', '15:00'],
    ['15:00', '23:00'],
    ['08:00', '16:00'],
  ];
  for (let i = 0; i < employees.length; i += 1) {
    const days = i % 2 === 0 ? [1, 2, 3, 4, 5] : [2, 3, 4, 5, 6];
    const [horaInicio, horaFin] = shifts[i % shifts.length];
    for (const dia of days) {
      await insert(client, 'horario', {
        id_empleado: employees[i].id,
        dia_semana: dia,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
      });
    }
  }

  console.log('Seed: productos...');

  const productDefs = [
    ['Arroz blanco 1 kg', 'Alimentos', 2.5],
    ['Harina de maíz 1 kg', 'Alimentos', 1.8],
    ['Pasta larga 500 g', 'Alimentos', 1.6],
    ['Aceite vegetal 1 L', 'Alimentos', 3.2],
    ['Azúcar 1 kg', 'Alimentos', 1.4],
    ['Sal 500 g', 'Alimentos', 0.8],
    ['Café molido 500 g', 'Alimentos', 4.5],
    ['Lentejas 500 g', 'Alimentos', 2.1],
    ['Caraotas negras 1 kg', 'Alimentos', 2.8],
    ['Atún en aceite 140 g', 'Alimentos', 2.2],
    ['Sardinas 170 g', 'Alimentos', 1.9],
    ['Avena 500 g', 'Alimentos', 2.4],
    ['Leche 1 L', 'Alimentos', 2.3],
    ['Agua mineral 1.5 L', 'Bebidas', 1.0],
    ['Refresco cola 2 L', 'Bebidas', 2.8],
    ['Jugo de naranja 1 L', 'Bebidas', 3.5],
    ['Malta 355 ml', 'Bebidas', 1.2],
    ['Cerveza 355 ml', 'Bebidas', 2.0],
    ['Té frío 500 ml', 'Bebidas', 1.5],
    ['Bebida energética 250 ml', 'Bebidas', 3.0],
    ['Detergente 1 kg', 'Limpieza', 4.8],
    ['Cloro 1 L', 'Limpieza', 1.9],
    ['Jabón en polvo 1 kg', 'Limpieza', 5.2],
    ['Suavizante 1 L', 'Limpieza', 3.6],
    ['Limpiavidrios 500 ml', 'Limpieza', 2.6],
    ['Papel higiénico 4 rollos', 'Limpieza', 5.5],
    ['Servilletas 100 u', 'Limpieza', 1.8],
    ['Bolsas de basura 30 u', 'Limpieza', 3.4],
    ['Shampoo 400 ml', 'Cuidado personal', 4.2],
    ['Jabón de baño 110 g', 'Cuidado personal', 1.3],
    ['Pasta dental 100 ml', 'Cuidado personal', 2.8],
    ['Desodorante 150 ml', 'Cuidado personal', 3.9],
    ['Enjuague bucal 500 ml', 'Cuidado personal', 3.2],
    ['Cepillo de dientes', 'Cuidado personal', 2.0],
    ['Crema corporal 200 ml', 'Cuidado personal', 4.6],
    ['Afeitadora desechable 3 u', 'Cuidado personal', 2.9],
    ['Pollo entero 1 kg', 'Carnes', 4.5],
    ['Carne molida 1 kg', 'Carnes', 6.8],
    ['Chuleta de cerdo 1 kg', 'Carnes', 7.2],
    ['Muslo de pollo 1 kg', 'Carnes', 4.2],
    ['Carne para bistec 1 kg', 'Carnes', 8.5],
    ['Salchichas 500 g', 'Carnes', 3.6],
    ['Manzana 1 kg', 'Frutas y verduras', 3.2],
    ['Cambur 1 kg', 'Frutas y verduras', 1.6],
    ['Tomate 1 kg', 'Frutas y verduras', 2.4],
    ['Cebolla 1 kg', 'Frutas y verduras', 2.1],
    ['Papa 1 kg', 'Frutas y verduras', 2.0],
    ['Zanahoria 1 kg', 'Frutas y verduras', 1.8],
    ['Pan canilla', 'Panadería', 1.2],
    ['Pan de sándwich', 'Panadería', 2.8],
    ['Pan integral', 'Panadería', 3.2],
    ['Croissant', 'Panadería', 1.5],
    ['Tortillas de maíz', 'Panadería', 2.4],
    ['Pan de hamburguesa', 'Panadería', 2.6],
    ['Helado de chocolate 1 L', 'Congelados', 5.5],
    ['Papas congeladas 1 kg', 'Congelados', 4.8],
    ['Vegetales mixtos 500 g', 'Congelados', 3.9],
    ['Pizza congelada', 'Congelados', 6.5],
    ['Nuggets de pollo 500 g', 'Congelados', 5.2],
    ['Camarones congelados 500 g', 'Congelados', 7.8],
  ];

  const taxByCategory = {
    Alimentos: 'Exento',
    Bebidas: 'IVA General',
    Limpieza: 'IVA General',
    'Cuidado personal': 'IVA General',
    Carnes: 'Exento',
    'Frutas y verduras': 'Exento',
    Panadería: 'Exento',
    Congelados: 'IVA General',
  };

  const products = [];
  for (let i = 0; i < productDefs.length; i += 1) {
    const [nombre, categoriaNombre, base] = productDefs[i];
    const impuesto = impuestoByName[taxByCategory[categoriaNombre]];
    const producto = await insert(client, 'producto', {
      codigo_barras: `759${String(10000000000 + i).slice(1)}`,
      nombre,
      id_categoria: categoriaByName[categoriaNombre].id,
      id_impuesto: impuesto.id,
      precio_unitario: round2(base * (0.95 + rnd() * 0.2)),
      activo: true,
    });
    products.push({ ...producto, tasa: Number(impuesto.tasa) });
  }

  console.log('Seed: inventario inicial...');

  const initialDate = new Date(Date.now() - 400 * 86_400_000);
  for (const branch of branches) {
    for (const product of products) {
      await insert(client, 'inventario', {
        id_sucursal: branch.id,
        id_producto: product.id,
        stock_actual: 0,
        stock_minimo: int(20, 80),
        ubicacion: `Pasillo ${int(1, 12)} - Estante ${int(1, 6)}`,
      });
      await insert(client, 'movimiento_inventario', {
        id_sucursal: branch.id,
        id_producto: product.id,
        tipo: 'entrada',
        cantidad: int(150, 600),
        fecha: initialDate,
        motivo: 'Carga inicial',
      });
    }
  }

  console.log('Seed: facturas, pagos y movimientos...');

  const cashiersByBranch = new Map();
  for (const employee of employees) {
    if (employee.cargoNombre !== 'Cajero') continue;
    if (!cashiersByBranch.has(employee.id_sucursal)) {
      cashiersByBranch.set(employee.id_sucursal, []);
    }
    cashiersByBranch.get(employee.id_sucursal).push(employee);
  }

  const branchWeights = [1.6, 1.4, 1.2, 1.0, 0.9, 0.8, 0.7, 0.6];
  const branchTotalWeight = branchWeights.reduce((a, b) => a + b, 0);

  function pickBranch() {
    let r = rnd() * branchTotalWeight;
    for (let i = 0; i < branches.length; i += 1) {
      r -= branchWeights[i];
      if (r <= 0) return branches[i];
    }
    return branches[branches.length - 1];
  }

  function pickClient() {
    const index = Math.floor(Math.pow(rnd(), 1.7) * clients.length);
    return clients[Math.min(index, clients.length - 1)];
  }

  const invoiceCount = 500;
  for (let n = 1; n <= invoiceCount; n += 1) {
    const branch = pickBranch();
    const cashiers = cashiersByBranch.get(branch.id);
    const employee = pick(cashiers);
    const clienteActual = pickClient();
    const fecha = new Date(
      Date.now() - int(0, 365) * 86_400_000 - int(0, 23) * 3_600_000 - int(0, 59) * 60_000
    );

    const factura = await insert(client, 'factura', {
      fecha,
      id_sucursal: branch.id,
      id_cliente: clienteActual.id,
      id_empleado: employee.id,
    });

    const lineCount = int(1, 6);
    const used = new Set();
    while (used.size < lineCount) {
      used.add(products[int(0, products.length - 1)]);
    }

    let total = 0;
    let linea = 1;
    for (const product of used) {
      const cantidad = int(1, 5);
      const precio = Number(product.precio_unitario);
      const descuento = chance(0.08) ? round2(precio * cantidad * 0.1) : 0;
      const subtotal = round2(precio * cantidad - descuento);
      const montoConImpuesto = round2(subtotal * (1 + product.tasa / 100));
      total = round2(total + montoConImpuesto);

      await insert(client, 'factura_detalle', {
        id_factura: factura.id,
        linea,
        id_producto: product.id,
        cantidad,
        precio_unitario: precio,
        descuento,
        tasa_impuesto: product.tasa,
      });

      await insert(client, 'movimiento_inventario', {
        id_sucursal: branch.id,
        id_producto: product.id,
        tipo: 'venta',
        cantidad,
        fecha,
        id_factura: factura.id,
        motivo: `Venta ${factura.numero}`,
      });

      linea += 1;
    }

    const metodoNombre = pick(metodos);
    await insert(client, 'pago', {
      id_factura: factura.id,
      id_metodo_pago: metodoByName[metodoNombre].id,
      monto: total,
      fecha: new Date(fecha.getTime() + int(1, 120) * 60_000),
      referencia: metodoNombre === 'Efectivo' ? null : `REF-${int(100000, 999999)}`,
    });

    if (n % 100 === 0) {
      console.log(`Seed: ${n}/${invoiceCount} facturas...`);
    }
  }

  // Dejar algunos productos por debajo del mínimo para demostrar la alerta de Q2.
  await client.query(`
    UPDATE inventario
       SET stock_minimo = stock_actual + 15 + (id_producto % 10)
     WHERE (id_sucursal * 31 + id_producto) % 13 = 0
  `);

  const { rows: counts } = await client.query(`
    SELECT
      (SELECT count(*) FROM sucursal) AS sucursales,
      (SELECT count(*) FROM cliente) AS clientes,
      (SELECT count(*) FROM empleado) AS empleados,
      (SELECT count(*) FROM producto) AS productos,
      (SELECT count(*) FROM factura) AS facturas,
      (SELECT count(*) FROM factura_detalle) AS lineas,
      (SELECT count(*) FROM movimiento_inventario) AS movimientos,
      (SELECT count(*) FROM auditoria) AS auditoria
  `);

  console.log('Seed terminado:', counts[0]);
}

const isMain = process.argv[1] && process.argv[1].replaceAll('\\', '/').endsWith('/scripts/seed.js');

if (isMain) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await seed(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error en el seed:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
