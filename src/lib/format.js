export function formatDate(value) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().slice(0, 10);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('es-VE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(value) {
  if (!value) return '—';
  return String(value).slice(0, 5);
}

export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined) return '—';
  const number = Number(value);
  if (Number.isNaN(number)) return String(value);
  return number.toLocaleString('es-VE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function displayValue(value, column, fkMaps = {}) {
  if (value === null || value === undefined || value === '') return '—';
  if (column.type === 'fk') {
    return fkMaps[column.table]?.[String(value)] ?? String(value);
  }
  if (column.type === 'boolean') return value ? 'Sí' : 'No';
  if (column.type === 'date') return formatDate(value);
  if (column.type === 'datetime') return formatDateTime(value);
  if (column.type === 'time') return formatTime(value);
  if (column.type === 'number') {
    return formatNumber(value, column.step === '1' ? 0 : 2);
  }
  return String(value);
}

export function formValue(value, column) {
  if (column.type === 'boolean') {
    if (value === true || value === 'true') return 'true';
    if (value === false || value === 'false') return 'false';
    return column.default === true ? 'true' : 'false';
  }

  if (value === undefined || value === null) {
    if (column.default !== undefined) return String(column.default);
    return '';
  }

  if (column.type === 'datetime') {
    if (value instanceof Date) {
      const pad = (n) => String(n).padStart(2, '0');
      return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
    }
    return String(value).replace(' ', 'T').slice(0, 16);
  }

  if (column.type === 'date') {
    if (value instanceof Date) {
      const pad = (n) => String(n).padStart(2, '0');
      return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
    }
    return String(value).slice(0, 10);
  }

  if (column.type === 'time') {
    return String(value).slice(0, 5);
  }

  return String(value);
}
