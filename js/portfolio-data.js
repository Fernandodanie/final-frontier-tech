export const PORTFOLIO_CATEGORIES = Object.freeze({
  'sistemas-web': 'Sistemas web',
  'experiencias-digitales': 'Experiencias digitales',
  automatizacion: 'Automatización',
  infraestructura: 'Infraestructura',
});

export const PORTFOLIO_STATES = Object.freeze({
  'herramienta-interna': 'Operativo · Uso interno',
  'prototipo-funcional': 'Prototipo funcional',
  demo: 'Demo interactiva',
  conceptual: 'Demostración conceptual',
  'en-desarrollo': 'En desarrollo',
});

const entries = [
  {
    id: 'banner-studio', style: 'studio', featured: true, category: 'sistemas-web', status: 'herramienta-interna',
    title: 'Banner Studio', description: 'Edita portadas por capas y revisa su composición en cada pantalla.',
    art: ['studio', 'Editor de escenas con línea de tiempo y vista previa de una portada'],
    technologies: ['JavaScript', 'IndexedDB', 'WebP'],
    problem: 'Una portada con imágenes y textos necesita encuadres distintos según el dispositivo. Coordinar cambios de composición y tiempos sin una vista previa dificulta la revisión.',
    solution: 'El estudio reúne la edición de contenidos, la biblioteca local, el encuadre por dispositivo y la previsualización de la escena en un mismo flujo.',
    features: ['Composición por capas', 'Línea de tiempo y transiciones', 'Encuadres de escritorio, tablet y móvil'],
    architecture: 'Módulos JavaScript comparten el modelo de capas entre editor y visor. IndexedDB conserva escenas y medios en el navegador, con variantes WebP para la portada.',
    design: 'El asistente separa la preparación del contenido de la composición y la revisión final. La línea de tiempo permite comprobar la entrada y la salida de cada capa.',
    demonstration: { href: '/#portada', label: 'Ver escenas en la portada', text: 'La portada muestra el resultado publicado de seis escenas comerciales.' },
    service: 'software',
  },
  {
    id: 'universo', style: 'universe', category: 'experiencias-digitales', status: 'prototipo-funcional',
    title: 'Universo FFT', description: 'Explora seis destinos tecnológicos en un mapa interactivo.',
    art: ['universo', 'Mapa espacial de los destinos del Universo FFT'],
    technologies: ['Canvas 2D', 'JavaScript'],
    problem: 'Explicar distintas capacidades técnicas en una misma visita requiere contexto y una forma clara de orientarse.',
    solution: 'El mapa organiza las capacidades en seis destinos y permite entrar a cada uno, volver al conjunto y continuar el recorrido.',
    features: ['Mapa y destinos enlazados', 'Navegación con teclado y toque', 'Calidad visual adaptable'],
    architecture: 'JavaScript proyecta la escena en Canvas 2D y coordina cámara, rutas y controles. La calidad del movimiento se adapta al dispositivo y a las preferencias del visitante.',
    design: 'La vista general establece la posición de los destinos. Cada visita acerca el objeto y presenta el contenido comercial en un panel legible.',
    video: { src: '/assets/media/recorrido-universo.webm', caption: 'Recorrido grabado en una versión anterior del prototipo.' },
    demonstration: { href: '/experience.html?desde=%23portafolio', label: 'Recorrer el universo', text: 'Entra al mapa y visita los destinos con el ratón, el teclado o mediante toque.' },
    service: 'software',
  },
  {
    id: 'solicitudes', style: 'software', category: 'sistemas-web', status: 'demo',
    title: 'Bandeja de solicitudes', description: 'Centraliza solicitudes, responsables y estados en una sola vista.',
    art: ['solicitudes', 'Bandeja del laboratorio con registros ficticios y filtros de seguimiento'],
    technologies: ['JavaScript', 'HTML', 'CSS'],
    problem: 'Cuando las solicitudes llegan por varios canales, cuesta identificar su estado y quién debe atenderlas.',
    solution: 'La demostración reúne registros ficticios en una bandeja con campos, indicadores y acciones de seguimiento.',
    features: ['Alta y edición de registros de ejemplo', 'Búsqueda y filtros por estado', 'Asignación y actualización de solicitudes'],
    architecture: 'El laboratorio mantiene un modelo local de registros y separa los filtros, la edición y los indicadores que consume la interfaz.',
    design: 'La tabla permite alternar entre escanear varios registros y revisar un caso puntual. Los filtros se mantienen visibles junto a los resultados.',
    demonstration: { href: '/labs.html?origen=portafolio&desde=software#software', label: 'Probar la bandeja', text: 'Crea una solicitud ficticia, cambia su estado y verifica cómo se actualiza la vista.' },
    service: 'software',
  },
  {
    id: 'flujo', style: 'workflow', category: 'automatizacion', status: 'demo',
    title: 'Flujo de aprobación', description: 'Simula reglas, revisión humana y recuperación de errores.',
    art: ['flujo', 'Diagrama y registro de eventos del laboratorio de automatización'],
    technologies: ['JavaScript', 'HTML', 'CSS'],
    problem: 'Una solicitud puede atravesar validaciones y decisiones antes de completarse. Un fallo aislado no siempre requiere reiniciar todo el proceso.',
    solution: 'El laboratorio permite ejecutar un flujo simulado, observar sus estados e intervenir en la aprobación o en la recuperación de un paso.',
    features: ['Ejecución completa o por etapas', 'Aprobación humana', 'Reintentos y registro de eventos'],
    architecture: 'Un modelo JavaScript coordina estados, reglas y transiciones del flujo. Los eventos de cada paso se muestran en un registro local.',
    design: 'El diagrama sitúa el paso activo y el registro ordena lo sucedido para identificar decisiones y reintentos.',
    demonstration: { href: '/labs.html?origen=portafolio&desde=automatizacion#automatizacion', label: 'Ejecutar el flujo', text: 'Simula un fallo recuperable y comprueba qué etapa se repite y cuáles conservan su resultado.' },
    service: 'ventas',
  },
  {
    id: 'capacidad', style: 'capacity', category: 'infraestructura', status: 'demo',
    title: 'Simulador de capacidad', description: 'Visualiza cómo responde la infraestructura ante cambios de demanda.',
    art: ['infraestructura', 'Simulador con servidores y controles de demanda'],
    technologies: ['JavaScript', 'SVG'],
    problem: 'Elegir recursos para una aplicación requiere entender qué ocurre cuando la demanda sube o un nodo deja de responder.',
    solution: 'El simulador permite ajustar las condiciones y observar el reparto de solicitudes entre servidores de ejemplo.',
    features: ['Ajuste de demanda y capacidad', 'Distribución de solicitudes', 'Simulación de caída y recuperación'],
    architecture: 'Un modelo de capacidad en JavaScript calcula la carga atendida y pendiente. El panel representa los estados de la simulación y sus conexiones.',
    design: 'Los controles de demanda aparecen junto al diagrama y a las cifras de la sesión para comparar el efecto de cada ajuste.',
    demonstration: { href: '/labs.html?origen=portafolio&desde=infraestructura#infraestructura', label: 'Simular demanda', text: 'Compara carga atendida y pendiente al modificar la capacidad o retirar un nodo.' },
    service: 'hosting',
  },
  {
    id: 'interfaz', style: 'design', category: 'experiencias-digitales', status: 'demo',
    title: 'De boceto a interfaz', description: 'Compara un boceto y su diseño en distintos tamaños de pantalla.',
    art: ['diseno', 'Comparador de boceto e interfaz del laboratorio de diseño'],
    technologies: ['HTML', 'CSS', 'JavaScript'],
    problem: 'Las decisiones de jerarquía y composición son difíciles de evaluar cuando un boceto se revisa en un único tamaño.',
    solution: 'El comparador permite alternar entre el esquema inicial y una versión visual, ajustar el dispositivo y revisar los cambios.',
    features: ['Comparación visual de dos estados', 'Encuadre por dispositivo', 'Ajustes de apariencia y movimiento'],
    architecture: 'HTML y CSS construyen las vistas de comparación. JavaScript coordina la selección y las actualizaciones de presentación.',
    design: 'La misma composición permite comparar el efecto del color y la tipografía manteniendo la estructura de referencia.',
    demonstration: { href: '/labs.html?origen=portafolio&desde=diseno#diseno', label: 'Comparar interfaces', text: 'Alterna entre boceto y diseño y revisa lo que cambia en escritorio y móvil.' },
    service: 'software',
  },
];

