import { BRAND_KEY, readBrand } from './brand.js';
import { contactEmail } from './contact-channels.js';
import { CHAPTER_MAP } from './scroll-chapters.js';
import { CinematicScrollEngine } from './scroll-engine.js';
import { PROCESS_STAGES } from './process-stages.js';
import { findCommercialService } from './commercial-services.js';
import { initSocialChannels } from './social-channels.js';
import { focusCarouselCard, initCardCarousels } from './technology-carousel.js';
import { rememberLandingEntry, restoreLandingEntry } from './spatial-navigation.js';
import { initExplodedInfrastructure } from './exploded-infrastructure.js';
import { initPortfolio } from './portfolio.js';
import { initTechnologyExperiences } from './technology-experiences.js';

document.addEventListener('click', event => {
  const link = event.target.closest('[data-spatial-entry], [data-lab-entry]');
  if (!link || event.defaultPrevented || event.button !== 0 ||
      event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const menu = link.closest('dialog');
  if (menu?.open) menu.close('selected');
  const url = rememberLandingEntry(link);
  if (!url) return;
  event.preventDefault();
  location.assign(url);
});
window.addEventListener('pageshow', restoreLandingEntry);

function initNavigation() {
  const header = document.querySelector('.masthead');
  const dialog = document.querySelector('#mobile-menu');
  const toggle = document.querySelector('.menu-toggle');
  const readout = document.querySelector('[data-chapter-readout]');
  const rail = document.querySelector('.chapter-rail');
  const mobile = matchMedia('(max-width: 980px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const links = [...document.querySelectorAll('.landing-nav a, .masthead__access, .mobile-menu nav a')];
  const railLinks = [...document.querySelectorAll('.chapter-rail a')];
  const chapterForLink = link => link.hash === '#portafolio' ? 'confianza' : link.hash.slice(1);
  const navigationIds = new Set(links.map(chapterForLink).filter(id => id && id !== 'portada'));

  let activeNav;
  let activeChapterId;
  let activeSurface;

  function focusTarget(hash, keyboard) {
    if (!hash || hash === '#' || !keyboard) return;
    const target = document.querySelector(hash);
    if (!target) return;
    const focusNode = hash === '#portada' ? target : (target.querySelector('h1, h2, h3') ?? target);
    if (!focusNode.hasAttribute('tabindex')) focusNode.tabIndex = -1;
    const apply = () => focusNode.focus({ preventScroll: true });
    if (reduced.matches) {
      requestAnimationFrame(apply);
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      window.removeEventListener('scrollend', finish);
      apply();
    };
    window.addEventListener('scrollend', finish, { once: true });
    const timer = setTimeout(finish, 900);
  }

  function onNavigation(scroll, currentNav, currentChapter, surface) {
    header.toggleAttribute('data-scrolled', scroll > 24);
    if (surface !== activeSurface) {
      activeSurface = surface;
      header.dataset.mastheadSurface = surface;
      if (rail) rail.dataset.railSurface = surface;
    }

    if (currentNav !== activeNav) {
      activeNav = currentNav;
      for (const link of links) {
        const isCurrent = currentNav ? chapterForLink(link) === currentNav : (link.hash === '#portada' && !currentChapter);
        if (isCurrent) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }

    if (currentChapter !== activeChapterId) {
      activeChapterId = currentChapter;
      if (readout) {
        const chapter = currentChapter ? CHAPTER_MAP[currentChapter] : null;
        readout.textContent = chapter ? `${chapter.code} · ${chapter.label}` : '';
        readout.toggleAttribute('data-visible', Boolean(chapter));
      }
      for (const link of railLinks) {
        if (chapterForLink(link) === (currentChapter ?? 'portada')) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      if (rail) rail.toggleAttribute('data-visible', scroll > 160);
    } else if (rail) {
      rail.toggleAttribute('data-visible', scroll > 160);
    }
  }

  const syncHeaderHeight = () => {
    const root = document.documentElement;
    const height = Math.ceil(header.getBoundingClientRect().height);
    const value = height + 'px';
    if (root.style.getPropertyValue('--masthead-height') !== value) root.style.setProperty('--masthead-height', value);
    return height;
  };

  function scrollToElement(target, { instant = false } = {}) {
    if (!target) return;
    const headerHeight = syncHeaderHeight();
    const top = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - headerHeight - 16));
    window.scrollTo({ top, behavior: instant || reduced.matches ? 'instant' : 'smooth' });
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;
    const isKeyboard = event.detail === 0;
    if (hash === '#portada') {
      event.preventDefault();
      const behavior = reduced.matches ? 'auto' : 'smooth';
      window.scrollTo({ top: 0, behavior });
      if (location.hash && location.hash !== '#portada') {
        history.pushState(null, '', '#portada');
      }
      focusTarget('#portada', isKeyboard);
      return;
    }
    const target = document.querySelector(hash);
    if (!target) return;
    if (target.matches('details[data-technology-experience]')) target.open = true;
    const insideCarousel = target.closest('[data-card-carousel]');
    if (insideCarousel && target !== insideCarousel && target.closest('[data-card-carousel-track]')) {
      event.preventDefault();
      if (location.hash !== hash) history.pushState(null, '', hash);
      scrollToElement(insideCarousel);
      focusCarouselCard(target);
      focusTarget(hash, isKeyboard);
      return;
    }
    event.preventDefault();
    if (location.hash !== hash) history.pushState(null, '', hash);
    if (hash === '#canales-sociales') {
      const contact = document.getElementById('contacto');
      const headerHeight = syncHeaderHeight();
      const scrollNode = contact && contact.getBoundingClientRect().height <= window.innerHeight - headerHeight - 16 ? contact : target;
      scrollToElement(scrollNode);
    } else {
      scrollToElement(target);
    }
    focusTarget(hash, isKeyboard);
  });

  if (typeof dialog.showModal === 'function') {
    function updateViewport() {
      toggle.hidden = !mobile.matches;
      if (!mobile.matches && dialog.open) {
        dialog.close();
        header.querySelector('.identity').focus();
      }
    }

    toggle.addEventListener('click', () => {
      dialog.returnValue = '';
      dialog.showModal();
      toggle.setAttribute('aria-expanded', 'true');
    });
    dialog.querySelector('[data-menu-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      toggle.setAttribute('aria-expanded', 'false');
      if (mobile.matches && dialog.returnValue !== 'selected') toggle.focus({ preventScroll: true });
    });
    dialog.querySelector('nav').addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link?.hash || link.hasAttribute('data-spatial-entry') || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      dialog.close('selected');
      if (link.hash === '#portada') {
        const hero = document.querySelector('#portada');
        if (hero) requestAnimationFrame(() => hero.focus({ preventScroll: true }));
        return;
      }
      const heading = document.querySelector(link.hash + ' h2');
      if (heading) {
        heading.tabIndex = -1;
        requestAnimationFrame(() => heading.focus({ preventScroll: true }));
      }
    });
    mobile.addEventListener('change', updateViewport);
    document.body.classList.add('nav-ready');
    updateViewport();
  }

  syncHeaderHeight();
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncHeaderHeight).observe(header);
  else window.addEventListener('resize', syncHeaderHeight, { passive: true });
  document.fonts?.ready.then(syncHeaderHeight);

  return { navigationIds, onNavigation, scrollToElement };
}

