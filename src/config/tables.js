// Metadatos de las tablas para el CRUD genérico.
// Las etiquetas están en español; los identificadores del código, en inglés.

const id = (label = 'ID') => ({
  type: 'number',
  label,
  readonly: true,
  form: false,
  list: true,
});

const text = (label, extra = {}) => ({ type: 'text', label, ...extra });
const area = (label, extra = {}) => ({ type: 'textarea', label, ...extra });
const num = (label, extra = {}) => ({ type: 'number', label, step: '0.01', ...extra });
const bool = (label, extra = {}) => ({ type: 'boolean', label, ...extra });
const date = (label, extra = {}) => ({ type: 'date', label, ...extra });
const datetime = (label, extra = {}) => ({ type: 'datetime', label, ...extra });
const time = (label, extra = {}) => ({ type: 'time', label, ...extra });
const select = (label, options, extra = {}) => ({
  type: 'select',
  label,
  options: options.map((option) =>
    typeof option === 'string' ? { value: option, label: option } : option
  ),
  ...extra,
});
const fk = (label, table, displaySql = 'nombre', extra = {}) => ({
  type: 'fk',
  label,
  table,
  displaySql,
  ...extra,
});

const dias = [
  { value: '1', label: 'Lunes' },
  { value: '2', label: 'Martes' },
  { value: '3', label: 'Miércoles' },
  { value: '4', label: 'Jueves' },
  { value: '5', label: 'Viernes' },
  { value: '6', label: 'Sábado' },
  { value: '7', label: 'Domingo' },
];

