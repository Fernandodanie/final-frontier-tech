import { landingMotionQuality, qualityProfile } from './motion-quality.js';
import { activeChapter, chapterAppearance, chapterExit, chapterProgress, CHAPTERS, infraPlaneForProgress } from './scroll-chapters.js';

const INFRA_STAGES = Object.freeze({
  app: '01 / 03 · Aplicación',
  network: '02 / 03 · Red y seguridad',
  operations: '03 / 03 · Operación',
});

const setNumber = (element, name, value, precision = 3) => {
  const next = value.toFixed(precision);
  if (element.style.getPropertyValue(name) !== next) element.style.setProperty(name, next);
};

function wrapWords(heading) {
  if (heading.querySelector('.chapter-word')) return;
  // Split existing text nodes in place. Spaces, emphasis and the original
  // accessible name stay in the heading's reading order.
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  let index = 0;
  for (const node of textNodes) {
    if (!/[\p{L}\p{N}]/u.test(node.textContent)) continue;
    const fragment = document.createDocumentFragment();
    for (const text of node.textContent.split(/(\s+)/)) {
      if (!text.trim()) {
        fragment.append(text);
      } else {
        const word = document.createElement('span');
        word.className = 'chapter-word';
        word.style.setProperty('--word-order', String(index++));
        word.textContent = text;
        fragment.append(word);
      }
    }
    node.replaceWith(fragment);
  }
}

export class CinematicScrollEngine {
  constructor({ navigationIds, onNavigation, scrollScene }) {
    this.body = document.body;
    this.hero = document.querySelector('.cover');
    this.header = document.querySelector('.masthead');
    this.progress = document.querySelector('.chapter-progress');
    this.nativeProgress = CSS.supports('animation-timeline', 'scroll(root block)');
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.compact = matchMedia('(max-width: 1024px), (max-height: 690px)');
    this.finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    this.quality = landingMotionQuality();
    this.onNavigation = onNavigation;
    this.navigationIds = navigationIds;
    this.listeners = new AbortController();
    this.records = CHAPTERS.map(config => ({ config, id: config.id, node: document.getElementById(config.id) }))
      .filter(record => record.node);
    this.exhibits = [...document.querySelectorAll('.service')].map(node => ({
      node, exhibit: true, tracks: [node.querySelector('.service-visual')].filter(Boolean),
    }));
    this.heroRecord = { node: this.hero, cover: true };
    this.items = new Map([...this.records, ...this.exhibits, this.heroRecord].map(record => [record.node, record]));
    this.scrollScene = scrollScene;
    if (scrollScene) {
      this.items.set(scrollScene.node, { node: scrollScene.node, scene: scrollScene });
      scrollScene.connect(() => this.refresh());
    }
    this.nearby = new Set();
    this.infrastructure = document.querySelector('.infra-art');
    this.infraRecord = this.items.get(document.getElementById('infraestructura'));
    this.infraStage = this.infrastructure?.querySelector('[data-infra-stage]') ?? null;
    this.infraItems = [...document.querySelectorAll('.infra-list [data-infra-plane]')];
    this.infraButtons = [...(this.infrastructure?.querySelectorAll('[data-infra-select]') ?? [])];
    this.infraPinned = '';
    this.infraHover = '';
    this.infraCurrent = '';
    this.spotlights = [...document.querySelectorAll('[data-spotlight]')];
    this.magnetics = [...document.querySelectorAll('[data-magnetic]')];
    this.pointer = { x: 0, y: 0 };
    this.invalidate = true;
    this.restoring = true;
    this.frame = 0;
    this.lastScrollFrame = null;
    this.headerHeight = 84;

    this.setupChapters();
    this.setupObservers();
    this.setupEvents();
    this.setupInfrastructure();
    this.setupMicrointeractions();
    this.configure();
    this.schedule();
  }

  listen(target, type, handler, options) {
    target.addEventListener(type, handler, { ...options, signal: this.listeners.signal });
  }

  setupChapters() {
    for (const record of this.records) {
      const { node, config } = record;
      record.tracks = [...node.querySelectorAll('[data-scroll-progress]')];
      if (node.hasAttribute('data-scroll-progress')) record.tracks.push(node);
      node.dataset.chapter = config.motion;
      node.dataset.chapterSurface = config.surface;
      node.dataset.chapterLight = config.light;
      const heading = node.querySelector('.land-title');
      if (heading && ['editorial', 'layered', 'mask', 'light'].includes(config.entry)) wrapWords(heading);
    }
  }

