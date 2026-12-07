function define(config) {
  return Object.freeze({ visible: true, cta: 'Consultar este servicio', ...config });
}

export const LABS = Object.freeze([
  define({
    id: 'software', order: 1, title: 'Software Engineering Lab', label: 'Software',
    headline: ['Gestiona', 'el trabajo.'],
    description: 'Organiza solicitudes internas en un sistema de prueba. Los indicadores reflejan los registros que creas, editas o eliminas.',
    service: 'software', section: 'servicio-software', destination: 'software',
    resource: 'Tabla y distribución de estados', quality: 'interface', data: 'solicitudes',
    help: 'Busca por código o título, cambia el estado de una solicitud y observa cómo se actualiza el total.',
    alternative: 'Tabla de registros y recuentos de estados en texto.',
    summary: 'Exploré la gestión de solicitudes y los indicadores del laboratorio de software.',
    load: () => import('./labs/software.js'),
  }),
  define({
    id: 'infraestructura', order: 2, title: 'Infrastructure Lab', label: 'Infraestructura',
    headline: ['Reparte', 'la demanda.'],
    description: 'Modela cómo se distribuyen solicitudes entre servidores. Cambia la capacidad y observa lo que sucede cuando un nodo queda fuera de servicio.',
    service: 'hosting', section: 'infraestructura', destination: 'vps',
    resource: 'Topología vectorial', quality: 'diagram', data: 'carga hipotética',
    help: 'Cambia el reparto o simula una caída. La cola muestra las solicitudes que exceden la capacidad en ese intervalo.',
    alternative: 'Tabla de nodos, cargas asignadas y solicitudes en cola.',
    summary: 'Exploré la distribución de demanda y la recuperación de nodos del simulador conceptual.',
    load: () => import('./labs/infrastructure.js'),
  }),
  define({
    id: 'automatizacion', order: 3, title: 'Automation & Integration Lab', label: 'Automatización',
    headline: ['Conecta', 'el proceso.'],
    description: 'Sigue una solicitud desde la entrada hasta su cierre. Cambia de escenario para ver dónde interviene una persona y cómo se recupera un proceso tras un error.',
    service: 'ventas', section: 'servicio-integracion', destination: 'automatizacion',
    resource: 'Secuencia HTML de estados', quality: 'sequence', data: 'solicitud ficticia FFT-017',
    help: 'Ejecuta todo el recorrido o avanza paso a paso. El registro indica los resultados de cada etapa.',
    alternative: 'Lista ordenada de etapas con estado, detalle y registro de eventos.',
    summary: 'Exploré un flujo local de validación, almacenamiento simulado y notificación.',
    load: () => import('./labs/automation.js'),
  }),
  define({
    id: 'diseno', order: 4, title: 'Digital Experience Lab', label: 'Diseño digital',
    headline: ['Diseña', 'interfaces.'],
    description: 'Explora una interfaz editorial desde su estructura hasta la presentación final. La composición, el color y la tipografía cambian dentro de la muestra.',
    service: 'software', section: 'servicio-diseno', destination: 'diseno',
    resource: 'Prototipo editorial HTML y CSS', quality: 'preview', data: 'catálogo ficticio de materiales',
    help: 'Arrastra la comparación, cambia el dispositivo y prueba el selector de materiales de la muestra.',
    alternative: 'Controles nativos y prototipo con contenido y componentes etiquetados.',
    summary: 'Exploré la comparación entre estructura y diseño, las vistas responsivas y el movimiento.',
    load: () => import('./labs/design.js'),
  }),
]);

export function findLab(id) {
  return LABS.find(lab => lab.id === id && lab.visible);
}

export function contactHref(lab, includeSummary = false) {
  const query = new URLSearchParams({ lab: lab.id });
  if (includeSummary) query.set('resumen', '1');
  return '/?' + query + '#contacto';
}

export function sourceHref(query) {
  const origin = query.get('origen');
  const lab = findLab(query.get('desde'));
  if (origin === 'universo' && lab) return '/experience.html#' + lab.destination;
  if (origin === 'portafolio' && lab) return '/#portafolio';
  return origin === 'soluciones' && lab ? '/#' + lab.section : '/#soluciones';
}