export const tables = {
  sucursal: {
    group: 'Operación',
    label: 'Sucursales',
    singular: 'Sucursal',
    pk: ['id'],
    displaySql: "codigo || ' · ' || nombre",
    orderBy: 'codigo',
    search: ['codigo', 'nombre', 'telefono'],
    columns: {
      id: id(),
      codigo: text('Código', { required: true }),
      nombre: text('Nombre', { required: true }),
      id_direccion: fk('Dirección', 'direccion', "municipio || ' · ' || detalle", {
        required: true,
      }),
      telefono: text('Teléfono'),
      fecha_apertura: date('Fecha de apertura', { required: true }),
      activa: bool('Activa', { default: true }),
    },
  },

  cliente: {
    group: 'Operación',
    label: 'Clientes',
    singular: 'Cliente',
    pk: ['id'],
    orderBy: 'nombre',
    search: ['nombre', 'documento', 'correo'],
    columns: {
      id: id(),
      tipo_documento: select('Tipo de documento', ['V', 'E', 'J', 'G'], { required: true }),
      documento: text('Documento', { required: true }),
      nombre: text('Nombre o razón social', { required: true }),
      correo: text('Correo'),
      id_direccion: fk('Dirección', 'direccion', "municipio || ' · ' || detalle"),
      creado_en: datetime('Creado', { readonly: true, form: false }),
    },
  },

  cliente_telefono: {
    group: 'Operación',
    label: 'Teléfonos de clientes',
    singular: 'Teléfono de cliente',
    pk: ['id_cliente', 'telefono'],
    orderBy: 'id_cliente, telefono',
    search: ['telefono'],
    columns: {
      id_cliente: fk('Cliente', 'cliente', 'nombre', { required: true, pk: true }),
      telefono: text('Teléfono', { required: true, pk: true }),
      tipo: select('Tipo', ['movil', 'fijo', 'otro'], { default: 'movil' }),
    },
  },

  empleado: {
    group: 'Operación',
    label: 'Empleados',
    singular: 'Empleado',
    pk: ['id'],
    displaySql: "nombres || ' ' || apellidos",
    orderBy: 'apellidos, nombres',
    search: ['cedula', 'nombres', 'apellidos'],
    columns: {
      id: id(),
      cedula: text('Cédula', { required: true }),
      nombres: text('Nombres', { required: true }),
      apellidos: text('Apellidos', { required: true }),
      id_sucursal: fk('Sucursal', 'sucursal', 'nombre', { required: true }),
      id_cargo: fk('Cargo', 'cargo', 'nombre', { required: true }),
      fecha_ingreso: date('Fecha de ingreso', { required: true }),
      activo: bool('Activo', { default: true }),
    },
  },

  horario: {
    group: 'Operación',
    label: 'Horarios',
    singular: 'Horario',
    pk: ['id'],
    orderBy: 'id_empleado, dia_semana',
    search: [],
    columns: {
      id: id(),
      id_empleado: fk('Empleado', 'empleado', "nombres || ' ' || apellidos", {
        required: true,
      }),
      dia_semana: select('Día', dias, { required: true }),
      hora_inicio: time('Hora de inicio', { required: true }),
      hora_fin: time('Hora de fin', { required: true }),
    },
  },

  producto: {
    group: 'Operación',
    label: 'Productos',
    singular: 'Producto',
    pk: ['id'],
    orderBy: 'nombre',
    search: ['codigo_barras', 'nombre'],
    columns: {
      id: id(),
      codigo_barras: text('Código de barras', { required: true }),
      nombre: text('Nombre', { required: true }),
      id_categoria: fk('Categoría', 'categoria', 'nombre', { required: true }),
      id_impuesto: fk('Impuesto', 'impuesto', "nombre || ' (' || tasa || '%)'", {
        required: true,
      }),
      precio_unitario: num('Precio unitario', { required: true }),
      activo: bool('Activo', { default: true }),
    },
  },

  inventario: {
    group: 'Operación',
    label: 'Inventario',
    singular: 'Registro de inventario',
    pk: ['id_sucursal', 'id_producto'],
    orderBy: 'id_sucursal, id_producto',
    search: ['ubicacion'],
    columns: {
      id_sucursal: fk('Sucursal', 'sucursal', 'nombre', { required: true, pk: true }),
      id_producto: fk('Producto', 'producto', 'nombre', { required: true, pk: true }),
      stock_actual: num('Stock actual', { readonly: true, form: false, step: '1' }),
      stock_minimo: num('Stock mínimo', { required: true, step: '1' }),
      ubicacion: text('Ubicación'),
      actualizado_en: datetime('Actualizado', { readonly: true, form: false }),
    },
  },

  factura: {
    group: 'Ventas',
    label: 'Facturas',
    singular: 'Factura',
    pk: ['id'],
    displaySql: 'numero',
    orderBy: 'fecha DESC, id DESC',
    search: ['numero'],
    columns: {
      id: id(),
      numero: text('Número', { readonly: true, form: false }),
      fecha: datetime('Fecha'),
      id_sucursal: fk('Sucursal', 'sucursal', 'nombre', { required: true }),
      id_cliente: fk('Cliente', 'cliente', 'nombre', { required: true }),
      id_empleado: fk('Empleado', 'empleado', "nombres || ' ' || apellidos", {
        required: true,
      }),
    },
  },

  factura_detalle: {
    group: 'Ventas',
    label: 'Detalle de facturas',
    singular: 'Línea de factura',
    pk: ['id_factura', 'linea'],
    orderBy: 'id_factura DESC, linea',
    search: [],
    columns: {
      id_factura: fk('Factura', 'factura', 'numero', { required: true, pk: true }),
      linea: num('Línea', { required: true, step: '1', pk: true }),
      id_producto: fk('Producto', 'producto', 'nombre', { required: true }),
      cantidad: num('Cantidad', { required: true, step: '1' }),
      precio_unitario: num('Precio unitario', { required: true }),
      descuento: num('Descuento', { default: 0 }),
      tasa_impuesto: num('Tasa de impuesto (%)', { required: true }),
      subtotal: num('Subtotal', { readonly: true, form: false }),
      monto_con_impuesto: num('Monto con impuesto', { readonly: true, form: false }),
    },
  },

  pago: {
    group: 'Ventas',
    label: 'Pagos',
    singular: 'Pago',
    pk: ['id'],
    orderBy: 'fecha DESC, id DESC',
    search: ['referencia'],
    columns: {
      id: id(),
      id_factura: fk('Factura', 'factura', 'numero', { required: true }),
      id_metodo_pago: fk('Método de pago', 'metodo_pago', 'nombre', { required: true }),
      monto: num('Monto', { required: true }),
      fecha: datetime('Fecha'),
      referencia: text('Referencia'),
    },
  },

  movimiento_inventario: {
    group: 'Ventas',
    label: 'Movimientos de inventario',
    singular: 'Movimiento',
    pk: ['id'],
    orderBy: 'fecha DESC, id DESC',
    search: ['motivo'],
    canEdit: false,
    canDelete: false,
    columns: {
      id: id(),
      fecha: datetime('Fecha'),
      id_sucursal: fk('Sucursal', 'sucursal', 'nombre', { required: true }),
      id_producto: fk('Producto', 'producto', 'nombre', { required: true }),
      tipo: select('Tipo', ['entrada', 'salida', 'venta', 'devolucion'], {
        required: true,
      }),
      cantidad: num('Cantidad', { required: true, step: '1' }),
      id_factura: fk('Factura', 'factura', 'numero'),
      motivo: area('Motivo'),
    },
  },

  categoria: {
    group: 'Catálogos',
    label: 'Categorías',
    singular: 'Categoría',
    pk: ['id'],
    orderBy: 'nombre',
    search: ['nombre'],
    columns: {
      id: id(),
      nombre: text('Nombre', { required: true }),
    },
  },

  impuesto: {
    group: 'Catálogos',
    label: 'Impuestos',
    singular: 'Impuesto',
    pk: ['id'],
    displaySql: "nombre || ' (' || tasa || '%)'",
    orderBy: 'nombre',
    search: ['nombre'],
    columns: {
      id: id(),
      nombre: text('Nombre', { required: true }),
      tasa: num('Tasa (%)', { required: true }),
    },
  },

  cargo: {
    group: 'Catálogos',
    label: 'Cargos',
    singular: 'Cargo',
    pk: ['id'],
    orderBy: 'nombre',
    search: ['nombre'],
    columns: {
      id: id(),
      nombre: text('Nombre', { required: true }),
    },
  },

  metodo_pago: {
    group: 'Catálogos',
    label: 'Métodos de pago',
    singular: 'Método de pago',
    pk: ['id'],
    orderBy: 'nombre',
    search: ['nombre'],
    columns: {
      id: id(),
      nombre: text('Nombre', { required: true }),
      activo: bool('Activo', { default: true }),
    },
  },

  region: {
    group: 'Geografía',
    label: 'Regiones',
    singular: 'Región',
    pk: ['id'],
    orderBy: 'nombre',
    search: ['nombre'],
    columns: {
      id: id(),
      nombre: text('Nombre', { required: true }),
    },
  },

  estado: {
    group: 'Geografía',
    label: 'Estados',
    singular: 'Estado',
    pk: ['id'],
    orderBy: 'nombre',
    search: ['nombre'],
    columns: {
      id: id(),
      id_region: fk('Región', 'region', 'nombre', { required: true }),
      nombre: text('Nombre', { required: true }),
    },
  },

  direccion: {
    group: 'Geografía',
    label: 'Direcciones',
    singular: 'Dirección',
    pk: ['id'],
    displaySql: "municipio || ' · ' || detalle",
    orderBy: 'id DESC',
    search: ['municipio', 'parroquia', 'detalle'],
    columns: {
      id: id(),
      id_estado: fk('Estado', 'estado', 'nombre', { required: true }),
      municipio: text('Municipio', { required: true }),
      parroquia: text('Parroquia'),
      detalle: text('Detalle', { required: true }),
    },
  },

  auditoria: {
    group: 'Auditoría',
    label: 'Auditoría',
    singular: 'Registro de auditoría',
    pk: ['id'],
    orderBy: 'registrado_en DESC',
    search: [],
    canCreate: false,
    canEdit: false,
    canDelete: false,
    custom: true,
    columns: {
      id: id(),
      tabla: text('Tabla', { readonly: true }),
      operacion: text('Operación', { readonly: true }),
      id_registro: text('Registro', { readonly: true }),
      usuario: text('Usuario', { readonly: true }),
      registrado_en: datetime('Fecha', { readonly: true }),
      datos_antes: text('Antes', { readonly: true }),
      datos_despues: text('Después', { readonly: true }),
    },
  },
};

export const groups = ['Operación', 'Ventas', 'Catálogos', 'Geografía', 'Auditoría'];

export function tableFor(name) {
  return tables[name];
}

export function tableList() {
  return Object.entries(tables).map(([name, meta]) => ({ name, ...meta }));
}
