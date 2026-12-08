import './brand.js';
import { findCommercialService } from './commercial-services.js';
import { experienceMotion } from './experience-motion.js';
import {
  findPortfolioProject,
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_STATES,
  portfolioAdjacentProjects,
  portfolioCaseContactHref,
  portfolioCaseHref,
  portfolioReturnHref,
} from './portfolio-data.js';
import { initQuickExplorer } from './quick-explorer.js';

const params = new URLSearchParams(location.search);
const activeCategory = Object.hasOwn(PORTFOLIO_CATEGORIES, params.get('categoria')) ? params.get('categoria') : '';
const project = findPortfolioProject(params.get('proyecto'));
const root = document.querySelector('[data-case-root]');
const empty = document.querySelector('[data-case-empty]');
const returnHref = portfolioReturnHref(activeCategory);

const STATUS_NOTES = Object.freeze({
  'herramienta-interna': 'Herramienta operativa utilizada dentro de esta plataforma.',
  'prototipo-funcional': 'Prototipo funcional navegable desarrollado por FFT.',
  demo: 'Demostración interactiva con datos ficticios de ejemplo.',
  conceptual: 'Demostración conceptual de arquitectura y experiencia.',
  'en-desarrollo': 'Producto en desarrollo activo.',
});

for (const backLink of document.querySelectorAll('[data-case-back]')) {
  backLink.href = returnHref;
  if (activeCategory && backLink.classList.contains('case-back')) {
    backLink.replaceChildren(
      Object.assign(document.createElement('span'), { textContent: '←', ariaHidden: 'true' }),
      document.createTextNode(' ' + PORTFOLIO_CATEGORIES[activeCategory]),
    );
    backLink.setAttribute('aria-label', 'Volver al portafolio filtrado en ' + PORTFOLIO_CATEGORIES[activeCategory]);
  }
}

initQuickExplorer({ onLanding: false });

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function link(label, href, className = 'case-button', arrowChar = '↗') {
  const anchor = element('a', className, label);
  anchor.href = href;
  const arrow = element('span', '', arrowChar);
  arrow.setAttribute('aria-hidden', 'true');
  anchor.append(arrow);
  return anchor;
}

function localResource(value, acceptsPath) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const url = new URL(value, location.origin);
    if (url.origin === location.origin && /^https?:$/.test(url.protocol) &&
        !url.username && !url.password && acceptsPath(url.pathname)) return url.href;
  } catch { /* Leave unsupported media out of the view. */ }
  return '';
}

function screenshot(source, eager = false) {
  const url = localResource(source?.src, path => /^\/assets\/images\/portfolio\/[\w-]+\.(?:webp|png|jpe?g)$/i.test(path));
  if (!url) return null;
  const image = element('img', 'case-image');
  image.src = url;
  image.alt = source.alt || '';
  image.width = source.width;
  image.height = source.height;
  image.decoding = 'async';
  if (eager) image.fetchPriority = 'high';
  else image.loading = 'lazy';
  return image;
}

function buildTechList(technologies, className = 'case-technologies') {
  const tags = element('ul', className);
  tags.setAttribute('aria-label', 'Tecnologías utilizadas');
  for (const tech of technologies) tags.append(element('li', '', tech));
  return tags;
}