function initTour() {
  const tour = document.querySelector('#tour');
  const board = tour.querySelector('.tour-board');
  const stage = tour.querySelector('.tour-stage');
  const nodes = [...tour.querySelectorAll('.tour-node')];
  const status = document.querySelector('#tour-status');
  const previous = document.querySelector('#tour-back');
  const next = document.querySelector('#tour-next');
  const last = nodes.length - 1;
  let index = -1;

  for (const [position, stage] of PROCESS_STAGES.entries()) {
    const node = nodes[position];
    node.firstElementChild.textContent = `0${position + 1} / ${stage.label}`;
    node.querySelector('strong').textContent = stage.title;
    node.querySelector('.tour-node__detail').textContent = stage.detail;
  }

  function show(step) {
    index = Math.max(-1, Math.min(last, step));
    const target = nodes[index];
    const focusInBoard = board.contains(document.activeElement);
    let transform = 'none';
    for (const [position, node] of nodes.entries()) {
      node.dataset.current = String(position === index);
      node.inert = Boolean(target && node !== target);
    }
    if (target) {
      const scale = Math.min(stage.clientWidth * .88 / target.offsetWidth, stage.clientHeight * .84 / target.offsetHeight, 2.9);
      const x = board.clientWidth / 2 - (target.offsetLeft + target.offsetWidth / 2) * scale;
      const y = board.clientHeight / 2 - (target.offsetTop + target.offsetHeight / 2) * scale;
      transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    }
    board.style.setProperty('--tour-transform', transform);
    status.textContent = target ? 'Etapa ' + (index + 1) + ' de ' + nodes.length + ' · ' + target.querySelector('strong').textContent : 'Vista general · Selecciona una etapa';
    previous.disabled = !target;
    next.textContent = index === last ? 'Volver al mapa' : 'Siguiente →';
    if (focusInBoard) (target ?? nodes[0]).focus({ preventScroll: true });
  }

  function advance() {
    show(index === last ? -1 : index + 1);
  }

  document.querySelector('#open-tour').addEventListener('click', () => {
    board.style.removeProperty('--tour-transform');
    tour.showModal();
    show(-1);
  });
  document.querySelector('#close-tour').addEventListener('click', () => tour.close());
  document.querySelector('#tour-map').addEventListener('click', () => show(-1));
  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', advance);
  nodes.forEach((node, position) => node.addEventListener('click', () => show(position)));
  tour.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      advance();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      show(index - 1);
    }
  });
  window.addEventListener('resize', () => {
    if (tour.open) show(index);
  });
}

