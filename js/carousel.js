import { bannerAction } from "./banner-actions.js";
import { MOBILE_PHOTO_QUERY, paintPhotoFrame, readPhotoFraming, resolveCompatiblePhotoMotion } from "./photo-framing.js";
import { renderGraphicLayers, TABLET_MEDIA_QUERY } from "./banner-layers.js";
import { normalizeScene, resolveQuality } from "./scene-config.js";
import { animateSceneChange } from "./scene-motion.js";
import { ScenePresentation } from "./scene-presentation.js";

const INACTIVITY_DELAY = 400;

export class Carousel {
  constructor(
    root,
    banners,
    {
      autoplay = true,
      intervalMs = 10000,
      fadeDurationMs = 1080,
      backdrops,
      preview = false,
      interactiveLayers = false,
      cleanView = false,
      showGrid = false,
      showGuides = false,
      snapEnabled = true,
      selectedLayerId = null,
      onSelectLayer = null,
      onUpdateLayer = null,
      onTime = null,
      motionQuality = null,
    } = {}
  ) {
    this.root = root;
    this.preview = preview;
    this.interactiveLayers = Boolean(interactiveLayers);
    this.cleanView = Boolean(cleanView);
    this.showGrid = Boolean(showGrid);
    this.showGuides = Boolean(showGuides);
    this.snapEnabled = snapEnabled !== false;
    this.selectedLayerId = selectedLayerId;
    this.onSelectLayer = onSelectLayer;
    this.onUpdateLayer = onUpdateLayer;
    this.onTime = onTime;
    this.motionQuality = motionQuality;
    this.banners = banners.filter((banner) => banner.active).sort((a, b) => a.order - b.order);
    this.defaultDuration = Number.isFinite(intervalMs) && intervalMs > 0 ? intervalMs : 10000;
    this.entries = [];
    this.index = 0;
    this.elapsed = 0;
    this.startedAt = null;
    this.frame = null;
    this.transitioning = false;
    this.pendingIndex = null;
    this.transitionAnimations = [];
    this.fallbackTransition = { ...normalizeScene().transition, duration: fadeDurationMs };
    this.transport = { mode: "compose", time: 0 };
    this.lastFrame = 0;
    this.lastProgress = -Infinity;
    this.constrained = Boolean(navigator.connection?.saveData || (navigator.hardwareConcurrency || 8) <= 4);
    this.pauseReasons = new Set();
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.mobile = matchMedia(MOBILE_PHOTO_QUERY);
    this.tablet = matchMedia(TABLET_MEDIA_QUERY);
    this.autoplayConfigured = Boolean(autoplay);
    this.idleDeadline = 0;
    this.idleTimer = null;
    this.pointers = new Set();
    this.listeners = new AbortController();

    this.stage = root.querySelector(".hero__stage");
    this.slides = root.querySelector(".hero__slides");
    this.backdrops = backdrops ?? root.querySelector(".hero__backdrops");
    this.arrows = root.querySelector(".hero__arrows");
    this.controls = root.querySelector(".hero__controls");
    this.indicators = root.querySelector(".hero__indicators");
    this.counter = root.querySelector(".hero__counter");
    this.status = root.querySelector("[data-carousel-status]");
    this.mediaStatus = root.querySelector("[data-media-status]");
    this.pauseButton = root.querySelector("[data-scene-pause]");

    if (document.hidden) this.pauseReasons.add("hidden");
    this.render();
    const onViewportChange = () => {
      for (const entry of this.entries) {
        entry.media?.refreshFraming();
        if (!entry.slide.hidden && !entry.slide.inert) {
          this.renderEntryLayers(entry);
          entry.presentation?.setQuality({ compact: this.tablet.matches });
          entry.presentation?.refresh();
          entry.presentation?.setPlaying(this.startedAt !== null);
        }
      }
    };
    this.listen(this.mobile, "change", onViewportChange);
    this.listen(this.tablet, "change", onViewportChange);
    if (this.entries.length > 1) this.bindControls();
    if (this.entries.length) this.bindLifecycle();
    this.syncClock();
    this.listen(window, "pagehide", (event) => {
      if (!event.persisted) this.destroy();
    });
  }

  getDeviceKind() {
    if (this.mobile.matches) return "mobile";
    if (this.tablet.matches) return "tablet";
    return "desktop";
  }

  renderEntryLayers(entry) {
    if (!entry?.slide) return;
    renderGraphicLayers(entry.slide, entry.banner, {
      device: this.getDeviceKind(),
      interactive: Boolean(this.preview && this.interactiveLayers),
      cleanView: Boolean(this.cleanView),
      showGrid: Boolean(this.showGrid),
      showGuides: Boolean(this.showGuides),
      snapEnabled: Boolean(this.snapEnabled),
      selectedLayerId: this.selectedLayerId,
      onSelectLayer: (layerId) => {
        this.selectedLayerId = layerId;
        this.onSelectLayer?.(layerId);
      },
      onUpdateLayer: (layerId, patch, committed) => {
        this.onUpdateLayer?.(layerId, patch, committed, this.getDeviceKind());
      },
    });
  }

