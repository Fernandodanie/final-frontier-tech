import { clamp, computeMagneticSnap, round1 } from "./layer-model.js";

const hostSessions = new WeakMap();

export function cleanupHostLayerSession(hostElement) {
  if (!hostElement) return;
  const session = hostSessions.get(hostElement);
  session?.resizeObserver?.disconnect();
  session?.eventController?.abort();
  hostSessions.delete(hostElement);
  hostElement._layerResizeObserver?.disconnect();
  hostElement._layerRelayout = null;
  hostElement._layerEventController?.abort();
}

export function createHostLayerSession(hostElement) {
  cleanupHostLayerSession(hostElement);
  const eventController = new AbortController();
  const session = { eventController, resizeObserver: null, relayout: null };
  hostSessions.set(hostElement, session);
  hostElement._layerEventController = eventController;
  return session;
}

export function attachHostResizeObserver(hostElement, targets, layout) {
  const session = hostSessions.get(hostElement);
  const observer = new ResizeObserver(layout);
  for (const target of targets) {
    if (target) observer.observe(target);
  }
  if (session) {
    session.resizeObserver = observer;
    session.relayout = layout;
  }
  hostElement._layerResizeObserver = observer;
  hostElement._layerRelayout = layout;
  return observer;
}

export function relayoutHostLayers(hostElement) {
  const session = hostSessions.get(hostElement);
  if (session?.relayout) session.relayout();
  else hostElement?._layerRelayout?.();
}

export function bindInteractiveLayerEvents({
  item,
  hud,
  container,
  snapLineX,
  snapLineY,
  resolvedLayer,
  otherLayers,
  device,
  snapEnabled,
  allowCornerResize = true,
  minWidthPct = 3,
  maxWidthPct = 45,
  onSelectLayer,
  onUpdateLayer,
  signal,
  paint,
}) {
  let drag = null;
  const opts = { signal };
  const select = () => {
    const slide = item.closest(".slide");
    slide?.querySelectorAll("[data-layer-id].is-selected").forEach((el) => el.classList.remove("is-selected"));
    item.classList.add("is-selected");
    onSelectLayer?.(resolvedLayer.id);
  };
  const draw = (patch) => {
    Object.assign(resolvedLayer, patch);
    if (paint) paint(patch);
    else {
      for (const [key, prop] of [
        ["x", "--layer-x"],
        ["y", "--layer-y"],
        ["widthPct", "--layer-width"],
      ]) {
        if (patch[key] !== undefined) item.style.setProperty(prop, `${patch[key]}%`);
      }
      if (hud) hud.textContent = `${resolvedLayer.name} · X:${resolvedLayer.x}% Y:${resolvedLayer.y}% · ${resolvedLayer.widthPct}%`;
    }
  };
  item.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      if (!item.classList.contains("is-selected")) select();
      const bounds = container.getBoundingClientRect();
      const r = item.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const corner = allowCornerResize ? event.target.dataset?.corner : null;
      drag = {
        id: event.pointerId,
        corner,
        startX: event.clientX,
        startY: event.clientY,
        x: resolvedLayer.x,
        y: resolvedLayer.y,
        w: resolvedLayer.widthPct,
        font: resolvedLayer.fontScale || 1,
        bw: bounds.width,
        bh: bounds.height,
        iw: r.width,
        ih: r.height,
        patch: null,
      };
      try {
        item.setPointerCapture(event.pointerId);
      } catch {}
    },
    opts
  );
  item.addEventListener(
    "pointermove",
    (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      event.preventDefault();
      event.stopPropagation();
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.patch && Math.hypot(dx, dy) < 2) return;
      let patch;
      if (drag.corner) {
        const sx = drag.corner.endsWith("w") ? -1 : 1;
        const sy = drag.corner.startsWith("n") ? -1 : 1;
        const dw = ((2 * (dx * sx * drag.iw + dy * sy * drag.ih)) / (drag.iw ** 2 + drag.ih ** 2)) * drag.w;
        const w = round1(clamp(drag.w + dw, minWidthPct, maxWidthPct, drag.w));
        patch = { widthPct: w };
        if (resolvedLayer.isStructural) patch.fontScale = clamp((drag.font * w) / Math.max(1, drag.w), 0.65, 1.5, 1);
      } else {
        const halfW = Math.min(48, (drag.iw / drag.bw) * 50);
        const halfH = Math.min(45, (drag.ih / drag.bh) * 50);
        const minX = Math.min(drag.x, Math.max(4, halfW));
        const maxX = Math.max(drag.x, Math.min(96, 100 - halfW));
        const minY = Math.min(drag.y, Math.max(6, halfH));
        const maxY = Math.max(drag.y, Math.min(94, 100 - halfH));
        const x = clamp(drag.x + (dx / drag.bw) * 100, minX, maxX, drag.x);
        const y = clamp(drag.y + (dy / drag.bh) * 100, minY, maxY, drag.y);
        const snap = computeMagneticSnap(x, y, drag.w, resolvedLayer.aspectRatio || 1, otherLayers, {
          enabled: snapEnabled && !event.altKey,
          device,
          threshold: 0.8,
        });
        patch = { x: round1(clamp(snap.x, minX, maxX, x)), y: round1(clamp(snap.y, minY, maxY, y)) };
        if (snapLineX) {
          snapLineX.hidden = snap.snappedX === null;
          if (!snapLineX.hidden) snapLineX.style.left = `${snap.snappedX}%`;
        }
        if (snapLineY) {
          snapLineY.hidden = snap.snappedY === null;
          if (!snapLineY.hidden) snapLineY.style.top = `${snap.snappedY}%`;
        }
      }
      drag.patch = patch;
      draw(patch);
      onUpdateLayer?.(resolvedLayer.id, patch, false);
    },
    opts
  );
  const finish = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const patch = drag.patch;
    drag = null;
    if (snapLineX) snapLineX.hidden = true;
    if (snapLineY) snapLineY.hidden = true;
    if (patch) onUpdateLayer?.(resolvedLayer.id, patch, true);
  };
  item.addEventListener("pointerup", finish, opts);
  item.addEventListener("pointercancel", finish, opts);
  item.addEventListener("lostpointercapture", finish, opts);
  item.addEventListener(
    "click",
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    { ...opts, capture: true }
  );
  item.addEventListener(
    "keydown",
    (event) => {
      const step = event.shiftKey ? 2 : 0.5;
      const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (!delta) return;
      event.preventDefault();
      event.stopPropagation();
      const patch = {
        x: round1(clamp(resolvedLayer.x + delta[0], 4, 96, resolvedLayer.x)),
        y: round1(clamp(resolvedLayer.y + delta[1], 6, 94, resolvedLayer.y)),
      };
      draw(patch);
      onUpdateLayer?.(resolvedLayer.id, patch, true);
    },
    opts
  );
}
