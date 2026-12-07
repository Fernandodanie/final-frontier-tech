import { landingMotionQuality } from './motion-quality.js';

const AUTO_INTERVAL_MS = 4200;
const TRANSITION_MS = 600;
const INTERACTION_RESUME_MS = 1600;
const instances = new WeakMap();

const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

export function carouselPageCount(total, visible) {
  const perView = Math.max(1, visible);
  return Math.max(1, Math.ceil(total / perView));
}

export function carouselNextIndex(index, direction, total, step = 1) {
  if (total <= 0) return 0;
  const delta = direction * Math.max(1, step);
  return ((index + delta) % total + total) % total;
}

export function focusCarouselCard(target) {
  const carousel = target?.closest?.('[data-card-carousel]');
  const api = carousel ? instances.get(carousel) : null;
  if (!api) return false;
  return api.goToElement(target);
}

export function initCardCarousels() {
  document.querySelectorAll('[data-card-carousel]').forEach(setupCarousel);
}

function makeVisualClone(node) {
  const clone = node.cloneNode(true);
  clone.removeAttribute('id');
  clone.removeAttribute('data-spotlight');
  clone.classList.remove('service', 'reveal');
  if (node.classList.contains('service')) clone.classList.add('service-card-clone');
  clone.setAttribute('aria-hidden', 'true');
  clone.inert = true;
  clone.dataset.carouselClone = '';
  for (const el of clone.querySelectorAll('[id], a, button, [tabindex], [data-lab-entry], [data-spatial-entry], [data-spotlight]')) {
    el.removeAttribute('id');
    el.removeAttribute('data-lab-entry');
    el.removeAttribute('data-spatial-entry');
    el.removeAttribute('data-spotlight');
    if (el.matches('a, button, [tabindex]')) el.tabIndex = -1;
  }
  return clone;
}