  get interval() {
    return this.entries[this.index]?.duration ?? this.defaultDuration;
  }

  listen(target, type, handler, options) {
    target.addEventListener(type, handler, { ...options, signal: this.listeners.signal });
  }

  render() {
    const total = this.banners.length;
    if (total < 2) {
      this.root.removeAttribute("aria-roledescription");
      this.root.removeAttribute("tabindex");
      if (this.root.hasAttribute("aria-keyshortcuts")) {
        this.root.removeAttribute("aria-keyshortcuts");
        this.root.removeAttribute("aria-description");
      }
    }
    if (total === 0) {
      this.slides.querySelector(".slide__description").textContent = "Final Frontier Tech · No hay banners disponibles por el momento.";
      return;
    }

    const slideTemplate = document.querySelector("#slide-template");
    const backdropTemplate = document.querySelector("#backdrop-template");
    const overlayStyles = [];

    this.slides.replaceChildren();
    this.backdrops?.replaceChildren();
    this.entries = this.banners.map((banner, index) => {
      const slide = slideTemplate.content.firstElementChild.cloneNode(true);
      const backdrop = backdropTemplate.content.firstElementChild.cloneNode(true);
      const title = slide.querySelector(".slide__title");
      const titleText = Array.isArray(banner.title) ? banner.title.join(" ") : banner.title;
      const accentText = Array.isArray(banner.title) ? banner.title[1] : banner.titleAccent;
      const longLine = Array.isArray(banner.title) && banner.title.some((line) => line.length >= 17);
      const duration = Number.isFinite(banner.durationMs) && banner.durationMs > 0
        ? banner.durationMs
        : this.defaultDuration;
      slide.id = `${this.root.id}-banner-${index + 1}`;
      slide.dataset.alignment = banner.alignment;
      slide.dataset.animation = banner.animation;
      slide.toggleAttribute("data-long-title", longLine || titleText.length >= 38);
      if (total > 1) {
        slide.setAttribute("role", "group");
        slide.setAttribute("aria-roledescription", "diapositiva");
        slide.setAttribute("aria-label", `${index + 1} de ${total}: ${titleText}`);
      }
      slide.querySelector(".slide__subtitle").textContent = banner.category ?? banner.subtitle ?? "";
      slide.querySelector(".slide__description").textContent = banner.description;
      title.replaceChildren();
      const line1Text = accentText && titleText.endsWith(" " + accentText)
        ? titleText.slice(0, -accentText.length)
        : titleText;
      const line1Span = document.createElement("span");
      line1Span.className = "slide__title-line1";
      line1Span.textContent = line1Text;
      title.append(line1Span);
      if (accentText && titleText.endsWith(" " + accentText)) {
        const accent = document.createElement("span");
        accent.className = "slide__accent";
        accent.textContent = accentText;
        title.append(accent);
      }

      const feedback = this.renderActions(slide, banner);

      backdrop.dataset.theme = banner.placeholderTheme ?? "identity";
      backdrop.dataset.alignment = banner.alignment;
      const framing = {
        desktop: readPhotoFraming(banner, "desktop"),
        tablet: readPhotoFraming(banner, "tablet"),
        mobile: readPhotoFraming(banner, "mobile"),
      };
      backdrop.dataset.desktopFit = framing.desktop.fit;
      backdrop.dataset.tabletFit = framing.tablet.fit;
      backdrop.dataset.mobileFit = framing.mobile.fit;
      backdrop.dataset.position = index;
      backdrop.dataset.photoMotion = banner.photoMotion ?? "zoom-in";
      backdrop.toggleAttribute("data-photo-inset", Number.isFinite(banner.photoInset) && banner.photoInset > 0);
      const selector = `#${CSS.escape(this.backdrops.id || this.root.id)} .backdrop[data-position="${index}"]`;
      overlayStyles.push(`${selector} { ${this.backdropProperties(banner, duration)} }`);

      this.slides.append(slide);
      this.backdrops.append(backdrop);
      const indicator = total > 1 ? this.createIndicator(titleText, index, slide.id, duration) : null;
      const cinematic = banner.cinematic ? normalizeScene(banner.cinematic) : null;
      return { banner, slide, backdrop, feedback, indicator, duration, titleText, framing, media: null, cinematic };
    });

    if (overlayStyles.length) {
      this.overlaySheet = document.createElement("style");
      this.overlaySheet.textContent = overlayStyles.join("\n");
      document.head.append(this.overlaySheet);
    }

    this.activate(this.entries[0], true);
    if (total === 1) {
      if (this.preview) {
        this.arrows.hidden = true;
        this.controls.hidden = false;
        this.counter.textContent = "01";
      } else if (this.entries[0].cinematic && this.pauseButton) {
        this.root.dataset.singleScene = "";
        this.controls.hidden = false;
        this.arrows.hidden = false;
        this.counter.textContent = "01";
      }
      return;
    }

    this.updateIndicators();
    this.arrows.hidden = false;
    this.controls.hidden = false;
  }

