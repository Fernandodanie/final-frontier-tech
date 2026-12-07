import { BRAND_KEY, defaults } from './brand.js';
import { landingMotionQuality, qualityProfile } from './motion-quality.js';
import { CENTER, DESTINATIONS, DESTINATION_BY_ID, MAP, cameraFor, destinationRoute, interpolateCamera } from './spatial-destinations.js';
import { landingReturn, spatialTrail } from './spatial-navigation.js';
import { SpatialRenderer } from './spatial-renderer.js';

const MOTION = {
  high: { duration: 850, compact: 510, lift: 2.7 },
  balanced: { duration: 660, compact: 430, lift: 1.8 },
  reduced: { duration: 0, compact: 0, lift: 0 },
};

const plainClick = event => !event.defaultPrevented && event.button === 0 &&
  !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

class SpatialExperience {
  constructor() {
    this.events = new AbortController();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.compact = matchMedia('(max-width: 900px)');
    this.quality = landingMotionQuality();
    this.stage = document.querySelector('.spatial-stage');
    this.canvas = this.stage.querySelector('canvas');
    this.pins = this.stage.querySelector('.spatial-pins');
    this.view = this.stage.querySelector('[data-view]');
    this.status = document.querySelector('[data-spatial-status]');
    this.footer = document.querySelector('.spatial-footer');
    this.linearButton = this.footer.querySelector('[data-linear]');
    this.orbitButton = this.stage.querySelector('[data-orbit]');
    this.profileLabel = this.footer.querySelector('[data-profile]');
    this.mapLink = document.querySelector('.spatial-map-link');
    this.figureLabel = this.stage.querySelector('[data-figure-label]');
    this.navigation = [...document.querySelectorAll('.spatial-destinations [data-select]')];
    this.previous = this.stage.querySelector('[data-step="previous"]');
    this.next = this.stage.querySelector('[data-step="next"]');
    this.articles = new Map(DESTINATIONS.map(item => [item.id, document.getElementById(item.id)]));
    this.route = destinationRoute(location.hash);
    this.returnHref = landingReturn(new URLSearchParams(location.search).get('desde'));
    this.trail = spatialTrail();
    this.routeAnchors = new Map();
    this.frame = 0;
    this.inspection = -1;
    this.orbit = 0;
    history.scrollRestoration = 'manual';
    this.prepareControls();
    this.bind();
    this.enableScene(Boolean(this.trail && !location.hash));
  }

