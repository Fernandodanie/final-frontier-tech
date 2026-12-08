import { CHAPTER_MAP } from './scroll-chapters.js';
import { CinematicScrollEngine } from './scroll-engine.js';
import { PROCESS_STAGES } from './process-stages.js';
import { initSocialChannels } from './social-channels.js';
import { focusCarouselCard, initCardCarousels } from './technology-carousel.js';
import { rememberLandingEntry, restoreLandingEntry } from './spatial-navigation.js';
import { initExplodedInfrastructure } from './exploded-infrastructure.js';
import { initPortfolio } from './portfolio.js';
import { initTechnologyExperiences } from './technology-experiences.js';
import { initQuickExplorer } from './quick-explorer.js';
import { initSmartConsultation } from './consultation.js';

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

  function navigateHash(hash, { keyboard = false, instant = false, push = true } = {}) {
    if (!hash || hash === '#') return false;
    if (hash === '#portada') {
      const behavior = instant || reduced.matches ? 'instant' : 'smooth';
      window.scrollTo({ top: 0, behavior });
      if (push && location.hash && location.hash !== '#portada') {
        history.pushState(null, '', '#portada');
      }
      focusTarget('#portada', keyboard);
      return true;
    }
    const target = document.querySelector(hash);
    if (!target) return false;
    if (target.matches('details[data-technology-experience]')) target.open = true;
    const insideCarousel = target.closest('[data-card-carousel]');
    if (insideCarousel && target !== insideCarousel && target.closest('[data-card-carousel-track]')) {
      if (push && location.hash !== hash) history.pushState(null, '', hash);
      scrollToElement(insideCarousel, { instant });
      focusCarouselCard(target);
      focusTarget(hash, keyboard);
      return true;
    }
    if (push && location.hash !== hash) history.pushState(null, '', hash);
    if (hash === '#canales-sociales') {
      const contact = document.getElementById('contacto');
      const headerHeight = syncHeaderHeight();
      const scrollNode = contact && contact.getBoundingClientRect().height <= window.innerHeight - headerHeight - 16 ? contact : target;
      scrollToElement(scrollNode, { instant });
    } else {
      scrollToElement(target, { instant });
    }
    focusTarget(hash, keyboard);
    return true;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;
    const isKeyboard = event.detail === 0;
    if (navigateHash(hash, { keyboard: isKeyboard })) {
      event.preventDefault();
    }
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

  if (location.hash && location.hash !== '#portada' && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
    window.addEventListener('pageshow', () => {
      if (location.hash && location.hash !== '#portada') {
        navigateHash(location.hash, { instant: true, push: false });
      }
    }, { once: true });
  }

  return { navigationIds, onNavigation, scrollToElement, navigateHash };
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

const navigation = initNavigation();
const scrollScene = initExplodedInfrastructure(document.querySelector('#infraestructura-modular'));
new CinematicScrollEngine({ ...navigation, scrollScene });
initPortfolio(document.querySelector('[data-cinematic-portfolio]'), navigation.scrollToElement);
initTechnologyExperiences(navigation.scrollToElement);
initSmartConsultation(navigation.scrollToElement);
initQuickExplorer({
  onLanding: true,
  onNavigate: href => (href.startsWith('#') ? navigation.navigateHash(href, { keyboard: true }) : false),
});
initTour();
initSocialChannels();
initCardCarousels();

if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  document.querySelectorAll('[data-local-admin]').forEach(link => { link.hidden = true; });
}
