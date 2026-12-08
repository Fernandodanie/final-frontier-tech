/**
 * Fachada compatible y motor de renderizado DOM de capas de banner.
 * La lógica de dominio pura vive en `js/layers/layer-model.js` y la interacción en `js/layers/layer-interaction.js`.
 */

import {
  attachHostResizeObserver,
  bindInteractiveLayerEvents,
  cleanupHostLayerSession,
  createHostLayerSession,
  relayoutHostLayers,
} from "./layers/layer-interaction.js";
import {
  STRUCTURAL_LAYER_IDS,
  getProtectedCompositionZones,
  hasCustomStructuralLayout,
  normalizeContentLayers,
  normalizeGraphicLayer,
  resolveLayerForDevice,
  resolveStructuralLayerForDevice,
  round1,
} from "./layers/layer-model.js";

export {
  MOBILE_MEDIA_QUERY,
  STRUCTURAL_LAYER_IDS,
  STRUCTURAL_LAYER_META,
  TABLET_MEDIA_QUERY,
  LayerHistoryManager,
  computeMagneticSnap,
  copyDesktopConfigToDevice,
  copyStructuralDesktopToDevice,
  createGraphicLayer,
  createLayerDescriptor,
  detectLayerInterferences,
  getDefaultStructuralGeometry,
  getProtectedCompositionZones,
  hasCustomStructuralLayout,
  isStructuralLayerId,
  normalizeContentLayers,
  normalizeGraphicLayer,
  normalizeGraphicSource,
  normalizeSingleStructuralLayer,
  resetStructuralLayer,
  resolveLayerForDevice,
  resolveStructuralLayerForDevice,
} from "./layers/layer-model.js";

export { cleanupHostLayerSession, relayoutHostLayers };

/**
 * Renderiza y vincula las capas estructurales HTML (textos y botones) y las capas decorativas
 * adicionales (`graphicLayers`) sobre el slide del banner.
 */