  backdropProperties(banner, duration) {
    const rules = [`--slide-duration: ${duration}ms;`];
    if (Number.isFinite(banner.overlayOpacity)) {
      const opacity = Math.min(1, Math.max(0, banner.overlayOpacity));
      rules.push(`--overlay-opacity: ${opacity};`);
    }
    if (Number.isFinite(banner.overlaySpread)) {
      const spread = Math.min(1, Math.max(0, banner.overlaySpread)) * 100;
      rules.push(`--overlay-spread: ${spread}%;`);
    }
    if (CSS.supports("object-position", banner.focalPosition ?? "")) {
      rules.push(`--photo-position: ${banner.focalPosition};`);
    }
    if (CSS.supports("object-position", banner.tabletFocalPosition ?? "")) {
      rules.push(`--tablet-photo-position: ${banner.tabletFocalPosition};`);
    }
    if (CSS.supports("object-position", banner.mobileFocalPosition ?? "")) {
      rules.push(`--mobile-photo-position: ${banner.mobileFocalPosition};`);
    }
    if (Number.isFinite(banner.photoInset) && banner.photoInset > 0) {
      const inset = Math.min(banner.photoInset, .5) * 100;
      rules.push(`--photo-inset: ${inset}%;`);
    }
    if (banner.overlayDirection && CSS.supports("background-image", `linear-gradient(${banner.overlayDirection}, black, transparent)`)) {
      rules.push(`--photo-overlay-direction: ${banner.overlayDirection};`);
    }
    return rules.join(" ");
  }

  renderActions(slide, banner) {
    const action = slide.querySelector(".slide__action");
    const buttons = action.querySelector(".slide__buttons");
    const feedback = action.querySelector(".slide__feedback");

    const configured = [bannerAction(banner)];
    if (banner.secondaryEnabled !== false) configured.push(bannerAction(banner, true));
    const visible = configured.filter(action => action.text && action.destination !== "none" &&
      (action.destination !== "custom" || action.href));

    action.hidden = visible.length === 0;

    for (const [index, { text, url, href, style, upcoming, locked, target, message, primary }] of visible.entries()) {
      const item = document.createElement("div");
      item.className = "slide__button";
      item.dataset.actionLayer = primary ? "primaryButton" : "secondaryButton";
      const link = href && !locked;
      const button = document.createElement(link ? "a" : "button");
      if (link) {
        button.href = url?.startsWith("#") ? url : href;
        button.target = target;
        if (target === "_blank") button.rel = "noopener noreferrer";
      } else {
        button.type = "button";
      }
      button.className = "action-button";
      button.textContent = text;
      button.dataset.destination = url ?? "";
      button.dataset.style = style;

      if (locked) {
        button.disabled = true;
        button.setAttribute("aria-disabled", "true");
        button.classList.add("action-button--locked");
        const lock = document.createElement("span");
        lock.className = "action-button__lock";
        lock.setAttribute("aria-hidden", "true");
        lock.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
        button.prepend(lock);
      } else if (primary) {
        button.classList.add("action-button--primary");
        const arrow = document.createElement("span");
        arrow.className = "action-button__arrow";
        arrow.setAttribute("aria-hidden", "true");
        button.append(arrow);
      }

      item.append(button);

      if (upcoming || locked) {
        const badge = document.createElement("span");
        badge.className = "action-badge" + (locked ? " action-badge--locked" : "");
        badge.id = `${slide.id}-action-status-${index + 1}`;
        badge.textContent = "Próximamente";
        button.setAttribute("aria-describedby", badge.id);
        item.append(badge);
      }

      if (!locked && (!link || this.preview)) {
        this.listen(button, "click", event => {
          if (link) event.preventDefault();
          feedback.textContent = link ? `Destino configurado: ${url}`
            : (message ?? `«${text}» es una acción simulada (disponible próximamente con el sistema integrado).`);
        });
      }

      buttons.append(item);
    }

    return feedback;
  }

  createIndicator(title, index, slideId, duration) {
    const button = document.createElement("button");
    const progress = document.createElement("progress");
    button.type = "button";
    button.className = "indicator";
    button.setAttribute("aria-label", `Mostrar banner ${index + 1}: ${title}`);
    button.setAttribute("aria-controls", slideId);
    progress.max = duration;
    progress.value = 0;
    progress.setAttribute("aria-hidden", "true");
    button.append(progress);
    this.indicators.append(button);
    this.listen(button, "click", () => this.select(index));
    return { button, progress };
  }