export const PORTFOLIO_PROJECTS = entries.map(({ art, ...entry }, index) => ({
  ...entry, order: index + 1, visible: true,
  image: { src: `/assets/images/portfolio/${art[0]}.webp`, alt: art[1], width: 800, height: 450 },
}));

export function findPortfolioProject(id) {
  return PORTFOLIO_PROJECTS.find(project => project.visible && project.id === id);
}

export function portfolioCaseHref(id, category = '') {
  const params = new URLSearchParams({ proyecto: id });
  if (Object.hasOwn(PORTFOLIO_CATEGORIES, category)) params.set('categoria', category);
  return '/caso.html?' + params;
}

export function portfolioReturnHref(category = '') {
  return (Object.hasOwn(PORTFOLIO_CATEGORIES, category) ? '/?categoria=' + category : '/') + '#portafolio';
}

export function portfolioAdjacentProjects(id, category = '') {
  const visible = PORTFOLIO_PROJECTS.filter(project => project.visible);
  const filtered = Object.hasOwn(PORTFOLIO_CATEGORIES, category)
    ? visible.filter(project => project.category === category)
    : [];
  const pool = filtered.length > 1 && filtered.some(project => project.id === id) ? filtered : visible;
  const index = pool.findIndex(project => project.id === id);
  if (index < 0 || pool.length < 2) {
    return { previous: null, next: null, index, total: pool.length };
  }
  return {
    previous: pool[(index - 1 + pool.length) % pool.length],
    next: pool[(index + 1) % pool.length],
    index,
    total: pool.length,
  };
}

export function portfolioCaseContactHref(project) {
  if (!project?.service) return '/#contacto';
  const params = new URLSearchParams({ servicio: project.service, proyecto: project.id });
  return '/?' + params + '#contacto';
}