  prepareControls() {
    for (const exit of document.querySelectorAll('[data-exit]')) exit.href = this.returnHref;
    for (const destination of DESTINATIONS) {
      const marker = document.createElement('a');
      marker.className = 'spatial-pin';
      marker.href = '#' + destination.id;
      marker.dataset.select = '';
      marker.setAttribute('aria-label', destination.name);
      marker.style.setProperty('--pin', destination.id === CENTER ? 'var(--brand-highlight)' : destination.color);
      const label = document.createElement('span');
      label.textContent = destination.short;
      marker.append(label);
      this.pins.append(marker);
      this.routeAnchors.set(destination.id, marker);
      if (destination.id === CENTER) continue;

      const article = this.articles.get(destination.id);
      for (const [index, item] of [...article.querySelectorAll('.destination__capabilities li')].entries()) {
        const labelNode = item.querySelector('span');
        const detail = item.querySelector('p');
        const stage = destination.stages?.[index];
        if (stage) {
          labelNode.textContent = stage.label;
          detail.textContent = stage.detail;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.inspect = String(index);
        button.textContent = labelNode.textContent;
        const icon = document.createElement('span');
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = '+';
        button.append(icon);
        detail.id = destination.id + '-detalle-' + index;
        button.setAttribute('aria-controls', detail.id);
        button.setAttribute('aria-expanded', 'false');
        button.hidden = true;
        labelNode.before(button);
      }
    }
    this.footer.hidden = false;
  }

  bind() {
    const options = { signal: this.events.signal };
    document.addEventListener('click', event => this.click(event), options);
    document.addEventListener('keydown', event => this.key(event), options);
    window.addEventListener('popstate', () => this.onHistory(), options);
    window.addEventListener('hashchange', () => this.onHistory(), options);
    window.addEventListener('resize', () => this.refresh(), options);
    window.addEventListener('storage', event => {
      if (event.key === null || event.key === BRAND_KEY) this.refresh();
    }, options);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      else this.refresh();
    }, options);
    window.addEventListener('pagehide', event => {
      this.pause();
      this.renderer?.release();
      if (!event.persisted) this.destroy();
    }, options);
    window.addEventListener('pageshow', event => {
      if (!event.persisted) {
        if (!this.linear && location.hash) scrollTo({ top: 0, behavior: 'instant' });
        return;
      }
      this.onHistory();
      this.refresh();
    }, options);
    this.reduced.addEventListener('change', () => this.refresh(true), options);
    this.compact.addEventListener('change', () => this.refresh(true), options);
    this.quality.addEventListener('change', () => this.refresh(), options);
    this.canvas.addEventListener('contextlost', event => {
      event.preventDefault();
      this.contextLost = true;
      this.setLinear(true, 'La vista gráfica se ha interrumpido. Los destinos están disponibles en lectura lineal.');
      this.linearButton.disabled = true;
    }, options);
    this.canvas.addEventListener('contextrestored', () => {
      this.contextLost = false;
      this.linearButton.disabled = false;
      this.status.textContent = 'La vista gráfica vuelve a estar disponible.';
    }, options);
    if (typeof ResizeObserver === 'function') this.observer = new ResizeObserver(() => this.refresh());
  }

  enableScene(arriving = false) {
    if (this.contextLost) return;
    try {
      this.renderer ??= new SpatialRenderer(this.canvas);
    } catch {
      this.setLinear(true, 'La vista gráfica no está disponible. Explora los destinos en lectura lineal.');
      this.linearButton.disabled = true;
      return;
    }
    this.linear = false;
    document.body.dataset.spatialReady = '';
    this.stage.hidden = false;
    this.linearButton.setAttribute('aria-pressed', 'false');
    this.linearButton.textContent = 'Vista lineal';
    this.profileLabel.textContent = this.profile.label;
    this.observer?.observe(this.stage);
    this.target = cameraFor(this.route, this.compact.matches);
    this.camera = this.target;
    if (arriving && this.duration) {
      this.camera = { ...this.target, distance: this.target.distance * 1.17, pitch: this.target.pitch + .06 };
      document.body.dataset.arriving = '';
      this.fly(this.target, this.duration, 0);
    }
    this.updateContent();
    this.refresh();
  }

  setLinear(linear, announcement = '') {
    if (!linear) {
      this.enableScene();
      if (!this.linear) this.focusHeading();
      return;
    }
    this.pause();
    this.flight = null;
    this.observer?.disconnect();
    this.renderer?.release();
    this.renderer = null;
    this.linear = true;
    delete document.body.dataset.spatialReady;
    delete document.body.dataset.arriving;
    this.stage.hidden = true;
    this.linearButton.setAttribute('aria-pressed', 'true');
    this.linearButton.textContent = 'Vista espacial';
    this.profileLabel.textContent = 'Lectura lineal';
    this.updateContent();
    if (announcement) this.status.textContent = announcement;
  }

  get profile() {
    return this.reduced.matches ? qualityProfile('reduced') : this.quality.profile;
  }

  get duration() {
    const budget = MOTION[this.profile.tier];
    return this.compact.matches ? budget.compact : budget.duration;
  }

  current() {
    return DESTINATION_BY_ID[this.route === MAP ? CENTER : this.route];
  }

  updateContent() {
    const active = this.current();
    for (const [id, article] of this.articles) {
      article.hidden = !this.linear && id !== active.id;
      for (const button of article.querySelectorAll('[data-inspect]')) {
        const expanded = !this.linear && id === active.id && Number(button.dataset.inspect) === this.inspection;
        button.hidden = this.linear;
        button.nextElementSibling?.toggleAttribute('hidden', !this.linear);
        button.setAttribute('aria-expanded', String(expanded));
        button.lastElementChild.textContent = expanded ? '−' : '+';
        document.getElementById(button.getAttribute('aria-controls')).hidden = !this.linear && !expanded;
      }
    }
    for (const link of this.navigation) {
      if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (this.route === MAP) this.mapLink.setAttribute('aria-current', 'location');
    else this.mapLink.removeAttribute('aria-current');
    const index = DESTINATIONS.indexOf(active);
    this.previous.hash = DESTINATIONS[(index + DESTINATIONS.length - 1) % DESTINATIONS.length].id;
    this.next.hash = DESTINATIONS[(index + 1) % DESTINATIONS.length].id;
    this.view.textContent = this.route === MAP ? 'Vista general' : active.sector;
    this.figureLabel.textContent = 'Representación conceptual';
    this.orbitButton.hidden = this.route === MAP;
    this.status.textContent = this.route === MAP ? 'Mapa general. Centro de operaciones.' : active.name;
  }

  focusHeading() {
    this.articles.get(this.current().id).querySelector('h2').focus({ preventScroll: true });
  }

  click(event) {
    const button = event.target.closest('button');
    if (button === this.linearButton) {
      this.setLinear(!this.linear);
      if (this.linear) {
        const article = this.articles.get(this.current().id);
        article.scrollIntoView({ behavior: 'instant' });
        this.focusHeading();
      } else {
        document.getElementById('contenido').scrollIntoView({ behavior: 'instant' });
      }
      return;
    }
    if (button === this.orbitButton) {
      this.orbit = (this.orbit + 1) % 3;
      const base = cameraFor(this.route, this.compact.matches);
      this.target = { ...base, yaw: base.yaw + [0, -.46, .39][this.orbit] };
      this.fly(this.target, Math.min(this.duration, 420), 0);
      return;
    }
    if (button?.hasAttribute('data-inspect')) {
      const index = Number(button.dataset.inspect);
      this.inspection = this.inspection === index ? -1 : index;
      this.updateContent();
      this.schedule();
      return;
    }
    const link = event.target.closest('a');
    if (!link || !plainClick(event)) return;
    if (link.hasAttribute('data-exit') && this.exit()) {
      event.preventDefault();
      return;
    }
    if (!link.hasAttribute('data-select')) return;
    event.preventDefault();
    const route = destinationRoute(link.hash);
    this.select(route);
    if (this.linear) {
      this.articles.get(this.current().id).scrollIntoView({ behavior: 'instant' });
      this.focusHeading();
      return;
    }
    if (link.classList.contains('spatial-pin')) {
      this.navigation.find(item => item.hash === link.hash)?.focus({ preventScroll: true });
    }
    if (this.compact.matches && link.closest('.spatial-destinations')) {
      const header = this.articles.get(this.current().id).querySelector('.destination__intro');
      if (header.getBoundingClientRect().bottom < 0) header.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }

  key(event) {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!this.linear && this.route !== MAP) this.select(MAP);
      else if (!this.exit()) location.assign(this.returnHref);
    }
    if (this.linear || event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.select(destinationRoute((event.key === 'ArrowLeft' ? this.previous : this.next).hash));
    }
  }

  exit() {
    const trail = spatialTrail();
    if (!trail) return false;
    if (!this.exiting) {
      this.exiting = true;
      history.go(-1 - trail.depth);
    }
    return true;
  }

  select(route) {
    if (route === this.route) return;
    const trail = spatialTrail();
    history.pushState(trail && { spatialTrail: { ...trail, depth: trail.depth + 1 } }, '', '#' + route);
    this.navigate(route);
  }

  onHistory() {
    this.exiting = false;
    const route = destinationRoute(location.hash);
    if (route !== this.route) {
      this.navigate(route);
      if (this.linear) this.articles.get(this.current().id).scrollIntoView({ behavior: 'instant' });
    }
  }

  navigate(route) {
    const focusWasInArticle = [...this.articles.values()].some(article => article.contains(document.activeElement));
    this.route = route;
    this.inspection = -1;
    this.orbit = 0;
    this.updateContent();
    if (focusWasInArticle && !this.linear) this.focusHeading();
    if (this.linear) return;
    this.target = cameraFor(route, this.compact.matches);
    const budget = MOTION[this.profile.tier];
    this.fly(this.target, this.duration * this.current().motion, budget.lift);
  }

  fly(target, duration, lift) {
    if (this.flight) this.advance(performance.now());
    this.flight = duration ? { from: this.camera, to: target, start: performance.now(), duration, lift } : null;
    if (!this.flight) this.camera = target;
    this.pins.hidden = true;
    this.schedule();
  }

  advance(now) {
    if (!this.flight) return;
    const { from, to, start, duration, lift } = this.flight;
    const progress = (now - start) / duration;
    this.camera = progress < 1 ? interpolateCamera(from, to, progress, lift) : to;
    if (progress >= 1) {
      this.flight = null;
      delete document.body.dataset.arriving;
    }
  }

  refresh(resetCamera = false) {
    if (!this.renderer || this.linear) return;
    document.body.dataset.qualityProfile = this.profile.id;
    this.profileLabel.textContent = this.profile.label;
    if (resetCamera || this.flight && !this.duration) {
      this.flight = null;
      this.orbit = 0;
      this.camera = this.target = cameraFor(this.route, this.compact.matches);
      delete document.body.dataset.arriving;
    }
    this.resize = true;
    this.schedule();
  }

  schedule() {
    if (!this.frame && this.renderer && !this.linear && !document.hidden) {
      this.frame = requestAnimationFrame(now => this.render(now));
    }
  }

  render(now) {
    this.frame = 0;
    if (document.hidden || !this.renderer || this.linear) return;
    if (this.flight && this.lastFrame != null) this.quality.sample(now - this.lastFrame, now);
    this.advance(now);
    if (this.resize) {
      this.resize = false;
      const color = getComputedStyle(document.documentElement).getPropertyValue('--brand-highlight').trim();
      this.renderer.configure(this.stage.clientWidth, this.stage.clientHeight, this.profile.tier, color || defaults.accent);
    }
    const project = this.renderer.draw(this.camera, this.route, now, !this.flight, this.inspection);
    if (this.route === MAP && !this.flight) this.placePins(project);
    this.lastFrame = this.flight ? now : null;
    if (this.flight) this.schedule();
  }

  placePins(project) {
    this.pins.hidden = false;
    const width = this.stage.clientWidth;
    for (const destination of DESTINATIONS) {
      const [x, z] = destination.position;
      const [mx, my, mz] = destination.marker;
      const pin = this.routeAnchors.get(destination.id);
      const point = project([x + mx, my, z + mz]);
      if (!point) {
        pin.hidden = true;
        continue;
      }
      pin.hidden = false;
      const left = Math.max(2, Math.min(width - pin.offsetWidth - 2, point[0] - pin.offsetWidth / 2));
      const top = Math.max(53, point[1] - pin.offsetHeight + 2);
      pin.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
    }
  }

  pause() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.lastFrame = null;
    if (this.flight) {
      this.camera = this.target;
      this.flight = null;
      delete document.body.dataset.arriving;
    }
  }

  destroy() {
    this.pause();
    this.observer?.disconnect();
    this.renderer = null;
    this.events.abort();
  }
}

new SpatialExperience();