  activate(entry, initial = false) {
    const media = this.prepareImage(entry, initial ? "high" : "auto");
    this.reportMedia(entry, entry.banner.mediaType === "image" && (!media || media.failed));
    this.stage.toggleAttribute("data-photo", Boolean(media));
    this.updateStageFraming(entry);
    this.stage.dataset.contentPosition = entry.banner.contentPosition ?? "center";
    entry.slide.hidden = false;
    entry.slide.inert = false;
    entry.backdrop.classList.add("is-current");
    this.renderEntryLayers(entry);
    if (entry.cinematic) {
      entry.presentation = new ScenePresentation(entry, {
        preview: this.preview, reduced: this.motion.matches, compact: this.tablet.matches,
        constrained: this.constrained, cap: this.motionQuality?.level,
      });
      entry.presentation.activate(false);
      const staticSelection = this.pauseReasons.has("user") || this.pauseReasons.has("focus");
      entry.presentation.sample(this.preview || staticSelection ? null : 0);
      if (!this.preview && staticSelection) {
        this.elapsed = Math.max(0, ...entry.presentation.tracks.map(({ timing }) => timing.entry[1]));
        this.updateProgress();
      }
    }

    if (!initial) {
      for (const el of entry.slide.querySelectorAll("[data-enter]")) {
        for (const anim of el.getAnimations()) {
          anim.cancel();
          anim.play();
        }
      }
      for (const el of entry.backdrop.querySelectorAll(".backdrop__fallback, .backdrop__image img")) {
        for (const anim of el.getAnimations()) {
          anim.currentTime = 0;
        }
      }
    }

    if (this.entries.length < 2) return;
    const prepareNext = () => {
      if (this.listeners.signal.aborted || this.entries[this.index] !== entry) return;

      const next = this.entries[(this.index + 1) % this.entries.length];
      this.prepareImage(next, "low");
    };
    if (media) media.ready.then(prepareNext);
    else prepareNext();
  }

  reportMedia(entry, failed) {
    if (!this.mediaStatus || this.entries[this.index] !== entry) return;
    this.mediaStatus.hidden = !failed;
    this.mediaStatus.textContent = failed ? `No se pudo cargar la imagen de «${entry.titleText}».` : "";
  }

  updateStageFraming(entry) {
    if (this.entries[this.index] !== entry) return;
    this.stage.dataset.mobileFit = entry.framing.mobile.fit;
    this.stage.toggleAttribute("data-frame-separated", entry.backdrop.hasAttribute("data-frame-separated"));
    this.stage.toggleAttribute("data-auto-cover", entry.backdrop.hasAttribute("data-auto-cover"));
    if (entry.media?.aspect) this.stage.style.setProperty("--frame-ratio", String(entry.media.aspect));
    else this.stage.style.removeProperty("--frame-ratio");
    entry.slide?._layerRelayout?.();
  }

