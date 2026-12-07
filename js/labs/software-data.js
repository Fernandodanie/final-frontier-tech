export const STATUSES = ['Recibida', 'En curso', 'Resuelta'];
export const PRIORITIES = ['Baja', 'Media', 'Alta'];

const seeds = [
  ['S-001', 'Actualizar catálogo interno', 'En curso', 'Alta'],
  ['S-002', 'Revisar reporte de turnos', 'Recibida', 'Media'],
  ['S-003', 'Preparar exportación de inventario', 'Resuelta', 'Media'],
  ['S-004', 'Corregir filtro de solicitudes', 'En curso', 'Alta'],
  ['S-005', 'Ordenar plantillas del equipo', 'Resuelta', 'Baja'],
  ['S-006', 'Validar permisos de edición', 'Recibida', 'Alta'],
];

export function initialRecords() {
  return seeds.map(([id, title, status, priority]) => ({ id, title, status, priority }));
}

export function validateRecord({ title, status, priority }) {
  const clean = String(title ?? '').trim();
  if (clean.length < 3 || clean.length > 80) throw new Error('Escribe un título de entre 3 y 80 caracteres.');
  if (!STATUSES.includes(status) || !PRIORITIES.includes(priority)) throw new Error('Selecciona un estado y una prioridad válidos.');
  return { title: clean, status, priority };
}

export function summarizeRecords(records) {
  const statuses = Object.fromEntries(STATUSES.map(status => [status, 0]));
  for (const record of records) statuses[record.status]++;
  return { total: records.length, statuses, resolvedPercent: records.length ? Math.round(100 * statuses.Resuelta / records.length) : 0 };
}

const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
const normalized = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function selectRecords(records, { search = '', status = '', priority = '', sort = 'id', descending = false } = {}) {
  const term = normalized(search.trim());
  const results = records.filter(record =>
    (!term || normalized(record.id + ' ' + record.title).includes(term)) &&
    (!status || status === record.status) &&
    (!priority || priority === record.priority));
  return results.sort((a, b) => {
    const value = sort === 'priority' ? PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority)
      : sort === 'status' ? STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status)
      : collator.compare(a[sort], b[sort]);
    return (descending ? -value : value) || collator.compare(a.id, b.id);
  });
}