  setupObservers() {
    if ('IntersectionObserver' in window) {
      this.intersections = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const record = this.items.get(entry.target);
          if (entry.isIntersecting) {
            this.nearby.add(record);
            record.node.dataset.chapterNear = '';
          } else {
            this.nearby.delete(record);
            delete record.node.dataset.chapterNear;
          }
        }
        this.schedule();
      }, { rootMargin: '18% 0px 12%', threshold: 0 });
      this.items.forEach(({ node }) => this.intersections.observe(node));
    } else {
      this.items.forEach(record => {
        record.node.dataset.chapterNear = '';
        this.nearby.add(record);
      });
    }

    if ('ResizeObserver' in window) {
      this.resize = new ResizeObserver(() => this.refresh());
      if (this.header) this.resize.observe(this.header);
      this.items.forEach(({ node }) => this.resize.observe(node));
      if (this.scrollScene) this.resize.observe(this.scrollScene.stage);
    }
  }

  setupEvents() {
    this.listen(window, 'scroll', () => {
      this.scrolled = true;
      this.schedule();
    }, { passive: true });
    this.listen(window, 'resize', () => this.refresh());
    this.listen(window, 'pageshow', () => {
      this.restoring = true;
      this.refresh();
    });
    this.listen(window, 'hashchange', () => {
      this.restoring = true;
      this.refresh();
    });
    this.listen(window, 'popstate', () => {
      this.restoring = true;
      this.refresh();
    });
    this.listen(window, 'pagehide', event => {
      if (!event.persisted) this.destroy();
      else this.stopFrame();
    });
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) this.stopFrame();
      else this.refresh();
    });
    this.listen(this.reduced, 'change', () => this.configure());
    this.listen(this.compact, 'change', () => this.configure());
    this.listen(this.finePointer, 'change', () => this.configure());
    this.listen(this.quality, 'change', () => this.configure());
    document.fonts?.ready.then(() => {
      if (!this.listeners.signal.aborted) this.refresh();
    });
  }

  setInfraPin(plane) {
    this.infraPinned = this.infraPinned === plane ? '' : plane;
    if (this.infraPinned) this.infrastructure.dataset.infraSelected = this.infraPinned;
    else delete this.infrastructure.dataset.infraSelected;
    for (const choice of this.infraButtons) {
      choice.setAttribute('aria-pressed', String(choice.dataset.infraSelect === this.infraPinned));
    }
    this.paintInfraPlane(this.infraPinned || this.infraHover || this.infraAuto || 'app');
  }

  paintInfraPlane(plane) {
    if (!this.infrastructure || this.infraCurrent === plane) return;
    this.infraCurrent = plane;
    if (plane) this.infrastructure.dataset.infraActive = plane;
    else delete this.infrastructure.dataset.infraActive;
    if (this.infraStage && INFRA_STAGES[plane]) {
      this.infraStage.textContent = INFRA_STAGES[plane];
    }
    for (const item of this.infraItems) {
      item.toggleAttribute('data-infra-current', item.dataset.infraPlane === plane);
    }
  }

  setupInfrastructure() {
    if (!this.infrastructure) return;
    const selector = this.infrastructure.querySelector('.infra-art__selector');
    if (selector) {
      for (const button of this.infraButtons) {
        this.listen(button, 'click', () => this.setInfraPin(button.dataset.infraSelect));
      }
      selector.hidden = false;
    }

    for (const item of this.infraItems) {
      const plane = item.dataset.infraPlane;
      this.listen(item, 'pointerenter', event => {
        if (event.pointerType === 'touch' || this.infraPinned) return;
        this.infraHover = plane;
        this.paintInfraPlane(plane);
      });
      this.listen(item, 'pointerleave', () => {
        if (!this.infraHover) return;
        this.infraHover = '';
        this.paintInfraPlane(this.infraPinned || this.infraAuto || 'app');
      });
      this.listen(item, 'click', () => this.setInfraPin(plane));
    }

    this.listen(this.infrastructure, 'pointermove', event => {
      if (!this.finePointer.matches || event.pointerType === 'touch' || !this.profile?.pointerParallax) return;
      this.pointerTarget = { x: event.clientX, y: event.clientY };
      this.schedule();
    }, { passive: true });
    this.listen(this.infrastructure, 'pointerleave', () => {
      this.pointerTarget = null;
      this.schedule();
    });
    this.paintInfraPlane('app');
  }

  setupMicrointeractions() {
    for (const surface of this.spotlights) {
      this.listen(surface, 'pointermove', event => {
        if (!this.finePointer.matches || event.pointerType === 'touch' || !this.profile?.pointerLighting) return;
        const rect = surface.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = ((event.clientX - rect.left) / rect.width * 100).toFixed(1) + '%';
        const y = ((event.clientY - rect.top) / rect.height * 100).toFixed(1) + '%';
        surface.style.setProperty('--spot-x', x);
        surface.style.setProperty('--spot-y', y);
        surface.dataset.spotActive = '';
      }, { passive: true });
      this.listen(surface, 'pointerleave', () => {
        delete surface.dataset.spotActive;
      });
    }

    for (const control of this.magnetics) {
      const reset = () => {
        control.style.removeProperty('--mag-x');
        control.style.removeProperty('--mag-y');
      };
      this.listen(control, 'pointermove', event => {
        if (!this.finePointer.matches || event.pointerType === 'touch' || !this.profile?.magneticCta) return;
        const rect = control.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
        control.style.setProperty('--mag-x', (nx * 5).toFixed(2) + 'px');
        control.style.setProperty('--mag-y', (ny * 3.5).toFixed(2) + 'px');
      }, { passive: true });
      this.listen(control, 'pointerleave', reset);
      this.listen(control, 'blur', reset);
    }
  }

  clearInteractiveEffects() {
    if (this.infrastructure) {
      this.pointerTarget = null;
      this.pointer = { x: 0, y: 0 };
      this.infrastructure.style.removeProperty('--look-x');
      this.infrastructure.style.removeProperty('--look-y');
    }
    for (const surface of this.spotlights) delete surface.dataset.spotActive;
    for (const control of this.magnetics) {
      control.style.removeProperty('--mag-x');
      control.style.removeProperty('--mag-y');
    }
  }

  configure() {
    this.effectiveQuality = this.reduced.matches ? 'reduced' :
      this.compact.matches ? this.quality.atMost('balanced') : this.quality.level;
    this.profile = qualityProfile(this.effectiveQuality);
    this.body.dataset.scrollQuality = this.effectiveQuality;
    this.body.dataset.qualityProfile = this.profile.id;
    if (!this.profile.pointerParallax) {
      if (this.infrastructure) {
        this.pointerTarget = null;
        this.pointer = { x: 0, y: 0 };
        this.infrastructure.style.removeProperty('--look-x');
        this.infrastructure.style.removeProperty('--look-y');
      }
    }
    if (!this.profile.pointerLighting || !this.profile.magneticCta) {
      this.clearInteractiveEffects();
    }
    for (const record of this.records) {
      const style = chapterAppearance(record.config, {
        quality: this.effectiveQuality, compact: this.compact.matches, reduced: this.reduced.matches,
      });
      const { node } = record;
      node.dataset.chapterEntry = style.entry;
      node.dataset.chapterExit = style.exit;
      node.toggleAttribute('data-chapter-sticky', style.sticky);
      node.style.setProperty('--chapter-duration', style.duration + 'ms');
      node.style.setProperty('--chapter-curve', style.easing);
      node.style.setProperty('--chapter-intensity', style.intensity);
      node.style.setProperty('--chapter-x', style.direction === 'left' ? '-1' : style.direction === 'right' ? '1' : '0');
      node.style.setProperty('--chapter-y', style.direction === 'up' ? '1' : '0');
    }
    this.scrollScene?.configure(this.profile);
    this.refresh();
  }

  refresh() {
    this.invalidate = true;
    this.schedule();
  }

  schedule() {
    if (this.frame || document.hidden || this.listeners.signal.aborted) return;
    this.frame = requestAnimationFrame(now => this.update(now));
  }

  stopFrame() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.scrolled = false;
    this.lastScrollFrame = null;
  }

  measure(scroll) {
    for (const record of this.items.values()) {
      const rect = record.node.getBoundingClientRect();
      record.top = rect.top + scroll;
      record.height = rect.height;
      if (record.scene) record.stageHeight = record.scene.stage.offsetHeight;
    }
    this.height = window.innerHeight;
    this.headerHeight = this.header?.offsetHeight || 84;
    this.scrollLength = Math.max(1, document.documentElement.scrollHeight - this.height);
    this.activationLine = Math.max(this.headerHeight + 30, this.height * .23);
    this.invalidate = false;
  }

  revealSettled(scroll) {
    for (const record of this.records) {
      if (record.top <= scroll + this.height * .88) {
        if (!record.played) {
          record.node.dataset.chapterEntered = '';
          record.played = true;
        }
        if (record.top + record.height < scroll && this.effectiveQuality !== 'reduced') {
          for (const track of record.tracks) setNumber(track, '--chapter-progress', 1);
        }
      }
    }
    this.restoring = false;
  }

  update(now) {
    this.frame = 0;
    const scroll = window.scrollY;
    if (this.invalidate) this.measure(scroll);
    if (this.restoring) this.revealSettled(scroll);

    const remaining = this.profile.pointerParallax && this.updatePointer();
    if (this.scrolled) {
      if (scroll >= this.heroRecord.height && this.lastScrollFrame !== null) {
        this.quality.sample(now - this.lastScrollFrame, now);
      }
      this.lastScrollFrame = now;
      this.scrolled = false;
    } else {
      this.lastScrollFrame = null;
    }

    const chapterId = activeChapter(this.records, scroll, this.activationLine);
    const navId = chapterId && this.navigationIds.has(chapterId) ? chapterId : null;
    const headerChapterId = activeChapter(this.records, scroll, this.headerHeight * .55);
    const headerRecord = headerChapterId ? this.records.find(record => record.id === headerChapterId) : null;
    const surface = headerRecord?.config.surface ?? 'ink';

    this.onNavigation(scroll, navId, chapterId, surface);

    if ((!this.nativeProgress || this.reduced.matches) && this.progress) {
      setNumber(this.progress, '--reading-progress', Math.min(1, Math.max(0, scroll / this.scrollLength)));
    }

    if (this.effectiveQuality !== 'reduced') {
      const steps = this.profile.scrollSteps || 26;
      for (const record of this.nearby) {
        if (record.scene) {
          record.scene.render(record.top, record.height, record.stageHeight, scroll, this.headerHeight + 16, steps);
          continue;
        }
        if (record.cover) {
          setNumber(this.hero, '--cover-progress', Math.max(0, Math.min(1, scroll / Math.max(1, record.height * .84))));
          continue;
        }
        if (!record.tracks.length && record.played) continue;
        const progress = chapterProgress(record, scroll, this.height);
        const sampled = Math.round(progress * steps) / steps;
        const property = record.exhibit ? '--exhibit-progress' : '--chapter-progress';
        for (const track of record.tracks) {
          setNumber(track, property, sampled);
          if (!record.exhibit && record.config.exit === 'light') {
            setNumber(track, '--chapter-leave', Math.round(chapterExit(record, scroll, this.height) * steps) / steps);
          }
        }
        if (record === this.infraRecord) {
          const autoPlane = infraPlaneForProgress(progress);
          this.infraAuto = autoPlane;
          if (!this.infraPinned && !this.infraHover) this.paintInfraPlane(autoPlane);
        }
        if (!record.played && progress > .12 && record.top + record.height > scroll) {
          record.node.dataset.chapterEntered = '';
          record.played = true;
        }
      }
    }
    if (remaining) this.schedule();
  }

  updatePointer() {
    if (!this.infrastructure || !this.nearby.has(this.infraRecord)) return false;
    let x = 0;
    let y = 0;
    if (this.pointerTarget) {
      const rect = this.infrastructure.getBoundingClientRect();
      if (rect.width && rect.height) {
        x = Math.min(1, Math.max(-1, (this.pointerTarget.x - rect.left) / rect.width * 2 - 1));
        y = Math.min(1, Math.max(-1, (this.pointerTarget.y - rect.top) / rect.height * 2 - 1));
      }
    }
    this.pointer.x += (x - this.pointer.x) * .22;
    this.pointer.y += (y - this.pointer.y) * .22;
    setNumber(this.infrastructure, '--look-x', this.pointer.x, 2);
    setNumber(this.infrastructure, '--look-y', this.pointer.y, 2);
    return Math.abs(x - this.pointer.x) + Math.abs(y - this.pointer.y) > .025;
  }

  destroy() {
    this.stopFrame();
    this.clearInteractiveEffects();
    this.listeners.abort();
    this.resize?.disconnect();
    this.intersections?.disconnect();
    this.scrollScene?.destroy();
  }
}