function buildPager(model) {
  const { previous, next, index, total } = portfolioAdjacentProjects(model.id, activeCategory);
  if (!previous && !next) return null;

  const nav = element('nav', 'case-pager');
  nav.setAttribute('aria-label', 'Navegación entre casos de estudio');

  const meta = element('div', 'case-pager__head');
  const scopeLabel = activeCategory ? ` · Filtro: ${PORTFOLIO_CATEGORIES[activeCategory]}` : '';
  meta.append(
    element('p', 'case-kicker', `Proyecto ${index + 1} de ${total}${scopeLabel}`),
    link(activeCategory ? `Volver a ${PORTFOLIO_CATEGORIES[activeCategory]}` : 'Ver todo el portafolio', returnHref, 'case-pager__all', '↑'),
  );

  const grid = element('div', 'case-pager__grid');
  if (previous) {
    const prevCard = element('a', 'case-pager__card case-pager__card--prev');
    prevCard.href = portfolioCaseHref(previous.id, activeCategory);
    prevCard.append(
      element('span', 'case-pager__dir', '← Caso anterior'),
      element('strong', 'case-pager__title', previous.title),
      element('span', 'case-pager__meta', `${PORTFOLIO_CATEGORIES[previous.category]} · ${PORTFOLIO_STATES[previous.status]}`),
    );
    grid.append(prevCard);
  }
  if (next) {
    const nextCard = element('a', 'case-pager__card case-pager__card--next');
    nextCard.href = portfolioCaseHref(next.id, activeCategory);
    nextCard.append(
      element('span', 'case-pager__dir', 'Siguiente caso →'),
      element('strong', 'case-pager__title', next.title),
      element('span', 'case-pager__meta', `${PORTFOLIO_CATEGORIES[next.category]} · ${PORTFOLIO_STATES[next.status]}`),
    );
    grid.append(nextCard);
  }

  nav.append(meta, grid);
  return nav;
}