  prepareImage(entry, priority) {
    const { banner, backdrop } = entry;
    if (banner.mediaType !== "image") return null;
    if (entry.media) {
      if (priority !== "low") entry.media.image.fetchPriority = priority;
      return entry.media;
    }

    const resolveImage = value => {
      if (typeof value !== "string" || !value.trim()) return "";
      try {
        return new URL(value, document.baseURI).href;
      } catch {
        return "";
      }
    };
    const desktopUrl = resolveImage(banner.desktopImage);
    const tabletUrl = resolveImage(banner.tabletImage);
    const mobileUrl = resolveImage(banner.mobileImage);
    const primarySrc = desktopUrl || tabletUrl || mobileUrl;
    if (!primarySrc) return null;

    const picture = document.createElement("picture");
    picture.className = "backdrop__image photo-frame";
    let source;
    let tabletSource;
    if (mobileUrl && mobileUrl !== primarySrc) {
      source = document.createElement("source");
      source.media = MOBILE_PHOTO_QUERY;
      source.srcset = mobileUrl;
      picture.append(source);
    }
    if (tabletUrl && tabletUrl !== primarySrc) {
      tabletSource = document.createElement("source");
      tabletSource.media = TABLET_MEDIA_QUERY;
      tabletSource.srcset = tabletUrl;
      picture.append(tabletSource);
    }

    const image = document.createElement("img");
    image.alt = "";
    image.decoding = "async";
    image.fetchPriority = priority;
    const media = { picture, image, settled: false };
    const failedUrls = new Set();
    let retrySrc;
    media.refreshFraming = () => {
      if (this.listeners.signal.aborted || entry.media !== media) return;
      const device = this.getDeviceKind();
      const framingForDevice = entry.framing[device] ?? entry.framing.desktop;
      media.aspect = paintPhotoFrame(picture, image, framingForDevice, device, banner.alignment);
      const isSeparated = backdrop.classList.contains("has-photo") && picture.hasAttribute("data-separated");
      const isAutoCover = backdrop.classList.contains("has-photo") && picture.hasAttribute("data-auto-cover");
      backdrop.toggleAttribute("data-frame-separated", isSeparated);
      backdrop.toggleAttribute("data-auto-cover", isAutoCover);
      const { effectiveMotion } = resolveCompatiblePhotoMotion(
        banner.photoMotion ?? "zoom-in",
        framingForDevice.fit,
        isSeparated,
        isAutoCover
      );
      backdrop.dataset.photoMotion = effectiveMotion;
      if (media.aspect) backdrop.style.setProperty("--frame-ratio", String(media.aspect));
      else backdrop.style.removeProperty("--frame-ratio");
      this.updateStageFraming(entry);
    };
    media.ready = new Promise((resolve) => {
      media.finish = resolve;
      const settle = (valid) => {
        if (this.listeners.signal.aborted || entry.media !== media) return;

        backdrop.classList.toggle("has-photo", valid);
        media.settled = true;
        media.failed = !valid;
        media.refreshFraming();
        this.reportMedia(entry, !valid);
        if (this.entries[this.index] === entry) {
          const elapsed = this.startedAt === null ? this.elapsed : this.elapsed + performance.now() - this.startedAt;
          this.alignMotion(elapsed);
        }
        resolve();
      };
      image.onload = async () => {
        const source = image.currentSrc;
        await image.decode().catch(() => { });
        if (source === image.currentSrc) settle(image.naturalWidth > 0);
      };
      image.onerror = () => {
        if (this.listeners.signal.aborted || entry.media !== media) return;
        const failed = retrySrc || image.currentSrc ||
          (source && matchMedia(source.media).matches ? mobileUrl :
            tabletSource && matchMedia(tabletSource.media).matches ? tabletUrl : primarySrc);
        failedUrls.add(failed);
        const fallback = (failed === tabletUrl ? [desktopUrl, mobileUrl, tabletUrl] : [tabletUrl, desktopUrl, mobileUrl])
          .find(url => url && !failedUrls.has(url));
        if (fallback) {
          source?.remove();
          tabletSource?.remove();
          retrySrc = fallback;
          media.settled = false;
          image.src = fallback;
          return;
        }
        image.onerror = null;
        settle(false);
      };
    });
    entry.media = media;
    picture.append(image);
    backdrop.querySelector(".backdrop__scene").append(picture);
    media.refreshFraming();
    if (
      entry.framing.desktop.fit === "auto" ||
      entry.framing.tablet?.fit === "auto" ||
      entry.framing.mobile.fit === "auto"
    ) {
      media.resize = new ResizeObserver(media.refreshFraming);
      media.resize.observe(picture);
    }
    image.src = primarySrc;
    return media;
  }

  releaseUnusedImages() {
    const next = (this.index + 1) % this.entries.length;
    for (const [index, entry] of this.entries.entries()) {
      if (!entry.media || index === this.index || index === next || entry.backdrop.classList.contains("is-leaving")) continue;

      this.disposeImage(entry);
    }
  }

  disposeImage(entry) {
    if (!entry.media) return;
    const { image, picture, resize, finish } = entry.media;
    resize?.disconnect();
    image.onload = null;
    image.onerror = null;
    picture.remove();
    entry.media = null;
    finish();
    entry.backdrop.classList.remove("has-photo");
    entry.backdrop.removeAttribute("data-frame-separated");
  }

  bindControls() {
    this.listen(this.arrows.querySelector(".hero__previous"), "click", () => this.move(-1));
    this.listen(this.arrows.querySelector(".hero__next"), "click", () => this.move(1));
    this.listen(this.root, "keydown", event => this.handleKeyboard(event));
    this.listen(this.root, "focusin", event => this.setPaused("focus", event.target.matches(":focus-visible")));
    this.listen(this.root, "focusout", (event) => {
      if (!this.root.contains(event.relatedTarget)) this.setPaused("focus", false);
    });
    this.listen(document, "pointermove", () => {
      if (!this.entries[this.index]?.presentation) this.noteActivity();
    }, { passive: true });
    this.listen(document, "click", () => this.noteActivity(), { capture: true, passive: true });
    this.listen(document, "keydown", () => {
      this.noteActivity();
      if (this.root.contains(document.activeElement)) this.setPaused("focus", true);
    }, { capture: true });
    this.listen(document, "pointerdown", event => {
      this.pointers.add(event.pointerId);
      this.noteActivity();
      this.setPaused("focus", false);
    }, { capture: true, passive: true });
    for (const type of ["pointerup", "pointercancel"]) {
      this.listen(document, type, event => {
        this.pointers.delete(event.pointerId);
        this.noteActivity();
      }, { capture: true, passive: true });
    }
    this.listen(window, "blur", () => {
      this.pointers.clear();
      this.setPaused("touch", false);
      this.noteActivity();
    });
    this.bindSwipe();

    this.setPaused("focus", this.root.contains(document.activeElement) && document.activeElement.matches(":focus-visible"));
  }

