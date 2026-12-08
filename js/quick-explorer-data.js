import { COMMERCIAL_SERVICES, serviceContactHref } from './commercial-services.js';
import { LABS } from './lab-catalog.js';
import { PORTFOLIO_CATEGORIES, PORTFOLIO_PROJECTS, PORTFOLIO_STATES, portfolioCaseHref } from './portfolio-data.js';
import { AUTOMATION_STAGES, PRODUCT_STAGES, TECHNOLOGY_ECOSYSTEM } from './technology-experience-data.js';

export const EXPLORER_CATEGORIES = Object.freeze([
  { id: 'soluciones', label: 'Soluciones comerciales' },
  { id: 'portafolio', label: 'Portafolio y casos de estudio' },
  { id: 'universo-labs', label: 'Universo FFT y laboratorios' },
  { id: 'experiencias', label: 'Experiencias tecnológicas' },
  { id: 'empresa', label: 'Empresa y consulta' },
]);

const FORBIDDEN_ADMIN_PATHS = /\/(?:admin|brand|preview)(?:\.html)?(?:$|[?#])/i;

export function isSafeExplorerHref(href) {
  if (typeof href !== 'string' || !href.trim()) return false;
  const value = href.trim();
  if (/[\u0000-\u001f\u007f-\u009f\s\\<>"`]/u.test(value)) return false;
  if (value.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(value)) return false;
  if (!(value.startsWith('#') || value.startsWith('/'))) return false;
  if (FORBIDDEN_ADMIN_PATHS.test(value)) return false;
  return true;
}

export function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function buildExplorerCatalog({ onLanding = true } = {}) {
  const anchor = hash => (onLanding ? hash : '/' + hash);

  const solutions = COMMERCIAL_SERVICES.map(service => ({
    id: 'solucion-' + service.id,
    category: 'soluciones',
    title: service.name,
    subtitle: service.category,
    description: service.description,
    badge: service.upcoming ? 'Próximamente: videovigilancia' : service.category,
    href: anchor('#' + service.section),
    secondaryHref: serviceContactHref(service.id),
    keywords: [
      service.id,
      ...(Array.isArray(service.title) ? service.title : [service.title]),
      service.action,
      service.upcoming ?? '',
      'solución',
      'servicio',
    ].filter(Boolean),
  }));

  const portfolio = PORTFOLIO_PROJECTS.filter(project => project.visible).map(project => ({
    id: 'caso-' + project.id,
    category: 'portafolio',
    title: project.title,
    subtitle: PORTFOLIO_CATEGORIES[project.category] ?? 'Portafolio',
    description: project.description,
    badge: PORTFOLIO_STATES[project.status] ?? 'Caso de estudio',
    href: portfolioCaseHref(project.id),
    keywords: [
      project.id,
      'portafolio',
      'caso de estudio',
      'proyecto',
      PORTFOLIO_CATEGORIES[project.category] ?? '',
      PORTFOLIO_STATES[project.status] ?? '',
      ...(project.technologies ?? []),
    ].filter(Boolean),
  }));

  const universeAndLabs = [
    {
      id: 'universo-fft',
      category: 'universo-labs',
      title: 'Universo FFT',
      subtitle: 'Mapa interactivo espacial',
      description: 'Recorre seis destinos tecnológicos en una vista espacial conectada con teclado, ratón o toque.',
      badge: 'Prototipo funcional',
      href: '/experience.html',
      keywords: ['universo', 'espacial', 'mapa', 'destinos', 'canvas', 'interactivo'],
    },
    ...LABS.filter(lab => lab.visible).map(lab => ({
      id: 'lab-' + lab.id,
      category: 'universo-labs',
      title: lab.title,
      subtitle: 'Laboratorio · ' + lab.label,
      description: lab.description,
      badge: 'Demo interactiva',
      href: '/labs.html#' + lab.id,
      keywords: ['laboratorio', 'lab', lab.id, lab.label, lab.resource, lab.data].filter(Boolean),
    })),
  ];

  const experiences = [
    {
      id: 'exp-infraestructura-modular',
      category: 'experiencias',
      title: 'Dentro de un sistema web',
      subtitle: 'Infraestructura modular en cinco capas',
      description: 'Explora aplicación, seguridad, red, procesamiento y datos en una vista modular interactiva.',
      badge: 'Experiencia visual',
      href: anchor('#infraestructura-modular'),
      keywords: ['infraestructura', 'capas', 'vps', 'arquitectura', 'modular', 'seguridad', 'datos', 'red'],
    },
    {
      id: 'exp-ecosistema-tecnologico',
      category: 'experiencias',
      title: 'Ecosistema tecnológico FFT',
      subtitle: `${TECHNOLOGY_ECOSYSTEM.length} soluciones conectadas`,
      description: 'Visualiza cómo pueden combinarse desarrollo web, alojamiento, incidencias, ventas e IA.',
      badge: 'Mapa interactivo',
      href: anchor('#ecosistema-tecnologico'),
      keywords: ['ecosistema', 'mapa', 'combinaciones', 'servicios', 'conexiones'],
    },
    {
      id: 'exp-codigo-al-producto',
      category: 'experiencias',
      title: 'Del código al producto',
      subtitle: `${PRODUCT_STAGES.length} etapas de construcción`,
      description: 'Recorre desde la necesidad inicial hasta la validación y la herramienta operativa.',
      badge: 'Recorrido interactivo',
      href: anchor('#del-codigo-al-producto'),
      keywords: ['codigo', 'producto', 'etapas', 'arquitectura', 'interfaz', 'validacion'],
    },
    {
      id: 'exp-flujo-automatizacion',
      category: 'experiencias',
      title: 'Flujo de automatización comercial',
      subtitle: `${AUTOMATION_STAGES.length} etapas simuladas`,
      description: 'Inspecciona entrada, validación, reglas de negocio, integración y resultado de un pedido ficticio.',
      badge: 'Demostración',
      href: anchor('#flujo-automatizacion'),
      keywords: ['automatizacion', 'flujo', 'pedido', 'reglas', 'ventas', 'redes'],
    },
  ];

  const company = [
    {
      id: 'empresa-portafolio',
      category: 'empresa',
      title: 'Portafolio FFT',
      subtitle: 'Cuadrícula Bento y filtros',
      description: 'Explora los seis productos, prototipos y demos filtrados por categoría.',
      badge: 'Sección',
      href: anchor('#portafolio'),
      keywords: ['portafolio', 'bento', 'proyectos', 'filtros', 'casos'],
    },
    {
      id: 'empresa-quienes-somos',
      category: 'empresa',
      title: 'Quiénes somos',
      subtitle: 'Equipo y tecnologías',
      description: 'Conoce la forma de trabajo de Final Frontier Tech, el equipo y el stack del sitio.',
      badge: 'Identidad',
      href: anchor('#quienes-somos'),
      keywords: ['quienes somos', 'equipo', 'empresa', 'fft', 'tecnologias', 'nosotros'],
    },
    {
      id: 'empresa-proceso',
      category: 'empresa',
      title: 'Proceso de trabajo',
      subtitle: 'Comprender · Diseñar · Construir · Validar',
      description: 'Cuatro pilares de trabajo y recorrido visual de etapas.',
      badge: 'Metodología',
      href: anchor('#proceso'),
      keywords: ['proceso', 'metodologia', 'etapas', 'trabajo', 'entregables'],
    },
    {
      id: 'empresa-preguntas',
      category: 'empresa',
      title: 'Preguntas frecuentes',
      subtitle: 'Alcance, alojamiento y soporte',
      description: 'Respuestas claras sobre desarrollo a medida, dominio, hosting y mantenimiento.',
      badge: 'Información',
      href: anchor('#preguntas'),
      keywords: ['faq', 'preguntas', 'precio', 'presupuesto', 'soporte', 'hosting'],
    },
    {
      id: 'empresa-contacto',
      category: 'empresa',
      title: 'Consulta comercial guiada',
      subtitle: 'Prepara tu consulta paso a paso',
      description: 'Selecciona tu necesidad, el estado de tu proyecto y genera un resumen listo para compartir.',
      badge: 'Contacto',
      href: anchor('#contacto'),
      keywords: ['contacto', 'consulta', 'cotizar', 'hablemos', 'asistente', 'presupuesto', 'whatsapp', 'correo'],
    },
  ];

  return [...solutions, ...portfolio, ...universeAndLabs, ...experiences, ...company].filter(item =>
    isSafeExplorerHref(item.href)
  );
}

function matchScore(item, tokens) {
  const title = normalizeSearchText(item.title);
  const subtitle = normalizeSearchText(item.subtitle);
  const keywords = normalizeSearchText((item.keywords ?? []).join(' '));
  const full = normalizeSearchText([item.title, item.subtitle, item.description, item.badge, ...(item.keywords ?? [])].join(' '));
  if (!tokens.every(token => full.includes(token))) return 0;

  let score = 1;
  const phrase = tokens.join(' ');
  if (title.startsWith(phrase)) score += 100;
  else if (title.includes(phrase)) score += 60;
  for (const token of tokens) {
    if (title.includes(token)) score += 20;
    else if (subtitle.includes(token) || keywords.includes(token)) score += 8;
    else score += 2;
  }
  return score;
}

export function searchExplorerCatalog(query, catalog = buildExplorerCatalog()) {
  const normalized = normalizeSearchText(query);
  const tokens = normalized ? normalized.split(/\s+/).filter(Boolean) : [];
  const scored = tokens.length === 0
    ? catalog.map(item => ({ item, score: 1 }))
    : catalog
        .map(item => ({ item, score: matchScore(item, tokens) }))
        .filter(entry => entry.score > 0);

  const groups = [];
  for (const category of EXPLORER_CATEGORIES) {
    const entries = scored.filter(entry => entry.item.category === category.id);
    if (!entries.length) continue;
    if (tokens.length > 0) entries.sort((a, b) => b.score - a.score);
    groups.push({
      ...category,
      topScore: Math.max(...entries.map(entry => entry.score)),
      items: entries.map(entry => entry.item),
    });
  }
  if (tokens.length > 0) groups.sort((a, b) => b.topScore - a.topScore);
  return {
    query: String(query ?? ''),
    total: scored.length,
    groups: groups.map(({ topScore, ...group }) => group),
  };
}