function renderCase(model) {
  const controller = new AbortController();
  const brand = document.querySelector('[data-brand-name]').textContent;
  document.querySelector('title').dataset.brandTitle = model.title;
  document.title = brand + ' · ' + model.title;

  const relatedService = findCommercialService(model.service);
  const consultHref = portfolioCaseContactHref(model);

  const hero = element('header', 'case-hero');
  hero.id = 'introduccion';
  const intro = element('div', 'case-hero__intro');

  const metaRow = element('div', 'case-meta-row');
  metaRow.append(element('p', 'case-kicker', PORTFOLIO_CATEGORIES[model.category]));
  const stateBadge = element('p', 'case-state', PORTFOLIO_STATES[model.status]);
  stateBadge.dataset.status = model.status;
  metaRow.append(stateBadge);

  intro.append(
    metaRow,
    element('h1', '', model.title),
    element('p', 'case-lead', model.description),
  );

  if (STATUS_NOTES[model.status]) {
    intro.append(element('p', 'case-status-note', STATUS_NOTES[model.status]));
  }
  if (model.technologies?.length) {
    intro.append(buildTechList(model.technologies, 'case-technologies case-technologies--hero'));
  }

  const demoUrl = localResource(model.demonstration?.href, path => ['/', '/experience.html', '/labs.html'].includes(path));
  const heroActions = element('div', 'case-hero__actions');
  if (demoUrl) heroActions.append(link(model.demonstration.label, '#demostracion', 'case-button', '↓'));
  if (model.service) {
    heroActions.append(link('Consultar proyecto similar', consultHref, demoUrl ? 'case-button case-button--ghost' : 'case-button', '↗'));
  }
  if (heroActions.children.length) intro.append(heroActions);

  const preview = screenshot(model.image, true);
  if (preview) {
    const frame = element('figure', 'case-hero__frame');
    frame.append(preview);
    hero.append(intro, frame);
  } else hero.append(intro);

  const details = element('div', 'case-details');
  const sections = [['introduccion', 'Introducción']];
  const sectionNodes = [];

  function section(id, title, content) {
    if (!content.length) return;
    sections.push([id, title]);
    const item = element('section', 'case-section');
    item.id = id;
    item.append(element('h2', '', title), ...content);
    details.append(item);
    sectionNodes.push(item);
  }

  const description = value => value ? [element('p', '', value)] : [];
  section('problema', 'Problema', description(model.problem));
  const solution = description(model.solution);
  if (model.features?.length) {
    const features = element('ul', 'case-features');
    for (const feature of model.features) features.append(element('li', '', feature));
    solution.push(features);
  }
  section('solucion', 'Solución', solution);
  const architecture = description(model.architecture);
  if (model.technologies?.length) {
    architecture.push(buildTechList(model.technologies));
  }
  section('arquitectura', 'Arquitectura', architecture);
  section('diseno', 'Diseño', description(model.design));
  section('galeria', 'Galería', (model.gallery ?? []).map(image => screenshot(image)).filter(Boolean));

  const demonstration = demoUrl ? [...description(model.demonstration.text), link(model.demonstration.label, demoUrl)] : [];
  const videoUrl = localResource(model.video?.src, path => /^\/assets\/media\/[\w-]+\.(?:webm|mp4)$/i.test(path));
  if (videoUrl && model.video) {
    const figure = element('figure', 'case-video');
    const archiveTag = element('p', 'case-video__tag', 'Material de una versión anterior');
    const video = element('video');
    video.src = videoUrl;
    video.controls = true;
    video.preload = 'none';
    if (preview) video.poster = preview.src;
    video.setAttribute('aria-label', 'Video del recorrido de ' + model.title);
    figure.append(archiveTag, video, element('figcaption', '', model.video.caption));
    demonstration.push(figure);
  }
  section('demostracion', 'Demostración', demonstration);
  section('resultados', 'Resultados', description(model.results));

  if (model.service) {
    const ctaBox = element('div', 'case-commercial');
    const ctaCopy = relatedService
      ? `Servicio relacionado: ${relatedService.name}. Preseleccionamos este servicio en la consulta guiada para que puedas adaptarlo a tu proyecto.`
      : 'Prepara una consulta guiada para evaluar una solución adaptada a tu necesidad.';
    ctaBox.append(element('p', '', ctaCopy));
    const ctaActions = element('div', 'case-commercial__actions');
    ctaActions.append(
      link('Consultar con FFT', consultHref, 'case-button', '↗'),
      link(activeCategory ? `Volver a ${PORTFOLIO_CATEGORIES[activeCategory]}` : 'Volver al portafolio', returnHref, 'case-button case-button--ghost', '←'),
    );
    ctaBox.append(ctaActions);
    section('consulta', 'Hablemos de tu proyecto', [ctaBox]);
  }

  const layout = element('div', 'case-layout');
  const navLinks = new Map();
  if (sections.length >= 4) {
    const navigation = element('nav', 'case-navigation');
    navigation.setAttribute('aria-label', 'Contenido del caso');
    const disclosure = element('details');
    const list = element('ul');
    for (const [id, title] of sections) {
      const item = element('li');
      const anchor = element('a', '', title);
      anchor.href = '#' + id;
      navLinks.set(id, anchor);
      item.append(anchor);
      list.append(item);
    }
    disclosure.append(element('summary', '', 'Contenido del caso'), list);
    const desktop = matchMedia('(min-width: 940px)');
    disclosure.open = desktop.matches;
    desktop.addEventListener('change', event => { disclosure.open = event.matches; }, { signal: controller.signal });
    navigation.append(disclosure);
    layout.append(navigation);
  }
  layout.append(details);

  const pager = buildPager(model);
  const children = pager ? [hero, layout, pager] : [hero, layout];
  root.replaceChildren(...children);
  empty.hidden = true;
  root.hidden = false;

  if (navLinks.size && 'IntersectionObserver' in window) {
    const setActiveSection = id => {
      for (const [key, anchor] of navLinks) {
        if (key === id) anchor.setAttribute('aria-current', 'location');
        else anchor.removeAttribute('aria-current');
      }
    };
    setActiveSection('introduccion');
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]?.target?.id) setActiveSection(visible[0].target.id);
    }, { rootMargin: '-12% 0px -65% 0px', threshold: 0 });
    observer.observe(hero);
    for (const sec of sectionNodes) observer.observe(sec);
    controller.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }

  const motion = experienceMotion(hero, {
    signal: controller.signal,
    onEnter: () => {
      motion.play((timeline, profile) => {
        timeline.add(intro, { y: [profile === 'high' ? 15 : 6, 0], opacity: [.72, 1], duration: 370, ease: 'outCubic' }, 0);
        if (preview && profile === 'high') timeline.add(preview, { y: [10, 0], opacity: [.8, 1], duration: 350, ease: 'outCubic' }, 85);
      });
    },
  });
  window.addEventListener('pagehide', event => { if (!event.persisted) controller.abort(); }, { signal: controller.signal });
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

if (project) renderCase(project);
else if (params.has('proyecto')) {
  document.querySelector('#case-empty-title').textContent = 'No encontramos este proyecto';
  document.querySelector('[data-case-message]').textContent = 'Comprueba el enlace o vuelve al portafolio para elegir uno de los proyectos disponibles.';
}