function initContact(scrollToElement) {
  const form = document.querySelector('#contact-form');
  const result = document.querySelector('#contact-result');
  const text = document.querySelector('#contact-text');
  const send = document.querySelector('#send-contact');
  const status = document.querySelector('#contact-status');
  const note = document.querySelector('#contact-note');
  const serviceField = form.elements.servicio;
  const query = new URLSearchParams(location.search);
  const requestedLab = query.get('lab');
  const requestedService = findCommercialService(query.get('servicio'));
  if (requestedService && location.hash === '#contacto') {
    serviceField.value = requestedService.id;
  } else if (requestedLab && location.hash === '#contacto') {
    import('./lab-catalog.js').then(({ findLab }) => {
      const lab = findLab(requestedLab);
      if (!lab || location.hash !== '#contacto' || new URLSearchParams(location.search).get('lab') !== requestedLab) return;
      if (!serviceField.hasAttribute('data-changed')) serviceField.value = lab.service;
      const message = form.elements.mensaje;
      if (query.get('resumen') === '1' && !message.value) message.value = lab.summary + '\n\n';
    }).catch(() => { /* The standard form remains available. */ });
  }
  serviceField.addEventListener('change', () => { serviceField.dataset.changed = ''; });

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || link.hash !== '#contacto' || link.target === '_blank' || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const destination = new URL(link.href);
    if (destination.origin !== location.origin || !['/', '/index.html'].includes(destination.pathname)) return;
    const service = findCommercialService(destination.searchParams.get('servicio'));
    if (!service) return;

    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.delete('lab');
    url.searchParams.delete('resumen');
    url.searchParams.set('servicio', service.id);
    url.hash = 'contacto';
    if (url.href !== location.href) history.pushState(null, '', url);
    serviceField.value = service.id;
    status.textContent = 'Servicio seleccionado. Completa tu consulta para preparar el texto.';
    const contact = document.getElementById('contacto');
    scrollToElement(contact);
    if (event.detail === 0) {
      const heading = contact.querySelector('h2');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  });
  window.addEventListener('popstate', () => {
    const service = findCommercialService(new URLSearchParams(location.search).get('servicio'));
    if (service && location.hash === '#contacto') serviceField.value = service.id;
  });

  function syncContact() {
    const email = contactEmail(readBrand().email);
    note.textContent = email ? 'Prepara la consulta y ábrela en tu aplicación de correo.'
      : 'Puedes preparar y copiar tu consulta. El correo oficial está por confirmar.';
    send.hidden = result.hidden || !email;
    if (send.hidden) send.removeAttribute('href');
    else {
      const recipient = encodeURIComponent(email).replace('%40', '@');
      send.href = 'mailto:' + recipient + '?subject=' + encodeURIComponent('Consulta de proyecto') + '&body=' + encodeURIComponent(text.textContent);
    }
  }
  syncContact();
  window.addEventListener('storage', event => { if (event.key === BRAND_KEY || event.key === null) syncContact(); });
  window.addEventListener('pageshow', event => { if (event.persisted) syncContact(); });

  form.addEventListener('input', event => {
    event.target.setCustomValidity?.('');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(form);
    const name = fields.get('nombre').trim();
    const idea = fields.get('mensaje').trim();
    if (!name || !idea) {
      const field = form.elements[name ? 'mensaje' : 'nombre'];
      field.setCustomValidity('Completa este campo para preparar tu consulta.');
      field.reportValidity();
      return;
    }
    const serviceName = findCommercialService(serviceField.value)?.name ?? serviceField.selectedOptions[0].textContent;
    const message = 'Nombre: ' + name + '\nCorreo: ' + fields.get('correo').trim() + '\nServicio: ' + serviceName + '\n\n' + idea;
    text.textContent = message;
    result.hidden = false;
    status.textContent = 'Consulta preparada. Todavía no se ha enviado.';
    syncContact();
  });
  document.querySelector('#copy-contact').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text.textContent);
      status.textContent = 'Consulta copiada.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Selecciona y copia el texto manualmente.';
    }
  });
}

const navigation = initNavigation();
const scrollScene = initExplodedInfrastructure(document.querySelector('#infraestructura-modular'));
new CinematicScrollEngine({ ...navigation, scrollScene });
initPortfolio(document.querySelector('[data-cinematic-portfolio]'));
initTechnologyExperiences(navigation.scrollToElement);
initContact(navigation.scrollToElement);
initTour();
initSocialChannels();
initCardCarousels();

if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  document.querySelectorAll('[data-local-admin]').forEach(link => { link.hidden = true; });
}