  bindLifecycle() {
    this.listen(document, "visibilitychange", () => {
      if (document.hidden) {
        this.pointers.clear();
        this.setPaused("touch", false);
        this.transitionAnimations.forEach(animation => animation.cancel());
      }
      this.setPaused("hidden", document.hidden);
    });
    this.listen(this.motion, "change", () => {
      for (const { presentation } of this.entries) presentation?.setQuality({ reduced: this.motion.matches });
      if (this.motion.matches) this.transitionAnimations.forEach(animation => animation.cancel());
      this.syncClock();
      this.sampleScene(this.elapsed);
    });
    if (this.motionQuality) this.listen(this.motionQuality, "change", () => {
      const presentation = this.entries[this.index]?.presentation;
      presentation?.setQuality({ cap: this.motionQuality.level });
      this.sampleScene(this.elapsed);
      this.syncClock();
    });
    if (!this.preview && "IntersectionObserver" in window) {
      this.visibilityObserver = new IntersectionObserver(([entry]) => {
        this.setPaused("outside", !entry.isIntersecting);
      }, { threshold: .05 });
      this.visibilityObserver.observe(this.root);
    }
    if (!this.preview) {
      if (this.pauseButton) this.listen(this.pauseButton, "click", () => this.togglePause());
      this.listen(this.root, "pointermove", event => {
        this.entries[this.index]?.presentation?.point(event, this.root.getBoundingClientRect());
      }, { passive: true });
      this.listen(this.root, "pointerleave", () => this.entries[this.index]?.presentation?.resetPointer());
    }
  }

  togglePause() {
    const paused = !this.pauseReasons.has("user");
    this.setPaused("user", paused);
    this.pauseButton?.setAttribute("aria-pressed", String(paused));
  }

