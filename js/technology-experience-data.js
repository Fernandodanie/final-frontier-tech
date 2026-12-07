import { COMMERCIAL_SERVICES, serviceContactHref } from './commercial-services.js';

const ecosystemNodes = {
  software: {
    label: 'Software a medida', icon: 'software', point: [25, 16], links: ['hosting', 'ventas', 'capacitacion-ia'],
  },
  hosting: {
    label: 'Dominio y hosting', icon: 'hosting', point: [25, 50], links: ['software', 'colegios', 'barrios'],
  },
  colegios: {
    label: 'Gestión escolar', icon: 'colegios', point: [25, 84], links: ['hosting', 'barrios'],
  },
  barrios: {
    label: 'Gestión vecinal', icon: 'barrios', point: [75, 16], links: ['hosting', 'colegios'],
  },
  ventas: {
    label: 'Ventas en redes', icon: 'ventas', point: [75, 50], links: ['software', 'capacitacion-ia'],
  },
  'capacitacion-ia': {
    label: 'Capacitación en IA', icon: 'aprendizaje', point: [75, 84], links: ['software', 'ventas'],
  },
};

export const TECHNOLOGY_ECOSYSTEM = COMMERCIAL_SERVICES.map(service => ({
  ...ecosystemNodes[service.id],
  id: service.id,
  title: service.name,
  category: service.category,
  description: service.description,
  upcoming: service.upcoming ?? '',
  detailHref: '#' + service.section,
  contactHref: serviceContactHref(service.id),
}));

export const PRODUCT_STAGES = [
  {
    id: 'necesidad', label: 'Necesidad', artifact: 'Registro del problema', title: 'Definir qué debe cambiar',
    description: 'Un equipo recibe solicitudes por varios canales y necesita concentrarlas para saber quién atiende cada una.',
  },
  {
    id: 'arquitectura', label: 'Arquitectura', artifact: 'Mapa de componentes', title: 'Ordenar las responsabilidades',
    description: 'Se define qué muestran la interfaz, el servicio y los datos, y cómo pasa una solicitud por esas tres piezas.',
  },
  {
    id: 'codigo', label: 'Código', artifact: 'Pseudocódigo', title: 'Convertir decisiones en lógica',
    description: 'La aplicación revisa los campos, registra el estado inicial y conserva los datos que usará el equipo.',
  },
  {
    id: 'interfaz', label: 'Interfaz', artifact: 'Prototipo de pantalla', title: 'Construir el espacio de trabajo',
    description: 'El equipo ve una bandeja ordenada, un formulario breve y el estado de cada solicitud.',
  },
  {
    id: 'integracion', label: 'Integración', artifact: 'Conexión de componentes', title: 'Enlazar pantalla, lógica y datos',
    description: 'Una acción de la interfaz activa la regla correspondiente y el servicio devuelve el estado actualizado.',
  },
  {
    id: 'validacion', label: 'Validación', artifact: 'Escenarios de revisión', title: 'Comprobar el recorrido',
    description: 'Se ensayan un registro válido, un dato incompleto y la revisión posterior del estado antes de publicar.',
  },
  {
    id: 'producto', label: 'Producto', artifact: 'Vista conceptual del resultado', title: 'Entregar una herramienta operativa',
    description: 'La bandeja reúne el registro, la asignación y el seguimiento en un punto de trabajo compartido.',
  },
];

export const AUTOMATION_STAGES = [
  {
    id: 'entrada', label: 'Entrada', title: 'Recibir el pedido',
    description: 'El flujo recibe un pedido de ejemplo con un artículo y una cantidad.',
    state: 'Pedido recibido', signal: 'Pedido FFT-01',
  },
  {
    id: 'procesamiento', label: 'Procesamiento', title: 'Preparar los datos',
    description: 'El flujo ordena los campos y verifica que la referencia y la cantidad estén completas.',
    state: 'Datos validados', signal: 'Campos completos',
  },
  {
    id: 'reglas', label: 'Reglas', title: 'Aplicar un criterio de negocio',
    description: 'La cantidad del ejemplo permite continuar. Una excepción pasaría a revisión del equipo.',
    state: 'Criterio cumplido', signal: 'Apto para revisión',
  },
  {
    id: 'integracion', label: 'Integración', title: 'Transferir el registro',
    description: 'La demostración representa cómo se entregaría el pedido a una bandeja interna para su seguimiento.',
    state: 'Transferencia simulada', signal: 'Bandeja interna',
  },
  {
    id: 'resultado', label: 'Resultado', title: 'Dejar el pedido listo para revisión',
    description: 'El equipo podría ver el pedido y su estado en un solo lugar antes de continuar con la venta.',
    state: 'Demostración completada', signal: 'Listo para revisión',
  },
];
