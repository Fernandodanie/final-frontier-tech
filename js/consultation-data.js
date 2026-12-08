import { COMMERCIAL_SERVICES, findCommercialService } from './commercial-services.js';

const NEED_COPY = Object.freeze({
  software: {
    label: 'Sistema web a medida',
    hint: 'Plataformas, paneles y procesos internos hechos para tu operación.',
  },
  hosting: {
    label: 'Dominio y alojamiento web',
    hint: 'Publicación, configuración inicial y operación de tu sistema web.',
  },
  colegios: {
    label: 'Sistema de incidencias para colegios',
    hint: 'Registro, asignación y seguimiento institucional de incidencias.',
  },
  barrios: {
    label: 'Sistema de incidencias para barrios',
    hint: 'Reportes comunitarios con estado visible. Próximamente: videovigilancia.',
  },
  ventas: {
    label: 'Automatización de ventas por redes sociales',
    hint: 'Consultas, catálogo y pedidos coordinados con supervisión del equipo.',
  },
  'capacitacion-ia': {
    label: 'Capacitación empresarial con IA',
    hint: 'Formación práctica aplicada a tareas y revisión de calidad en tu equipo.',
  },
});

export const CONSULTATION_NEEDS = Object.freeze([
  ...COMMERCIAL_SERVICES.map(service => Object.freeze({
    id: service.id,
    label: NEED_COPY[service.id]?.label ?? service.name,
    officialName: service.name,
    hint: NEED_COPY[service.id]?.hint ?? service.description,
  })),
  Object.freeze({
    id: 'otro',
    label: 'Otra necesidad tecnológica',
    officialName: 'Otra necesidad tecnológica',
    hint: 'Integraciones, diagnósticos o requerimientos tecnológicos específicos.',
  }),
]);

export const PROJECT_STAGES = Object.freeze([
  Object.freeze({ id: 'idea', label: 'Tengo una idea' }),
  Object.freeze({ id: 'mejorar', label: 'Necesito mejorar un sistema existente' }),
  Object.freeze({ id: 'desde-cero', label: 'Necesito desarrollar un sistema desde cero' }),
  Object.freeze({ id: 'asesoramiento', label: 'Necesito asesoramiento' }),
]);

export const CONSULTATION_TIMELINES = Object.freeze([
  Object.freeze({ id: 'por-definir', label: 'Por definir' }),
  Object.freeze({ id: 'proximas-semanas', label: 'En las próximas semanas' }),
  Object.freeze({ id: 'trimestre', label: 'En los próximos 1 a 3 meses' }),
  Object.freeze({ id: 'exploratorio', label: 'Sin fecha fija · Exploratorio' }),
]);

export const CONSULTATION_BUDGETS = Object.freeze([
  Object.freeze({ id: 'por-definir', label: 'Por definir' }),
  Object.freeze({ id: 'por-fases', label: 'Alcance inicial / por fases' }),
  Object.freeze({ id: 'completo', label: 'Implementación completa' }),
  Object.freeze({ id: 'evaluacion', label: 'Requiere evaluación técnica previa' }),
]);

export const CONTACT_CHANNELS = Object.freeze([
  Object.freeze({ id: 'correo', label: 'Correo electrónico' }),
  Object.freeze({ id: 'whatsapp', label: 'WhatsApp' }),
  Object.freeze({ id: 'reunion', label: 'Reunión o videollamada' }),
  Object.freeze({ id: 'indistinto', label: 'Cualquier canal disponible' }),
]);

export function findConsultationNeed(id) {
  return CONSULTATION_NEEDS.find(item => item.id === id) ?? null;
}

function findLabel(list, id, fallback = '') {
  return list.find(item => item.id === id)?.label ?? fallback;
}

export function buildConsultationSummary({
  nombre = '',
  correo = '',
  servicio = 'software',
  estado = '',
  plazo = 'por-definir',
  presupuesto = 'por-definir',
  canal = 'correo',
  mensaje = '',
  referencia = '',
} = {}) {
  const clean = value => String(value ?? '').trim();
  const serviceObj = findCommercialService(servicio);
  const needObj = findConsultationNeed(servicio);
  const serviceName = serviceObj?.name ?? needObj?.officialName ?? 'Otra necesidad tecnológica';
  const stageLabel = findLabel(PROJECT_STAGES, estado);
  const timelineLabel = findLabel(CONSULTATION_TIMELINES, plazo, 'Por definir');
  const budgetLabel = findLabel(CONSULTATION_BUDGETS, presupuesto, 'Por definir');
  const channelLabel = findLabel(CONTACT_CHANNELS, canal, 'Correo electrónico');

  const lines = [
    `Nombre: ${clean(nombre)}`,
    `Correo: ${clean(correo) || 'No indicado'}`,
    `Servicio: ${serviceName}`,
  ];
  if (stageLabel) lines.push(`Estado del proyecto: ${stageLabel}`);
  if (timelineLabel) lines.push(`Plazo aproximado: ${timelineLabel}`);
  if (budgetLabel) lines.push(`Presupuesto orientativo: ${budgetLabel}`);
  if (channelLabel) lines.push(`Canal de contacto preferido: ${channelLabel}`);
  if (clean(referencia)) lines.push(`Referencia: ${clean(referencia)}`);
  lines.push('', clean(mensaje));
  return lines.join('\n');
}

export function findMissingConsultationField({ nombre = '', correo = '', mensaje = '' } = {}) {
  for (const [name, value] of [['nombre', nombre], ['correo', correo], ['mensaje', mensaje]]) {
    if (!String(value ?? '').trim()) return name;
  }
  return null;
}

export function createDemoReferenceCode(seed = Date.now()) {
  const numeric = Math.abs(Math.trunc(Number(seed) || 0)) % 9000 + 1000;
  return `FFT-DEMO-${numeric}`;
}