  handleKeyboard(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    switch (event.key) {
      case " ":
        if (event.target !== this.root || !this.root.hasAttribute("aria-keyshortcuts")) return;
        if (event.repeat) {
          event.preventDefault();
          return;
        }
        this.togglePause();
        this.status.textContent = this.pauseReasons.has("user")
          ? "Reproducción automática en pausa."
          : "Reproducción automática habilitada.";
        break;
      case "ArrowLeft":
        this.move(-1);
        break;
      case "ArrowRight":
        this.move(1);
        break;
      case "Home":
        this.select(0);
        break;
      case "End":
        this.select(this.entries.length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  bindSwipe() {
    let start = null;
    this.listen(this.stage, "pointerdown", (event) => {
      if (event.pointerType !== "touch" || !event.isPrimary || event.target.closest("button, a")) return;

      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.setPaused("touch", true);
    });
    const finish = (event) => {
      if (event.pointerId !== start?.id) return;

      if (event.type === "pointerup") {
        const x = event.clientX - start.x;
        const y = event.clientY - start.y;
        if (Math.abs(x) >= 48 && Math.abs(x) > Math.abs(y) * 1.4) this.move(x < 0 ? 1 : -1);
      }
      start = null;
      this.setPaused("touch", false);
    };
    this.listen(this.stage, "pointerup", finish);
    this.listen(this.stage, "pointercancel", finish);
  }

  move(direction, manual = true) {
    const total = this.entries.length;
    const from = this.pendingIndex ?? this.index;
    this.select((from + direction + total) % total, manual);
  }

  async select(index, manual = true) {
    if (this.listeners.signal.aborted || this.entries.length < 2 || !this.entries[index]) return;
    if (this.transitioning) {
      if (manual) this.pendingIndex = index;
      return;
    }

    if (index === this.index) return;

    this.transitioning = true;
    const current = this.entries[index];
    const media = this.prepareImage(current, "auto");
    if (media && !media.settled) {
      // Keep the outgoing frame visible while the requested photograph decodes.
      this.pendingIndex = index;
      const timeout = new Promise((resolve) => { this.mediaWaitTimer = setTimeout(resolve, 650); });
      await Promise.race([media.ready, timeout]);
      clearTimeout(this.mediaWaitTimer);
      if (this.listeners.signal.aborted) return;

      const pending = this.pendingIndex;
      this.pendingIndex = null;
      if (pending !== index) {
        this.transitioning = false;
        this.releaseUnusedImages();
        this.select(pending);
        this.syncClock();
        return;
      }
    }

    this.stopClock();
    this.elapsed = 0;
    this.updateProgress();
    const previous = this.entries[this.index];
    const directed = Boolean(previous.cinematic || current.cinematic);
    const requested = current.cinematic?.quality ?? "auto";
    let quality = resolveQuality(requested, {
      compact: this.tablet.matches, reduced: this.motion.matches, constrained: this.constrained,
    });
    if (requested === "auto" && this.motionQuality) quality = this.motionQuality.atMost(quality);
    const outgoingBounds = directed ? previous.slide.getBoundingClientRect() : null;
    if (directed) this.backdrops.dataset.cinematicTransition = "";
    if (previous.slide.contains(document.activeElement)) this.root.focus({ preventScroll: true });
    if (directed) previous.slide.dataset.sceneLeaving = "";
    else previous.slide.hidden = true;
    previous.slide.inert = true;
    previous.presentation?.setPlaying(false);
    if (!this.preview) previous.presentation?.retireAtmosphere();
    previous.slide._layerResizeObserver?.disconnect();
    previous.slide._layerEventController?.abort();
    previous.feedback.textContent = "";
    previous.backdrop.classList.replace("is-current", "is-leaving");
    this.index = index;
    this.activate(current);
    if (directed) {
      current.slide.dataset.sceneTransition = "";
      const parent = this.slides.getBoundingClientRect();
      previous.slide.style.setProperty("--scene-out-x", (outgoingBounds.left - parent.left) + "px");
      previous.slide.style.setProperty("--scene-out-y", (outgoingBounds.top - parent.top) + "px");
      previous.slide.style.setProperty("--scene-out-width", outgoingBounds.width + "px");
    }
    this.releaseUnusedImages();
    this.updateIndicators();

    if (manual) {
      this.status.textContent = `Banner ${index + 1} de ${this.entries.length}. ${current.titleText}`;
    }
    // Wait for this change only. Ambient tracks use the scene clock instead of
    // contributing an infinite animation to the transition barrier.
    const animations = directed
      ? animateSceneChange(previous, current, this.fallbackTransition, quality)
      : [...current.backdrop.getAnimations(), ...current.slide.getAnimations({ subtree: true })]
        .filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    this.transitionAnimations = animations;
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      animations.forEach(animation => animation.cancel());
      this.transitionAnimations = [];
      previous.slide.hidden = true;
      delete previous.slide.dataset.sceneLeaving;
      delete current.slide.dataset.sceneTransition;
      for (const property of ["--scene-out-x", "--scene-out-y", "--scene-out-width"]) previous.slide.style.removeProperty(property);
      previous.backdrop.classList.remove("is-leaving");
      delete this.backdrops.dataset.cinematicTransition;
      previous.presentation?.destroy();
      previous.presentation = null;
      previous.slide.querySelector(".banner-graphic-layers")?.remove();
      previous.slide._layerRelayout = null;
      if (this.listeners.signal.aborted) return;
      current.slide._layerRelayout?.();
      this.releaseUnusedImages();
      this.transitioning = false;

      const pending = this.pendingIndex;
      this.pendingIndex = null;
      if (pending !== null) this.select(pending);
      this.syncClock();
    });
    this.syncClock();
  }

  updateIndicators() {
    if (!this.counter.hidden) {
      const total = this.entries.length;
      const digits = Math.max(2, String(total).length);
      const position = String(this.index + 1).padStart(digits, "0");
      const count = String(total).padStart(digits, "0");
      this.counter.textContent = position;
      const denominator = document.createElement("span");
      denominator.textContent = " / " + count;
      this.counter.append(denominator);
    }

    for (const [index, { indicator }] of this.entries.entries()) {
      if (index === this.index) indicator.button.setAttribute("aria-current", "true");
      else indicator.button.removeAttribute("aria-current");
    }
  }

  noteActivity() {
    this.idleDeadline = performance.now() + INACTIVITY_DELAY;
    if (!this.pauseReasons.has("activity")) {
      this.setPaused("activity", true);
    }
    if (this.idleTimer === null && !this.pointers.size) {
      this.idleTimer = setTimeout(this.checkIdle, INACTIVITY_DELAY);
    }
  }

  checkIdle = () => {
    this.idleTimer = null;
    if (this.pointers.size) return;
    const remaining = this.idleDeadline - performance.now();
    if (remaining > 0) this.idleTimer = setTimeout(this.checkIdle, remaining);
    else this.setPaused("activity", false);
  };

  setPaused(reason, paused) {
    if (this.pauseReasons.has(reason) === paused) return;
    if (paused) this.pauseReasons.add(reason);
    else this.pauseReasons.delete(reason);
    this.syncClock();
    if (reason === "focus" && paused) this.sampleScene(this.elapsed);
  }

  syncClock() {
    const entry = this.entries[this.index];
    if (!entry || this.listeners.signal.aborted) return;
    const advances = !this.preview && this.autoplayConfigured && this.entries.length > 1;
    const plays = this.preview ? this.transport.mode === "play" :
      (advances || Boolean(entry.presentation && entry.presentation.quality !== "reduced"));
    if (!plays || (!this.preview && this.motion.matches) || this.pauseReasons.size) {
      this.stopClock();
      return;
    }
    if (this.elapsed >= this.interval) {
      if (advances && !this.transitioning) this.move(1, false);
      if (this.preview) this.transport.mode = "pause";
      return;
    }
    if (this.startedAt !== null) return;

    this.startedAt = performance.now();
    this.backdrops.dataset.playing = "true";
    entry.presentation?.setPlaying(true);
    this.lastFrame = 0;
    this.frame = requestAnimationFrame((now) => {
      this.alignMotion(this.elapsed + Math.max(0, now - this.startedAt));
      this.tick(now);
    });
  }

  stopClock() {
    const running = this.startedAt !== null;
    if (running) this.elapsed = Math.min(this.interval, this.elapsed + performance.now() - this.startedAt);
    this.startedAt = null;
    this.backdrops.dataset.playing = "false";
    this.entries[this.index]?.presentation?.setPlaying(false);
    if (running) {
      this.alignMotion(this.elapsed);
      this.sampleScene(this.elapsed);
    }
    cancelAnimationFrame(this.frame);
    this.frame = null;
    this.updateProgress();
  }

  tick = (now) => {
    const elapsed = Math.max(0, this.elapsed + now - this.startedAt);
    const presentation = this.entries[this.index]?.presentation;
    if (presentation && !this.preview && this.lastFrame && this.motionQuality) {
      this.motionQuality.sample(now - this.lastFrame, now);
      if (this.startedAt === null) return;
    }
    this.lastFrame = now;
    this.sampleScene(Math.min(elapsed, this.interval), now);
    if (now - this.lastProgress >= 48) {
      this.lastProgress = now;
      this.updateProgress(elapsed);
    }
    if (elapsed >= this.interval) {
      this.stopClock();
      this.elapsed = this.interval;
      if (this.preview) {
        this.transport.mode = "pause";
        this.sampleScene(this.elapsed, now, true);
      } else this.syncClock();
      return;
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  updateProgress(value = this.elapsed) {
    const indicator = this.entries[this.index]?.indicator;
    if (indicator) indicator.progress.value = Math.min(this.interval, value);
  }

  sampleScene(elapsed, now = performance.now(), force = false) {
    const entry = this.entries[this.index];
    if (!entry) return;
    const composing = (this.preview && this.transport.mode === "compose") || this.pauseReasons.has("focus");
    entry.presentation?.sample(composing ? null : elapsed, {
      now, exit: this.preview || (this.autoplayConfigured && this.entries.length > 1),
    });
    if (this.preview && !composing && !entry.presentation) {
      for (const element of entry.slide.querySelectorAll("[data-enter]")) {
        for (const animation of element.getAnimations()) {
          animation.pause();
          animation.currentTime = elapsed;
        }
      }
    }
    if (this.onTime && (force || now - (this.lastTimeNotification ?? 0) >= 34)) {
      this.lastTimeNotification = now;
      this.onTime({ elapsed, duration: this.interval, playing: this.preview && this.transport.mode === "play" });
    }
  }

  setTransport(mode, time = this.elapsed) {
    if (!this.preview || !this.entries.length || !["play", "pause", "seek", "reset", "compose"].includes(mode)) return;
    const entry = this.entries[this.index];
    this.stopClock();
    this.transport.mode = mode === "play" ? "play" : mode === "compose" ? "compose" : "pause";
    this.elapsed = ["reset", "compose"].includes(mode) ? 0 : Math.min(this.interval, Math.max(0, Number(time) || 0));
    if (mode === "play" && this.elapsed >= this.interval) this.elapsed = 0;
    if (this.transport.mode === "compose") this.root.removeAttribute("data-scrubbing");
    else this.root.dataset.scrubbing = "";
    if (mode === "play") entry.presentation?.setPlaying(!this.motion.matches && !this.pauseReasons.size);
    entry.presentation?.seekVideo(this.elapsed);
    this.alignMotion(this.elapsed);
    this.sampleScene(this.elapsed, performance.now(), true);
    this.syncClock();
  }

  alignMotion(elapsed) {
    const backdrop = this.entries[this.index].backdrop;
    for (const element of backdrop.querySelectorAll(".backdrop__fallback, .backdrop__image img")) {
      for (const animation of element.getAnimations()) {
        animation.currentTime = Math.min(this.interval, elapsed);
      }
    }
  }

  destroy() {
    if (this.listeners.signal.aborted) return;
    this.listeners.abort();
    this.stopClock();
    clearTimeout(this.mediaWaitTimer);
    clearTimeout(this.idleTimer);
    this.visibilityObserver?.disconnect();
    this.transitionAnimations.forEach(animation => animation.cancel());
    for (const entry of this.entries) {
      entry.presentation?.destroy();
      this.disposeImage(entry);
      entry.slide?._layerResizeObserver?.disconnect();
      entry.slide?._layerEventController?.abort();
    }
    this.stage.removeAttribute("data-photo");
    this.root.removeAttribute("data-scrubbing");
    this.indicators?.replaceChildren();
    this.backdrops?.removeAttribute("data-cinematic-transition");
    this.overlaySheet?.remove();
  }
}
