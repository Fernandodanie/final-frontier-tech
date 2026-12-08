import { experienceMotion } from './experience-motion.js';
import { findPortfolioProject, PORTFOLIO_CATEGORIES, portfolioCaseHref } from './portfolio-data.js';

export function readPortfolioCatalog(root) {
  return [...root.querySelectorAll('[data-project]')]
    .map(card => findPortfolioProject(card.dataset.project))
    .filter(Boolean);
}

export function initPortfolio(root, scrollToElement) {
  if (!root) return;
  const controller = new AbortController();
  const { signal } = controller;
  const grid = root.querySelector('.portfolio-grid');
  const cards = [...grid.querySelectorAll('[data-project]')];
  const catalog = readPortfolioCatalog(root);
  const filters = root.querySelector('[data-portfolio-filters]');
  const count = root.querySelector('[data-portfolio-count]');
  const motion = experienceMotion(grid, {
    signal,
    onEnter: () => enter(cards.filter(card => !card.hidden)),
  });
  const available = new Set(catalog.map(project => project.category));
  const buttons = new Map();

  const filterItems = [['', 'Todos'], ...Object.entries(PORTFOLIO_CATEGORIES).filter(([id]) => available.has(id))];
  for (const [id, label] of filterItems) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-controls', grid.id);
    button.addEventListener('click', () => apply(id, true), { signal });
    buttons.set(id, button);
    filters.append(button);
  }
  root.querySelector('[data-portfolio-filter-bar]').hidden = false;

  function enter(visible) {
    motion.play((timeline, profile) => {
      for (const [index, card] of visible.entries()) {
        timeline.add(card, {
          y: [profile === 'high' ? 12 : 6, 0], opacity: [.75, 1],
          duration: profile === 'high' ? 370 : 220, ease: 'outCubic',
        }, index * (profile === 'high' ? 45 : 16));
      }
    });
  }

  function apply(requested, interactive = false) {
    const category = available.has(requested) ? requested : '';
    if (interactive && buttons.get(category).getAttribute('aria-pressed') === 'true') return;
    motion.cancel();
    const visible = [];
    for (const card of cards) {
      card.hidden = Boolean(category) && card.dataset.projectCategory !== category;
      card.querySelector('.portfolio-card__link').href = portfolioCaseHref(card.dataset.project, category);
      if (!card.hidden) visible.push(card);
    }
    grid.toggleAttribute('data-filtered', Boolean(category));
    for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(id === category));
    count.textContent = visible.length === 1 ? '1 proyecto' : visible.length + ' proyectos';
    if (!interactive) return;
    const url = new URL(location.href);
    if (category) url.searchParams.set('categoria', category);
    else url.searchParams.delete('categoria');
    history.replaceState(history.state, '', url);
    enter(visible);
  }

  const applyLocation = () => apply(new URLSearchParams(location.search).get('categoria'));
  applyLocation();
  window.addEventListener('popstate', applyLocation, { signal });
  if (location.hash === '#portafolio' && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
    window.addEventListener('pageshow', () => {
      if (location.hash === '#portafolio') scrollToElement(document.getElementById('portafolio'), { instant: true });
    }, { once: true, signal });
  }
  window.addEventListener('pagehide', event => { if (!event.persisted) controller.abort(); }, { signal });
}