function setupCarousel(carousel) {
  if (instances.has(carousel)) return;
  const track = carousel.querySelector('[data-card-carousel-track]');
  const controls = carousel.querySelector('.technology-controls');
  if (!track || !controls) return;
  const [previous, next] = controls.querySelectorAll('button');
  const dotsHost = carousel.querySelector('[data-card-carousel-dots]');

  const realItems = [...track.children].filter(el => !el.hasAttribute('data-carousel-clone'));
  const total = realItems.length;
  if (total < 2) return;

  const quality = landingMotionQuality();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const signal = listeners.signal;
  const listen = (target, type, handler, options) => target.addEventListener(type, handler, { ...options, signal });

  let clones = [];
  let dots = [];
  let visible = 1;
  let stepWidth = 0;
  let currentIndex = 0;
  let rafId = 0;
  let timerId = 0;
  let settleTimer = 0;
  let resumeTimer = 0;
  let inView = false;
  const pauseReasons = new Set();

  const isReduced = () => reduced.matches || quality.level === 'reduced';

  const measure = () => {
    const first = realItems[0];
    if (!first) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const cardWidth = first.getBoundingClientRect().width;
    if (!cardWidth) return;
    stepWidth = cardWidth + gap;
    visible = Math.max(1, Math.round((track.clientWidth + gap) / stepWidth));
  };

  const syncClones = () => {
    const needed = isReduced() ? 0 : Math.min(visible, total);
    if (clones.length === needed) return;
    clones.forEach(clone => clone.remove());
    clones = [];
    for (let i = 0; i < needed; i++) {
      const clone = makeVisualClone(realItems[i]);
      track.append(clone);
      clones.push(clone);
    }
  };

  const renderDots = () => {
    if (!dotsHost) return;
    const pages = carouselPageCount(total, visible);
    if (dots.length === pages) {
      updateDots();
      return;
    }
    dotsHost.replaceChildren();
    dots = [];
    for (let page = 0; page < pages; page++) {
      const cardIndex = Math.min(total - 1, page * visible);
      const heading = realItems[cardIndex]?.querySelector('h3')?.textContent?.trim() || `Grupo ${page + 1}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'carousel-dot';
      button.setAttribute('aria-label', `Mostrar ${heading}`);
      listen(button, 'click', () => {
        holdInteraction();
        goToIndex(cardIndex, { animate: !isReduced() });
      });
      dotsHost.append(button);
      dots.push(button);
    }
    dotsHost.hidden = pages < 2;
    updateDots();
  };

  const updateDots = () => {
    if (!dots.length) return;
    const activePage = Math.floor((((currentIndex % total) + total) % total) / Math.max(1, visible));
    for (let i = 0; i < dots.length; i++) {
      if (i === activePage) dots[i].setAttribute('aria-current', 'true');
      else dots[i].removeAttribute('aria-current');
    }
  };

  const cancelAnimation = () => {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
    delete track.dataset.animating;
  };

  const clearAutoTimer = () => {
    if (!timerId) return;
    clearTimeout(timerId);
    timerId = 0;
  };

  const scheduleAuto = () => {
    clearAutoTimer();
    if (signal.aborted || !inView || document.hidden || isReduced() || pauseReasons.size > 0 || total <= visible) return;
    timerId = setTimeout(() => {
      timerId = 0;
      if (signal.aborted || !inView || document.hidden || isReduced() || pauseReasons.size > 0) return;
      move(1, { auto: true });
    }, AUTO_INTERVAL_MS);
  };

  const setPaused = (reason, paused) => {
    if (paused) pauseReasons.add(reason);
    else pauseReasons.delete(reason);
    if (pauseReasons.size > 0) clearAutoTimer();
    else scheduleAuto();
  };

  const holdInteraction = () => {
    setPaused('interaction', true);
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      resumeTimer = 0;
      setPaused('interaction', false);
    }, INTERACTION_RESUME_MS);
  };

  const animateScrollTo = (targetLeft, onDone) => {
    cancelAnimation();
    const startLeft = track.scrollLeft;
    const delta = targetLeft - startLeft;
    if (isReduced() || Math.abs(delta) < 1) {
      track.scrollLeft = targetLeft;
      onDone?.();
      return;
    }
    track.dataset.animating = '';
    const start = performance.now();
    const tick = now => {
      const progress = Math.min(1, (now - start) / TRANSITION_MS);
      track.scrollLeft = startLeft + delta * easeInOut(progress);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        delete track.dataset.animating;
        onDone?.();
      }
    };
    rafId = requestAnimationFrame(tick);
  };

  const syncControls = () => {
    measure();
    if (!stepWidth) return;
    const rawIndex = Math.round(track.scrollLeft / stepWidth);
    currentIndex = ((rawIndex % total) + total) % total;
    if (isReduced() || clones.length === 0) {
      previous.disabled = track.scrollLeft < 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    } else {
      previous.disabled = false;
      next.disabled = false;
    }
    updateDots();
  };

  const normalizeWrap = () => {
    if (!stepWidth || clones.length === 0 || rafId) return;
    const loopWidth = total * stepWidth;
    if (track.scrollLeft >= loopWidth - 2) {
      track.dataset.animating = '';
      track.scrollLeft = Math.max(0, track.scrollLeft - loopWidth);
      delete track.dataset.animating;
      syncControls();
    }
  };

  const goToIndex = (targetIndex, { animate = !isReduced() } = {}) => {
    measure();
    if (!stepWidth) return;
    const clamped = ((targetIndex % total) + total) % total;
    currentIndex = clamped;
    const targetLeft = clamped * stepWidth;
    if (!animate) {
      cancelAnimation();
      track.scrollLeft = targetLeft;
      syncControls();
      scheduleAuto();
      return;
    }
    animateScrollTo(targetLeft, () => {
      syncControls();
      scheduleAuto();
    });
  };

  const move = (direction, { auto = false } = {}) => {
    measure();
    if (!stepWidth) return;
    const step = visible;
    const reducedMode = isReduced() || clones.length === 0;
    const current = Math.round(track.scrollLeft / stepWidth);

    if (reducedMode) {
      const nextIdx = carouselNextIndex(current, direction, total, step);
      const maxIndex = Math.max(0, total - visible);
      const bounded = Math.max(0, Math.min(maxIndex, current + direction * step));
      const targetIdx = auto ? nextIdx : bounded;
      cancelAnimation();
      track.scrollLeft = targetIdx * stepWidth;
      syncControls();
      return;
    }

    const loopWidth = total * stepWidth;
    if (direction > 0) {
      const nextRaw = current + step;
      if (nextRaw >= total) {
        const overflowIndex = nextRaw - total;
        animateScrollTo(loopWidth + overflowIndex * stepWidth, () => {
          track.dataset.animating = '';
          track.scrollLeft = overflowIndex * stepWidth;
          delete track.dataset.animating;
          syncControls();
          scheduleAuto();
        });
      } else {
        animateScrollTo(nextRaw * stepWidth, () => {
          syncControls();
          scheduleAuto();
        });
      }
      return;
    }

    if (current <= 0) {
      cancelAnimation();
      track.dataset.animating = '';
      track.scrollLeft = loopWidth;
      delete track.dataset.animating;
      const targetIndex = Math.max(0, total - step);
      animateScrollTo(targetIndex * stepWidth, () => {
        syncControls();
        scheduleAuto();
      });
      return;
    }

    const prevIndex = Math.max(0, current - step);
    animateScrollTo(prevIndex * stepWidth, () => {
      syncControls();
      scheduleAuto();
    });
  };

  const refresh = () => {
    measure();
    syncClones();
    renderDots();
    syncControls();
    scheduleAuto();
  };

  listen(track, 'scroll', () => {
    if (rafId) return;
    syncControls();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      normalizeWrap();
    }, 140);
  }, { passive: true });

  listen(previous, 'click', () => {
    holdInteraction();
    move(-1);
  });
  listen(next, 'click', () => {
    holdInteraction();
    move(1);
  });

  listen(carousel, 'pointerenter', event => {
    if (event.pointerType !== 'touch') setPaused('hover', true);
  });
  listen(carousel, 'pointerleave', () => setPaused('hover', false));
  listen(carousel, 'focusin', () => setPaused('focus', true));
  listen(carousel, 'focusout', event => {
    if (!carousel.contains(event.relatedTarget)) setPaused('focus', false);
  });
  listen(track, 'pointerdown', () => {
    cancelAnimation();
    holdInteraction();
  }, { passive: true });
  listen(track, 'wheel', () => {
    cancelAnimation();
    holdInteraction();
  }, { passive: true });
  listen(track, 'keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      holdInteraction();
      move(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      holdInteraction();
      move(-1);
    }
  });

  listen(document, 'visibilitychange', () => {
    if (document.hidden) {
      cancelAnimation();
      clearAutoTimer();
    } else {
      scheduleAuto();
    }
  });
  listen(reduced, 'change', refresh);
  listen(quality, 'change', refresh);

  let resizeObserver;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(refresh);
    resizeObserver.observe(track);
  }

  let intersectionObserver;
  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) scheduleAuto();
      else {
        clearAutoTimer();
        cancelAnimation();
      }
    }, { threshold: .22 });
    intersectionObserver.observe(carousel);
  } else {
    inView = true;
  }

  listen(window, 'pagehide', event => {
    if (!event.persisted) {
      clearAutoTimer();
      clearTimeout(settleTimer);
      clearTimeout(resumeTimer);
      cancelAnimation();
      listeners.abort();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    } else {
      clearAutoTimer();
      cancelAnimation();
    }
  });

  refresh();
  controls.hidden = false;

  instances.set(carousel, {
    goToElement(element) {
      const idx = realItems.indexOf(element);
      if (idx === -1) return false;
      holdInteraction();
      const targetGroup = Math.floor(idx / Math.max(1, visible)) * Math.max(1, visible);
      goToIndex(targetGroup, { animate: !isReduced() });
      return true;
    },
  });
}