export function renderGraphicLayers(
  hostElement,
  banner,
  {
    device = "desktop",
    interactive = false,
    cleanView = false,
    showGrid = false,
    showGuides = false,
    snapEnabled = true,
    selectedLayerId = null,
    onSelectLayer = null,
    onUpdateLayer = null,
  } = {}
) {
  if (!hostElement) return null;
  const { eventController } = createHostLayerSession(hostElement);
  let container = hostElement.querySelector(".banner-graphic-layers");
  const layers = Array.isArray(banner?.graphicLayers) ? banner.graphicLayers : [];
  const activeInteractive = Boolean(interactive && !cleanView);
  const alignment = banner?.alignment || "left";
  const hasCustomContent = hasCustomStructuralLayout(banner?.contentLayers, device);

  let snapLineX = null;
  let snapLineY = null;

  if (layers.length > 0 || activeInteractive || hasCustomContent) {
    if (!container) {
      container = document.createElement("div");
      container.className = "banner-graphic-layers";
      hostElement.append(container);
    }

    container.dataset.interactive = activeInteractive ? "true" : "false";
    container.toggleAttribute("data-show-grid", Boolean(activeInteractive && showGrid));
    container.toggleAttribute("data-show-guides", Boolean(activeInteractive && showGuides));
    container.setAttribute("aria-hidden", activeInteractive ? "false" : "true");
    container.replaceChildren();

    if (activeInteractive && showGuides) {
      const zonesWrap = document.createElement("div");
      zonesWrap.className = "banner-safe-zones-overlay";
      const zones = getProtectedCompositionZones(alignment, device);
      for (const z of zones) {
        if (z.id === "text" || z.id === "buttons" || z.id === "header" || z.id === "controls") {
          const box = document.createElement("div");
          box.className = `banner-safe-zone-box banner-safe-zone-box--${z.id}`;
          box.style.left = `${z.xMin}%`;
          box.style.top = `${z.yMin}%`;
          box.style.width = `${z.xMax - z.xMin}%`;
          box.style.height = `${z.yMax - z.yMin}%`;
          const tag = document.createElement("span");
          tag.className = "banner-safe-zone-label";
          tag.textContent = z.label;
          box.append(tag);
          zonesWrap.append(box);
        }
      }
      container.append(zonesWrap);
    }

    snapLineX = document.createElement("div");
    snapLineX.className = "banner-snap-line banner-snap-line--x";
    snapLineX.hidden = true;
    snapLineY = document.createElement("div");
    snapLineY.className = "banner-snap-line banner-snap-line--y";
    snapLineY.hidden = true;
    container.append(snapLineX, snapLineY);
  } else if (container) {
    container.remove();
    container = null;
  }

  const structural = applyStructuralHtmlLayers(hostElement, banner, {
    device,
    alignment,
    activeInteractive,
    selectedLayerId,
    container,
    snapLineX,
    snapLineY,
    snapEnabled,
    onSelectLayer,
    onUpdateLayer,
    signal: eventController.signal,
  });

  if (!container) return null;

  const sorted = [...layers].map((l, idx) => normalizeGraphicLayer(l, idx)).sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of sorted) {
    const resolved = resolveLayerForDevice(layer, device);
    if (!resolved.effectiveVisible || (!resolved.src && resolved.kind === "graphic")) continue;

    const isSelected = activeInteractive && layer.id === selectedLayerId;
    const item = document.createElement("div");
    item.className = "banner-graphic-layer" + (isSelected ? " is-selected" : "");
    item.dataset.layerId = layer.id;
    item.style.setProperty("--layer-x", `${resolved.x}%`);
    item.style.setProperty("--layer-y", `${resolved.y}%`);
    item.style.setProperty("--layer-width", `${resolved.widthPct}%`);
    item.style.setProperty("--layer-opacity", String(resolved.opacity / 100));
    item.style.setProperty("--layer-z", String(resolved.zIndex));
    item.style.setProperty("--layer-aspect", String(resolved.aspectRatio));

    const img = document.createElement(resolved.kind === "graphic" ? "img" : "span");
    img.className = "banner-graphic-layer__img";
    if (resolved.kind === "graphic") {
      img.src = resolved.src;
      img.alt = activeInteractive ? resolved.name : "";
      img.draggable = false;
    } else {
      img.dataset.cinematicShape = resolved.kind;
      img.style.setProperty("--scene-shape-color", resolved.tint);
      img.setAttribute("aria-hidden", "true");
    }
    item.append(img);

    if (activeInteractive) {
      item.tabIndex = 0;
      item.setAttribute("role", "group");
      item.setAttribute("aria-label", `Elemento gráfico ${resolved.name}`);

      const hud = document.createElement("div");
      hud.className = "banner-graphic-layer__hud";
      hud.textContent = `${resolved.name} · X:${resolved.x}% Y:${resolved.y}% · ${resolved.widthPct}%`;
      item.append(hud);

      for (const corner of ["nw", "ne", "sw", "se"]) {
        const handle = document.createElement("span");
        handle.className = `banner-graphic-layer__resize banner-graphic-layer__resize--${corner}`;
        handle.dataset.corner = corner;
        handle.title = "Arrastrar esquina para redimensionar conservando proporción";
        item.append(handle);
      }

      const otherLayers = sorted.filter((o) => o.id !== layer.id);
      bindInteractiveLayerEvents({
        item,
        hud,
        container,
        snapLineX,
        snapLineY,
        resolvedLayer: resolved,
        otherLayers,
        device,
        snapEnabled,
        allowCornerResize: true,
        minWidthPct: 3,
        maxWidthPct: 45,
        onSelectLayer,
        onUpdateLayer,
        signal: eventController.signal,
      });
    }

    container.append(item);
  }

  const canvas = hostElement.closest(".cover") || hostElement;
  const layout = () => {
    if (hostElement.hidden || hostElement.hasAttribute("data-scene-transition") || !canvas.clientWidth || !canvas.clientHeight) return;
    const a = canvas.getBoundingClientRect();
    const b = hostElement.getBoundingClientRect();
    container.style.inset = "auto";
    container.style.left = `${a.left - b.left}px`;
    container.style.top = `${a.top - b.top}px`;
    container.style.width = `${a.width}px`;
    container.style.height = `${a.height}px`;
    structural?.();
  };
  layout();
  attachHostResizeObserver(hostElement, [canvas, hostElement], layout);
  return container;
}

