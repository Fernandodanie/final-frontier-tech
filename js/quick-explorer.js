import { landingMotionQuality } from './motion-quality.js';
import { buildExplorerCatalog, isSafeExplorerHref, searchExplorerCatalog } from './quick-explorer-data.js';

let animePromise;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createSearchIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const circle = document.createElementNS(ns, 'circle');
  circle.setAttribute('cx', '11');
  circle.setAttribute('cy', '11');
  circle.setAttribute('r', '7');
  const line = document.createElementNS(ns, 'line');
  line.setAttribute('x1', '16.65');
  line.setAttribute('y1', '16.65');
  line.setAttribute('x2', '21');
  line.setAttribute('y2', '21');
  svg.append(circle, line);
  return svg;
}

export function initQuickExplorer({ onLanding = true, onNavigate } = {}) {
  if (typeof document === 'undefined') return null;
  const existing = document.getElementById('quick-explorer');
  if (existing) existing.remove();

  const controller = new AbortController();
  const { signal } = controller;
  const catalog = buildExplorerCatalog({ onLanding });
  const quality = landingMotionQuality();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const dialog = el('dialog', 'quick-explorer');
  dialog.id = 'quick-explorer';
  dialog.setAttribute('aria-labelledby', 'quick-explorer-title');

  const panel = el('div', 'quick-explorer__panel');

  const head = el('div', 'quick-explorer__head');
  const titleWrap = el('div', 'quick-explorer__heading');
  const kicker = el('p', 'quick-explorer__kicker', 'FFT Quick Explorer');
  const title = el('h2', 'quick-explorer__title', 'Explorar soluciones, portafolio y demos');
  title.id = 'quick-explorer-title';
  titleWrap.append(kicker, title);

  const closeBtn = el('button', 'quick-explorer__close');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Cerrar explorador');
  closeBtn.append(el('span', '', 'Esc'), el('span', 'quick-explorer__close-x', '×'));
  closeBtn.lastChild.setAttribute('aria-hidden', 'true');
  head.append(titleWrap, closeBtn);

  const searchBar = el('div', 'quick-explorer__search');
  searchBar.append(createSearchIcon());
  const input = el('input', 'quick-explorer__input');
  input.type = 'search';
  input.id = 'quick-explorer-input';
  input.placeholder = 'Buscar soluciones, proyectos, casos, laboratorios o contacto…';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', 'quick-explorer-results');
  input.setAttribute('aria-label', 'Buscar en Final Frontier Tech');

  const clearBtn = el('button', 'quick-explorer__clear', 'Limpiar');
  clearBtn.type = 'button';
  clearBtn.hidden = true;
  searchBar.append(input, clearBtn);

  const results = el('div', 'quick-explorer__results');
  results.id = 'quick-explorer-results';
  results.setAttribute('role', 'listbox');
  results.setAttribute('aria-label', 'Resultados de búsqueda');

  const status = el('p', 'quick-explorer__status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const foot = el('div', 'quick-explorer__foot');
  const hints = el('div', 'quick-explorer__hints');
  hints.setAttribute('aria-hidden', 'true');
  hints.append(
    el('span', '', '↑↓ Navegar'),
    el('span', '', 'Enter Abrir'),
    el('span', '', 'Esc Cerrar'),
  );
  foot.append(status, hints);

  panel.append(head, searchBar, results, foot);
  dialog.append(panel);
  document.body.append(dialog);

  let opener = null;
  let optionNodes = [];
  let activeIndex = -1;
  let activeAnimation = null;

  function stopMotion() {
    activeAnimation?.revert?.();
    activeAnimation = null;
  }

  async function animateOpen() {
    stopMotion();
    if (reduced.matches || quality.level === 'reduced') return;
    try {
      animePromise ??= import('../vendor/animejs/anime.esm.min.js');
      const { createTimeline } = await animePromise;
      if (!dialog.open || reduced.matches || quality.level === 'reduced') return;
      const timeline = createTimeline({ autoplay: false });
      timeline.add(panel, { y: [10, 0], opacity: [0.75, 1], duration: 190, ease: 'outCubic' }, 0);
      timeline.play();
      activeAnimation = timeline;
    } catch { /* Native dialog presentation remains active. */ }
  }

  function setActive(nextIndex, { scroll = true } = {}) {
    if (!optionNodes.length) {
      activeIndex = -1;
      input.removeAttribute('aria-activedescendant');
      return;
    }
    const clamped = ((nextIndex % optionNodes.length) + optionNodes.length) % optionNodes.length;
    if (activeIndex >= 0 && optionNodes[activeIndex]) {
      optionNodes[activeIndex].setAttribute('aria-selected', 'false');
      optionNodes[activeIndex].removeAttribute('data-active');
    }
    activeIndex = clamped;
    const current = optionNodes[activeIndex];
    current.setAttribute('aria-selected', 'true');
    current.setAttribute('data-active', '');
    input.setAttribute('aria-activedescendant', current.id);
    if (scroll) current.scrollIntoView({ block: 'nearest' });
  }

  function navigateTo(href) {
    if (!isSafeExplorerHref(href)) return;
    close('navigated');
    if (typeof onNavigate === 'function') {
      const handled = onNavigate(href);
      if (handled) return;
    }
    if (href.startsWith('#')) {
      const target = document.querySelector(href);
      if (target) {
        if (target.matches('details[data-technology-experience]')) target.open = true;
        target.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
        if (location.hash !== href) history.pushState(null, '', href);
        return;
      }
    }
    location.assign(href);
  }

  function renderResults(query) {
    const search = searchExplorerCatalog(query, catalog);
    clearBtn.hidden = !query.trim();
    optionNodes = [];
    activeIndex = -1;
    input.removeAttribute('aria-activedescendant');

    if (!search.total) {
      const empty = el('div', 'quick-explorer__empty');
      const heading = el('p', 'quick-explorer__empty-title', `No encontramos resultados para «${query.trim()}»`);
      const detail = el('p', 'quick-explorer__empty-copy', 'Prueba con otro término (por ejemplo: colegios, hosting, portafolio, IA o laboratorio) o inicia una consulta guiada.');
      const actions = el('div', 'quick-explorer__empty-actions');
      const resetBtn = el('button', 'quick-explorer__action-btn', 'Ver todo el catálogo');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', () => {
        input.value = '';
        renderResults('');
        input.focus();
      }, { signal });
      const consultBtn = el('button', 'quick-explorer__action-btn quick-explorer__action-btn--primary', 'Ir a consulta comercial ↗');
      consultBtn.type = 'button';
      consultBtn.addEventListener('click', () => navigateTo(onLanding ? '#contacto' : '/#contacto'), { signal });
      actions.append(resetBtn, consultBtn);
      empty.append(heading, detail, actions);
      results.replaceChildren(empty);
      status.textContent = 'Sin resultados';
      return;
    }

    const fragment = document.createDocumentFragment();
    let optionCounter = 0;
    for (const group of search.groups) {
      const section = el('div', 'quick-explorer__group');
      section.setAttribute('role', 'group');
      const groupTitleId = `qe-group-${group.id}`;
      const groupTitle = el('p', 'quick-explorer__group-title', group.label);
      groupTitle.id = groupTitleId;
      section.setAttribute('aria-labelledby', groupTitleId);
      section.append(groupTitle);

      for (const item of group.items) {
        const idx = optionCounter++;
        const option = el('a', 'quick-explorer__item');
        option.id = `qe-opt-${idx}`;
        option.href = item.href;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.dataset.explorerHref = item.href;

        const main = el('span', 'quick-explorer__item-main');
        const headRow = el('span', 'quick-explorer__item-row');
        headRow.append(el('strong', 'quick-explorer__item-title', item.title));
        if (item.badge) headRow.append(el('span', 'quick-explorer__item-badge', item.badge));
        main.append(headRow, el('span', 'quick-explorer__item-desc', item.description));

        const arrow = el('span', 'quick-explorer__item-arrow', item.href.startsWith('#') ? '↓' : '↗');
        arrow.setAttribute('aria-hidden', 'true');
        option.append(main, arrow);

        option.addEventListener('mouseenter', () => setActive(idx, { scroll: false }), { signal });
        option.addEventListener('click', event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          navigateTo(item.href);
        }, { signal });

        optionNodes.push(option);
        section.append(option);
      }
      fragment.append(section);
    }

    results.replaceChildren(fragment);
    setActive(0, { scroll: false });
    status.textContent = query.trim()
      ? (search.total === 1 ? '1 resultado encontrado' : `${search.total} resultados encontrados`)
      : `${search.total} destinos disponibles`;
  }

  function open(trigger = document.activeElement) {
    if (dialog.open) {
      input.focus();
      input.select();
      return;
    }
    opener = trigger instanceof HTMLElement ? trigger : document.activeElement;
    const mobileMenu = document.getElementById('mobile-menu');
    if (mobileMenu?.open) mobileMenu.close('selected');
    input.value = '';
    renderResults('');
    dialog.returnValue = '';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    for (const button of document.querySelectorAll('[data-quick-explorer-open]')) {
      button.setAttribute('aria-expanded', 'true');
    }
    animateOpen();
    requestAnimationFrame(() => input.focus({ preventScroll: true }));
  }

  function close(reason = 'dismissed') {
    stopMotion();
    if (!dialog.open) return;
    if (typeof dialog.close === 'function') dialog.close(reason);
    else dialog.removeAttribute('open');
  }

  dialog.addEventListener('close', () => {
    stopMotion();
    for (const button of document.querySelectorAll('[data-quick-explorer-open]')) {
      button.setAttribute('aria-expanded', 'false');
    }
    if (dialog.returnValue !== 'navigated' && opener && document.contains(opener)) {
      opener.focus({ preventScroll: true });
    }
  }, { signal });

  dialog.addEventListener('click', event => {
    if (event.target === dialog) close('backdrop');
  }, { signal });

  closeBtn.addEventListener('click', () => close('button'), { signal });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    renderResults('');
    input.focus();
  }, { signal });

  input.addEventListener('input', () => renderResults(input.value), { signal });
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(activeIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(activeIndex - 1);
    } else if (event.key === 'Home') {
      if (optionNodes.length) {
        event.preventDefault();
        setActive(0);
      }
    } else if (event.key === 'End') {
      if (optionNodes.length) {
        event.preventDefault();
        setActive(optionNodes.length - 1);
      }
    } else if (event.key === 'Enter') {
      if (activeIndex >= 0 && optionNodes[activeIndex]) {
        event.preventDefault();
        navigateTo(optionNodes[activeIndex].dataset.explorerHref);
      }
    }
  }, { signal });

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-quick-explorer-open]');
    if (!trigger) return;
    event.preventDefault();
    open(trigger);
  }, { signal });

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) close('shortcut');
      else open(document.activeElement);
    }
  }, { signal });

  window.addEventListener('pagehide', event => {
    if (!event.persisted) controller.abort();
  }, { signal });

  return { open, close, dialog };
}