function applyStructuralHtmlLayers(slide, banner, options) {
  const {
    device,
    alignment,
    activeInteractive,
    selectedLayerId,
    container,
    snapLineX,
    snapLineY,
    snapEnabled,
    onSelectLayer,
    onUpdateLayer,
    signal,
  } = options;
  const norm = normalizeContentLayers(banner?.contentLayers, alignment);
  slide.removeAttribute("data-custom-content-layout");
  slide.toggleAttribute("data-structured-banner", Boolean(banner?.contentLayers || activeInteractive));
  slide.toggleAttribute("data-interactive-content-layers", activeInteractive);
  const domMap = {
    category: slide.querySelector(".slide__subtitle"),
    titleLine1: slide.querySelector(".slide__title-line1"),
    titleLine2: slide.querySelector(".slide__accent"),
    description: slide.querySelector(".slide__description"),
    primaryButton: slide.querySelector('[data-action-layer="primaryButton"]'),
    secondaryButton: slide.querySelector('[data-action-layer="secondaryButton"]'),
  };
  const entries = [];
  const gap = resolveStructuralLayerForDevice(norm.primaryButton, alignment, device, 4).buttonGapRem;
  const buttons = slide.querySelector(".slide__buttons");
  if (buttons) buttons.style.setProperty("--buttons-gap", `${gap}rem`);
  for (const [idx, id] of STRUCTURAL_LAYER_IDS.entries()) {
    const el = domMap[id];
    if (!el) continue;
    el.querySelectorAll(".banner-graphic-layer__hud, .banner-graphic-layer__resize").forEach((n) => n.remove());
    el.classList.remove("banner-structural-layer", "is-selected");
    el.removeAttribute("data-layer-id");
    el.removeAttribute("data-layer-sized");
    el.removeAttribute("data-layer-align");
    el.removeAttribute("tabindex");
    for (const prop of [
      "--layer-x",
      "--layer-y",
      "--layer-width",
      "--layer-opacity",
      "--layer-z",
      "--layer-align",
      "--layer-dx",
      "--layer-dy",
      "--layer-size",
      "--layer-font",
      "--layer-scale",
    ]) {
      el.style.removeProperty(prop);
    }
    const res = resolveStructuralLayerForDevice(norm[id], alignment, device, idx);
    const positioned =
      device === "desktop"
        ? norm[id].customized
        : device === "tablet"
          ? Boolean(norm[id].deviceOverrides?.tablet?.enabled || norm[id].customized)
          : Boolean(norm[id].deviceOverrides?.[device]?.enabled);
    el.hidden = !res.effectiveVisible;
    if (!activeInteractive && !positioned && res.opacity === 100 && res.effectiveVisible) continue;
    el.classList.add("banner-structural-layer");
    el.dataset.layerId = id;
    el.style.setProperty("--layer-opacity", String(res.opacity / 100));
    el.style.setProperty("--layer-z", String(res.zIndex));
    const record = { el, res, positioned, hud: null };
    entries.push(record);
    if (positioned) {
      if (res.alignmentCustomized) el.dataset.layerAlign = res.textAlign;
      if (res.sizeCustomized) el.setAttribute("data-layer-sized", "");
    }
    if (activeInteractive && res.effectiveVisible) {
      el.classList.toggle("is-selected", id === selectedLayerId);
      el.tabIndex = 0;
      const hud = document.createElement("span");
      hud.className = "banner-graphic-layer__hud banner-structural-layer__hud";
      hud.setAttribute("aria-hidden", "true");
      el.append(hud);
      record.hud = hud;
      for (const corner of ["nw", "ne", "sw", "se"]) {
        const handle = document.createElement("span");
        handle.className = `banner-graphic-layer__resize banner-graphic-layer__resize--${corner}`;
        handle.dataset.corner = corner;
        handle.setAttribute("aria-hidden", "true");
        el.append(handle);
      }
    }
  }
  if (!container || !entries.length) return null;
  const layout = () => {
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const animated = [...slide.querySelectorAll("[data-enter], [data-scene-layer]")];
    const saved = animated.map((el) => [el, el.style.getPropertyValue("transform"), el.style.getPropertyPriority("transform")]);
    animated.forEach((el) => el.style.setProperty("transform", "none", "important"));
    for (const rec of entries) {
      const { el, res, positioned } = rec;
      if (el.hidden || el.closest("[hidden]")) continue;
      el.style.setProperty("--layer-dx", "0px");
      el.style.setProperty("--layer-dy", "0px");
      el.style.setProperty("--layer-scale", "1");
      const r = el.getBoundingClientRect();
      const bx = ((r.left + r.width / 2 - bounds.left) / bounds.width) * 100;
      const by = ((r.top + r.height / 2 - bounds.top) / bounds.height) * 100;
      rec.baseX = bx;
      rec.baseY = by;
      if ((positioned || rec.live) && res.sizeCustomized && r.width) {
        el.style.setProperty("--layer-scale", String((bounds.width * res.widthPct) / 100 / r.width));
      }
      if (!positioned && !rec.live) {
        res.x = round1(bx);
        res.y = round1(by);
        res.widthPct = round1((r.width / bounds.width) * 100);
        res.textAlign = getComputedStyle(el).textAlign === "start" ? alignment : getComputedStyle(el).textAlign;
        if (!["left", "center", "right"].includes(res.textAlign)) res.textAlign = alignment;
      }
      if (positioned || rec.live) {
        el.style.setProperty("--layer-dx", `${((res.x - bx) * bounds.width) / 100}px`);
        el.style.setProperty("--layer-dy", `${((res.y - by) * bounds.height) / 100}px`);
      }
      el.style.setProperty("--layer-x", `${res.x}%`);
      el.style.setProperty("--layer-y", `${res.y}%`);
      el.style.setProperty("--layer-width", `${res.widthPct}%`);
      if (rec.hud) rec.hud.textContent = `${res.name} · X:${res.x}% Y:${res.y}% · ${res.widthPct}%`;
      el._layerGeometry = { x: res.x, y: res.y, widthPct: res.widthPct, textAlign: res.textAlign, fontScale: res.fontScale || 1 };
    }
    for (const [el, val, priority] of saved) {
      if (val) el.style.setProperty("transform", val, priority);
      else el.style.removeProperty("transform");
    }
  };
  for (const rec of entries) {
    if (!activeInteractive || !rec.hud) continue;
    const { el, res, hud } = rec;
    bindInteractiveLayerEvents({
      item: el,
      hud,
      container,
      snapLineX,
      snapLineY,
      resolvedLayer: res,
      otherLayers: entries.filter((o) => o !== rec).map((o) => o.res),
      device,
      snapEnabled,
      allowCornerResize: true,
      minWidthPct: 3,
      maxWidthPct: 98,
      signal,
      onSelectLayer,
      onUpdateLayer,
      paint(patch) {
        Object.assign(res, patch);
        rec.live = true;
        if (patch.widthPct !== undefined) {
          el.setAttribute("data-layer-sized", "");
          res.sizeCustomized = true;
        }
        layout();
      },
    });
  }
  return layout;
}
