/**
 * Modelo puro de dominio y geometría de capas de banner (sin dependencias del DOM).
 * Unifica el contrato entre capas estructurales (`contentLayers`) y decorativas (`graphicLayers`).
 */

export const TABLET_MEDIA_QUERY = "(max-width: 1024px)";
export const MOBILE_MEDIA_QUERY = "(max-width: 640px)";

export const STRUCTURAL_LAYER_IDS = [
  "category",
  "titleLine1",
  "titleLine2",
  "description",
  "primaryButton",
  "secondaryButton",
];

export const STRUCTURAL_LAYER_META = {
  category: {
    id: "category",
    kind: "text",
    name: "Categoría",
    badge: "Texto",
    estimatedHeightPct: 6,
  },
  titleLine1: {
    id: "titleLine1",
    kind: "text",
    name: "Título principal",
    badge: "Texto",
    estimatedHeightPct: 12,
  },
  titleLine2: {
    id: "titleLine2",
    kind: "text",
    name: "Subtítulo / línea enfatizada",
    badge: "Texto",
    estimatedHeightPct: 12,
  },
  description: {
    id: "description",
    kind: "text",
    name: "Descripción",
    badge: "Texto",
    estimatedHeightPct: 14,
  },
  primaryButton: {
    id: "primaryButton",
    kind: "button",
    name: "Botón principal",
    badge: "Botón",
    estimatedHeightPct: 9,
  },
  secondaryButton: {
    id: "secondaryButton",
    kind: "button",
    name: "Botón secundario",
    badge: "Botón",
    estimatedHeightPct: 9,
  },
};

export const clamp = (val, min, max, fallback) =>
  Number.isFinite(Number(val)) ? Math.min(max, Math.max(min, Number(val))) : fallback;

export const round1 = (val) => Math.round(Number(val) * 10) / 10;

const STAGGER_SLOTS_RIGHT = [
  { x: 82, y: 24 },
  { x: 82, y: 50 },
  { x: 66, y: 24 },
  { x: 66, y: 50 },
  { x: 82, y: 72 },
  { x: 66, y: 72 },
];

const STAGGER_SLOTS_LEFT = [
  { x: 18, y: 24 },
  { x: 18, y: 50 },
  { x: 34, y: 24 },
  { x: 34, y: 50 },
  { x: 18, y: 72 },
  { x: 34, y: 72 },
];

export function isStructuralLayerId(layerId) {
  return STRUCTURAL_LAYER_IDS.includes(layerId);
}

/**
 * Devuelve la configuración geométrica predeterminada para cada capa estructural según
 * la alineación general del banner ('left', 'center', 'right') y el dispositivo.
 */
export function getDefaultStructuralGeometry(layerId, alignment = "left", device = "desktop") {
  const isMobile = device === "mobile";
  const isTablet = device === "tablet";
  const align = isMobile ? "center" : alignment === "right" || alignment === "center" ? alignment : "left";

  const baseXText = isMobile ? 50 : align === "right" ? 71 : align === "center" ? 50 : 29;
  const baseXTitle = isMobile ? 50 : align === "right" ? 69 : align === "center" ? 50 : 31;
  const baseXBtnPrimary = isMobile ? 50 : align === "right" ? 78 : align === "center" ? 41 : 17;
  const baseXBtnSecondary = isMobile ? 50 : align === "right" ? 58 : align === "center" ? 59 : 36;

  const defaults = {
    category: {
      x: baseXText,
      y: isMobile ? 48 : 23,
      widthPct: isMobile ? 84 : isTablet ? 54 : 46,
      textAlign: align,
      opacity: 100,
      visible: true,
      buttonGapRem: 0.7,
    },
    titleLine1: {
      x: baseXTitle,
      y: isMobile ? 56 : 36,
      widthPct: isMobile ? 88 : isTablet ? 58 : 50,
      textAlign: align,
      opacity: 100,
      visible: true,
      buttonGapRem: 0.7,
    },
    titleLine2: {
      x: baseXTitle,
      y: isMobile ? 64 : 49,
      widthPct: isMobile ? 88 : isTablet ? 58 : 50,
      textAlign: align,
      opacity: 100,
      visible: true,
      buttonGapRem: 0.7,
    },
    description: {
      x: baseXText,
      y: isMobile ? 73 : 62,
      widthPct: isMobile ? 84 : isTablet ? 50 : 42,
      textAlign: align,
      opacity: 100,
      visible: true,
      buttonGapRem: 0.7,
    },
    primaryButton: {
      x: baseXBtnPrimary,
      y: isMobile ? 82 : 76,
      widthPct: isMobile ? 72 : isTablet ? 24 : 20,
      textAlign: align,
      opacity: 100,
      visible: true,
      buttonGapRem: 0.7,
    },
    secondaryButton: {
      x: baseXBtnSecondary,
      y: isMobile ? 90 : 76,
      widthPct: isMobile ? 72 : isTablet ? 24 : 20,
      textAlign: align,
      opacity: 100,
      visible: true,
      buttonGapRem: 0.7,
    },
  };

  return defaults[layerId] || defaults.category;
}

export function normalizeSingleStructuralLayer(layerId, raw = {}, alignment = "left", index = 0) {
  const meta = STRUCTURAL_LAYER_META[layerId] || STRUCTURAL_LAYER_META.category;
  const defDesktop = getDefaultStructuralGeometry(layerId, alignment, "desktop");
  const defTablet = getDefaultStructuralGeometry(layerId, alignment, "tablet");
  const defMobile = getDefaultStructuralGeometry(layerId, alignment, "mobile");

  const minW = 3;
  const maxW = 98;

  const widthPct = round1(clamp(raw.widthPct, minW, maxW, defDesktop.widthPct));
  const x = round1(clamp(raw.x, 4, 96, defDesktop.x));
  const y = round1(clamp(raw.y, 6, 94, defDesktop.y));
  const opacity = Math.round(clamp(raw.opacity, 10, 100, 100));
  const textAlign = ["left", "center", "right"].includes(raw.textAlign) ? raw.textAlign : defDesktop.textAlign;
  const buttonGapRem = round1(clamp(raw.buttonGapRem, 0, 3, 0.7));
  const zIndex = Math.round(clamp(raw.zIndex, 1, 50, index + 1));

  const rawOverrides = raw.deviceOverrides || {};
  const normDev = (ov, defGeom) => ({
    enabled: Boolean(ov?.enabled),
    sizeCustomized: Boolean(ov?.sizeCustomized ?? ov?.enabled),
    alignmentCustomized: Boolean(ov?.alignmentCustomized ?? ov?.enabled),
    fontScale: clamp(ov?.fontScale, 0.65, 1.5, 1),
    x: round1(clamp(ov?.x, 4, 96, defGeom.x)),
    y: round1(clamp(ov?.y, 6, 94, defGeom.y)),
    widthPct: round1(clamp(ov?.widthPct, minW, maxW, defGeom.widthPct)),
    textAlign: ["left", "center", "right"].includes(ov?.textAlign) ? ov.textAlign : defGeom.textAlign,
    buttonGapRem: round1(clamp(ov?.buttonGapRem, 0, 3, defGeom.buttonGapRem)),
    visible: ov?.visible !== undefined ? Boolean(ov.visible) : true,
  });

  return {
    id: layerId,
    name: meta.name,
    kind: meta.kind,
    isStructural: true,
    customized: Boolean(raw.customized),
    sizeCustomized: Boolean(raw.sizeCustomized ?? raw.customized),
    alignmentCustomized: Boolean(raw.alignmentCustomized ?? raw.customized),
    fontScale: clamp(raw.fontScale, 0.65, 1.5, 1),
    x,
    y,
    widthPct,
    textAlign,
    buttonGapRem,
    opacity,
    zIndex,
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    deviceOverrides: {
      tablet: normDev(rawOverrides.tablet, defTablet),
      mobile: normDev(rawOverrides.mobile, defMobile),
    },
  };
}

export function normalizeContentLayers(rawContentLayers = null, alignment = "left") {
  const result = {};
  const source = rawContentLayers && typeof rawContentLayers === "object" ? rawContentLayers : {};
  STRUCTURAL_LAYER_IDS.forEach((id, idx) => {
    result[id] = normalizeSingleStructuralLayer(id, source[id] || {}, alignment, idx);
  });
  return result;
}

export function hasCustomStructuralLayout(contentLayers, device = "desktop") {
  if (!contentLayers || typeof contentLayers !== "object") return false;
  return STRUCTURAL_LAYER_IDS.some((id) => {
    const layer = contentLayers[id];
    if (!layer) return false;
    if (layer.customized || layer.visible === false || (layer.opacity !== undefined && layer.opacity < 100)) {
      return true;
    }
    if ((device === "tablet" || device === "mobile") && layer.deviceOverrides?.[device]?.enabled) {
      return true;
    }
    return false;
  });
}

export function resolveStructuralLayerForDevice(layer, alignment = "left", device = "desktop", index = 0) {
  const norm = normalizeSingleStructuralLayer(layer?.id || "category", layer || {}, alignment, index);
  if (!norm.visible) {
    return { ...norm, effectiveVisible: false };
  }
  if ((device === "tablet" || device === "mobile") && norm.deviceOverrides?.[device]?.enabled) {
    const ov = norm.deviceOverrides[device];
    return {
      ...norm,
      x: ov.x,
      y: ov.y,
      widthPct: ov.widthPct,
      sizeCustomized: ov.sizeCustomized,
      alignmentCustomized: ov.alignmentCustomized,
      fontScale: ov.fontScale,
      textAlign: ov.textAlign,
      buttonGapRem: ov.buttonGapRem,
      effectiveVisible: Boolean(ov.visible),
    };
  }
  if (device === "tablet" || device === "mobile") {
    if (device === "tablet" && norm.customized) {
      return { ...norm, effectiveVisible: true };
    }
    const defDev = getDefaultStructuralGeometry(norm.id, alignment, device);
    return {
      ...norm,
      customized: false,
      sizeCustomized: false,
      alignmentCustomized: false,
      fontScale: 1,
      x: defDev.x,
      y: defDev.y,
      widthPct: defDev.widthPct,
      textAlign: defDev.textAlign,
      effectiveVisible: true,
    };
  }
  return { ...norm, effectiveVisible: true };
}

export function copyStructuralDesktopToDevice(layer, alignment = "left", targetDevice = "tablet") {
  if (targetDevice !== "tablet" && targetDevice !== "mobile") return layer;
  const norm = normalizeSingleStructuralLayer(layer?.id || "category", layer || {}, alignment);
  norm.deviceOverrides[targetDevice] = {
    enabled: true,
    x: norm.x,
    y: norm.y,
    widthPct: norm.widthPct,
    sizeCustomized: norm.sizeCustomized,
    alignmentCustomized: norm.alignmentCustomized,
    fontScale: norm.fontScale,
    textAlign: norm.textAlign,
    buttonGapRem: norm.buttonGapRem,
    visible: norm.visible,
  };
  return normalizeSingleStructuralLayer(norm.id, norm, alignment);
}

export function resetStructuralLayer(layerId, alignment = "left") {
  return normalizeSingleStructuralLayer(layerId, { customized: false }, alignment);
}

export function createGraphicLayer({
  id,
  name = "Elemento gráfico",
  mediaId = null,
  format = "image/png",
  blob = null,
  src = "",
  naturalWidth = 240,
  naturalHeight = 240,
  alignment = "left",
  existingCount = 0,
  existingLayers = [],
  kind = "graphic",
  tint = "#a9ebed",
} = {}) {
  const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).slice(0, 5);
  const layerId = id || `layer-${Date.now().toString(36)}-${random}`;
  const aspectRatio = naturalWidth > 0 && naturalHeight > 0 ? naturalWidth / naturalHeight : 1;

  const slots = alignment === "right" ? STAGGER_SLOTS_LEFT : STAGGER_SLOTS_RIGHT;
  const idx = (existingLayers.length || existingCount) % slots.length;
  let defaultX = slots[idx].x;
  let defaultY = slots[idx].y;

  const occupied = existingLayers.some((l) => Math.abs((l.x || 0) - defaultX) < 5 && Math.abs((l.y || 0) - defaultY) < 5);
  if (occupied) {
    defaultX = clamp(defaultX + ((existingLayers.length % 3) - 1) * 6, 12, 88, 82);
    defaultY = clamp(defaultY + 7, 16, 78, 28);
  }

  const initialGeom = { x: defaultX, y: defaultY, widthPct: 12, opacity: 100 };

  return normalizeGraphicLayer({
    id: layerId,
    name,
    mediaId,
    format,
    blob,
    src,
    naturalWidth,
    naturalHeight,
    aspectRatio,
    kind,
    tint,
    ...initialGeom,
    initialDefaults: { ...initialGeom },
    zIndex: (existingLayers.length || existingCount) + 1,
    visible: true,
    deviceOverrides: {
      tablet: { enabled: false, x: defaultX, y: defaultY, widthPct: 12, visible: true },
      mobile: { enabled: true, x: [80, 20, 50][idx % 3], y: 16 + Math.floor(idx / 3) * 13, widthPct: 16, visible: true },
    },
  });
}

export function normalizeGraphicSource(value, base = globalThis.location?.href ?? "http://localhost/") {
  if (typeof value !== "string" || !value.trim() || /[\\\x00-\x1f\x7f<>"']/.test(value)) return "";
  const source = value.trim();
  try {
    const origin = new URL(base).origin;
    const url = new URL(source, base);
    if (origin === "null" || url.origin !== origin || url.username || url.password) return "";
    if (url.protocol === "blob:") {
      return /^blob:https?:\/\/[^/]+\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(source) ? source : "";
    }
    return /^https?:$/.test(url.protocol) &&
      url.pathname.startsWith("/assets/") &&
      /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i.test(url.pathname)
      ? source
      : "";
  } catch {
    return "";
  }
}

export function normalizeGraphicLayer(raw = {}, index = 0) {
  const aspectRatio =
    Number.isFinite(raw.aspectRatio) && raw.aspectRatio > 0
      ? raw.aspectRatio
      : raw.naturalWidth > 0 && raw.naturalHeight > 0
        ? raw.naturalWidth / raw.naturalHeight
        : 1;

  const widthPct = round1(clamp(raw.widthPct, 3, 45, 12));
  const halfW = Math.min(25, widthPct * 0.5);
  const x = round1(clamp(raw.x, Math.max(3, halfW), Math.min(97, 100 - halfW), 82));
  const y = round1(clamp(raw.y, 5, 93, 24));
  const opacity = Math.round(clamp(raw.opacity, 10, 100, 100));
  const zIndex = Math.round(clamp(raw.zIndex, 1, 50, index + 1));

  const rawOverrides = raw.deviceOverrides || {};
  const normOverride = (ov, defX, defY, defW) => {
    const w = round1(clamp(ov?.widthPct, 3, 55, defW));
    const hw = Math.min(25, w * 0.5);
    return {
      enabled: Boolean(ov?.enabled),
      x: round1(clamp(ov?.x, Math.max(3, hw), Math.min(97, 100 - hw), defX)),
      y: round1(clamp(ov?.y, 5, 93, defY)),
      widthPct: w,
      visible: ov?.visible !== undefined ? Boolean(ov.visible) : true,
    };
  };

  return {
    id: String(raw.id || `layer-${index + 1}`),
    name: String(raw.name || `Elemento ${index + 1}`),
    kind: ["shape", "glow", "gradient", "particles"].includes(raw.kind) ? raw.kind : "graphic",
    tint: /^#[0-9a-f]{6}$/i.test(raw.tint) ? raw.tint : "#a9ebed",
    isStructural: false,
    mediaId: raw.mediaId || null,
    format: raw.format || "image/png",
    blob: raw.blob || null,
    src: normalizeGraphicSource(raw.src),
    naturalWidth: Number(raw.naturalWidth) || 240,
    naturalHeight: Number(raw.naturalHeight) || 240,
    aspectRatio,
    x,
    y,
    widthPct,
    opacity,
    zIndex,
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    initialDefaults: raw.initialDefaults || { x, y, widthPct: 12, opacity: 100 },
    deviceOverrides: {
      tablet: normOverride(rawOverrides.tablet, x, y, Math.min(45, round1(widthPct * 1.15))),
      mobile: normOverride(rawOverrides.mobile, 50, 22, Math.min(50, round1(widthPct * 1.35))),
    },
  };
}

export function resolveLayerForDevice(layer, device = "desktop") {
  const norm = normalizeGraphicLayer(layer);
  if (!norm.visible) {
    return { ...norm, effectiveVisible: false };
  }
  if ((device === "tablet" || device === "mobile") && norm.deviceOverrides?.[device]?.enabled) {
    const ov = norm.deviceOverrides[device];
    return {
      ...norm,
      x: ov.x,
      y: ov.y,
      widthPct: ov.widthPct,
      effectiveVisible: Boolean(ov.visible),
    };
  }
  return { ...norm, effectiveVisible: true };
}

export function copyDesktopConfigToDevice(layer, targetDevice) {
  if (targetDevice !== "tablet" && targetDevice !== "mobile") return layer;
  const norm = normalizeGraphicLayer(layer);
  norm.deviceOverrides[targetDevice] = {
    enabled: true,
    x: norm.x,
    y: norm.y,
    widthPct: norm.widthPct,
    visible: norm.visible,
  };
  return normalizeGraphicLayer(norm);
}

/**
 * Adaptador unificado (LSP) que expone un contrato homogéneo para capas estructurales y decorativas.
 */
export function createLayerDescriptor(draft, layerId, { alignment = "left", device = "desktop" } = {}) {
  if (!draft || !layerId) return null;

  if (isStructuralLayerId(layerId)) {
    const index = STRUCTURAL_LAYER_IDS.indexOf(layerId);
    const ensureMap = () => {
      if (!draft.contentLayers || typeof draft.contentLayers !== "object") {
        draft.contentLayers = normalizeContentLayers(null, alignment);
      }
      if (!draft.contentLayers[layerId]) {
        draft.contentLayers[layerId] = normalizeSingleStructuralLayer(layerId, {}, alignment, index);
      }
      return draft.contentLayers;
    };
    const raw = ensureMap()[layerId];
    return {
      id: layerId,
      isStructural: true,
      name: raw.name || STRUCTURAL_LAYER_META[layerId]?.name || layerId,
      kind: raw.kind || STRUCTURAL_LAYER_META[layerId]?.kind || "text",
      raw,
      resolve(targetDevice = device) {
        return resolveStructuralLayerForDevice(ensureMap()[layerId], alignment, targetDevice, index);
      },
      update(patch, targetDevice = device) {
        const map = ensureMap();
        const current = map[layerId];
        if (targetDevice === "desktop") {
          const updated = { ...current, ...patch, customized: true };
          if (patch.widthPct !== undefined) updated.sizeCustomized = true;
          if (patch.textAlign !== undefined) updated.alignmentCustomized = true;
          map[layerId] = normalizeSingleStructuralLayer(layerId, updated, alignment, index);
        } else if (targetDevice === "tablet" || targetDevice === "mobile") {
          const prevOv = current.deviceOverrides?.[targetDevice] || {};
          const nextOv = { ...prevOv, ...patch, enabled: true };
          if (patch.widthPct !== undefined) nextOv.sizeCustomized = true;
          if (patch.textAlign !== undefined) nextOv.alignmentCustomized = true;
          map[layerId] = normalizeSingleStructuralLayer(
            layerId,
            {
              ...current,
              deviceOverrides: { ...current.deviceOverrides, [targetDevice]: nextOv },
            },
            alignment,
            index
          );
        }
        return map[layerId];
      },
      copyFromDesktop(targetDevice) {
        const map = ensureMap();
        map[layerId] = copyStructuralDesktopToDevice(map[layerId], alignment, targetDevice);
        return map[layerId];
      },
      reset() {
        const map = ensureMap();
        map[layerId] = resetStructuralLayer(layerId, alignment);
        return map[layerId];
      },
    };
  }

  const layers = Array.isArray(draft.graphicLayers) ? draft.graphicLayers : [];
  const layerIndex = layers.findIndex((item) => item.id === layerId);
  if (layerIndex < 0) return null;
  const raw = layers[layerIndex];

  return {
    id: layerId,
    isStructural: false,
    name: raw.name || `Elemento ${layerIndex + 1}`,
    kind: raw.kind || "graphic",
    raw,
    resolve(targetDevice = device) {
      return resolveLayerForDevice(layers[layerIndex], targetDevice);
    },
    update(patch, targetDevice = device) {
      const current = layers[layerIndex];
      if (targetDevice === "desktop") {
        layers[layerIndex] = normalizeGraphicLayer({ ...current, ...patch }, layerIndex);
      } else if (targetDevice === "tablet" || targetDevice === "mobile") {
        const prevOv = current.deviceOverrides?.[targetDevice] || {};
        layers[layerIndex] = normalizeGraphicLayer(
          {
            ...current,
            deviceOverrides: {
              ...current.deviceOverrides,
              [targetDevice]: { ...prevOv, ...patch, enabled: true },
            },
          },
          layerIndex
        );
      }
      return layers[layerIndex];
    },
    copyFromDesktop(targetDevice) {
      layers[layerIndex] = copyDesktopConfigToDevice(layers[layerIndex], targetDevice);
      return layers[layerIndex];
    },
    reset() {
      const current = layers[layerIndex];
      const def = current.initialDefaults || { x: 82, y: 24, widthPct: 12, opacity: 100 };
      layers[layerIndex] = normalizeGraphicLayer({ ...current, ...def, visible: true }, layerIndex);
      return layers[layerIndex];
    },
  };
}

export function getProtectedCompositionZones(alignment = "left", device = "desktop") {
  const headerZone = { id: "header", label: "Cabecera institucional", xMin: 0, xMax: 100, yMin: 0, yMax: 13 };
  const controlsZone = { id: "controls", label: "Indicadores y controles del carrusel", xMin: 0, xMax: 100, yMin: 86, yMax: 100 };
  const arrowsZoneLeft = { id: "arrows-left", label: "Flecha de navegación izquierda", xMin: 0, xMax: 6, yMin: 40, yMax: 60 };
  const arrowsZoneRight = { id: "arrows-right", label: "Flecha de navegación derecha", xMin: 94, xMax: 100, yMin: 40, yMax: 60 };

  let textZone;
  let buttonZone;
  if (device === "mobile") {
    textZone = { id: "text", label: "Zona recomendada de textos (Móvil)", xMin: 8, xMax: 92, yMin: 44, yMax: 75 };
    buttonZone = { id: "buttons", label: "Zona recomendada de botones (Móvil)", xMin: 14, xMax: 86, yMin: 75, yMax: 88 };
  } else if (alignment === "right") {
    textZone = { id: "text", label: "Zona recomendada de textos (Derecha)", xMin: 46, xMax: 93, yMin: 18, yMax: 68 };
    buttonZone = { id: "buttons", label: "Zona recomendada de botones (Derecha)", xMin: 52, xMax: 93, yMin: 68, yMax: 84 };
  } else if (alignment === "center") {
    textZone = { id: "text", label: "Zona recomendada de textos (Centro)", xMin: 20, xMax: 80, yMin: 18, yMax: 68 };
    buttonZone = { id: "buttons", label: "Zona recomendada de botones (Centro)", xMin: 30, xMax: 70, yMin: 68, yMax: 84 };
  } else {
    textZone = { id: "text", label: "Zona recomendada de textos (Izquierda)", xMin: 6, xMax: 54, yMin: 18, yMax: 68 };
    buttonZone = { id: "buttons", label: "Zona recomendada de botones (Izquierda)", xMin: 6, xMax: 48, yMin: 68, yMax: 84 };
  }

  return [headerZone, textZone, buttonZone, controlsZone, arrowsZoneLeft, arrowsZoneRight];
}

function boxesOverlap(a, b) {
  return a.xMin < b.xMax && a.xMax > b.xMin && a.yMin < b.yMax && a.yMax > b.yMin;
}

export function detectLayerInterferences(layers = [], alignment = "left", device = "desktop", contentLayers = null) {
  const warnings = [];
  const zones = getProtectedCompositionZones(alignment, device);
  const headerZone = zones.find((z) => z.id === "header");
  const controlsZone = zones.find((z) => z.id === "controls");
  const arrowLeft = zones.find((z) => z.id === "arrows-left");
  const arrowRight = zones.find((z) => z.id === "arrows-right");
  const containerRatio = device === "mobile" ? 9 / 16 : device === "tablet" ? 3 / 4 : 16 / 9;

  const normContent = normalizeContentLayers(contentLayers, alignment);
  const resolvedStructural = {};
  STRUCTURAL_LAYER_IDS.forEach((id, idx) => {
    const res = resolveStructuralLayerForDevice(normContent[id], alignment, device, idx);
    const meta = STRUCTURAL_LAYER_META[id];
    const halfW = res.widthPct * 0.5;
    const halfH = (meta?.estimatedHeightPct || 10) * 0.5;
    resolvedStructural[id] = {
      ...res,
      box: { xMin: res.x - halfW, xMax: res.x + halfW, yMin: res.y - halfH, yMax: res.y + halfH },
    };
  });

  if (hasCustomStructuralLayout(contentLayers, device)) {
    for (const id of ["category", "titleLine1", "titleLine2", "description"]) {
      const s = resolvedStructural[id];
      if (!s?.effectiveVisible) continue;
      if (s.box.xMin < 3 || s.box.xMax > 97 || s.box.yMin < 10 || s.box.yMax > 92) {
        warnings.push(`«${s.name}» sobresale del área segura visible.`);
      }
      if (headerZone && s.box.yMin < headerZone.yMax) {
        warnings.push(`«${s.name}» invade la cabecera institucional.`);
      }
    }

    const desc = resolvedStructural.description;
    for (const btnId of ["primaryButton", "secondaryButton"]) {
      const btn = resolvedStructural[btnId];
      if (!btn?.effectiveVisible) continue;

      if (btn.box.xMin < 4 || btn.box.xMax > 96 || btn.box.yMin < 12 || btn.box.yMax > 92) {
        warnings.push(`«${btn.name}» queda fuera del margen seguro del banner.`);
      }
      if (
        (controlsZone && boxesOverlap(btn.box, controlsZone)) ||
        (arrowLeft && boxesOverlap(btn.box, arrowLeft)) ||
        (arrowRight && boxesOverlap(btn.box, arrowRight))
      ) {
        warnings.push(`«${btn.name}» invade la zona de flechas o indicadores del carrusel.`);
      }
      if (desc?.effectiveVisible && boxesOverlap(desc.box, btn.box)) {
        warnings.push(`La descripción colisiona visualmente con «${btn.name}».`);
      }
    }
  }

  const title1Box = resolvedStructural.titleLine1?.box;
  const title2Box = resolvedStructural.titleLine2?.box;
  const descBox = resolvedStructural.description?.box;
  const btn1Box = resolvedStructural.primaryButton?.box;
  const btn2Box = resolvedStructural.secondaryButton?.box;

  for (const rawLayer of Array.isArray(layers) ? layers : []) {
    const l = resolveLayerForDevice(rawLayer, device);
    if (!l.effectiveVisible) continue;
    const halfW = l.widthPct * 0.5;
    const heightPct = (l.widthPct * containerRatio) / Math.max(0.2, l.aspectRatio);
    const halfH = heightPct * 0.5;

    const lBox = { xMin: l.x - halfW, xMax: l.x + halfW, yMin: l.y - halfH, yMax: l.y + halfH };

    if (lBox.xMin < 2 || lBox.xMax > 98 || lBox.yMin < 2 || lBox.yMax > 98) {
      warnings.push(`«${l.name}» sobresale de los bordes del área visible.`);
    }

    if (
      (title1Box && resolvedStructural.titleLine1.effectiveVisible && boxesOverlap(lBox, title1Box)) ||
      (title2Box && resolvedStructural.titleLine2.effectiveVisible && boxesOverlap(lBox, title2Box))
    ) {
      warnings.push(`«${l.name}» cubre el título del banner.`);
    } else if (descBox && resolvedStructural.description.effectiveVisible && boxesOverlap(lBox, descBox)) {
      warnings.push(`«${l.name}» invade la descripción del banner.`);
    }

    if (
      (btn1Box && resolvedStructural.primaryButton.effectiveVisible && boxesOverlap(lBox, btn1Box)) ||
      (btn2Box && resolvedStructural.secondaryButton.effectiveVisible && boxesOverlap(lBox, btn2Box))
    ) {
      warnings.push(`«${l.name}» cubre los botones de acción.`);
    }

    if (headerZone && boxesOverlap(lBox, headerZone)) {
      warnings.push(`«${l.name}» interfiere con la cabecera institucional.`);
    }

    if (
      (controlsZone && boxesOverlap(lBox, controlsZone)) ||
      (arrowLeft && boxesOverlap(lBox, arrowLeft)) ||
      (arrowRight && boxesOverlap(lBox, arrowRight))
    ) {
      warnings.push(`«${l.name}» se superpone a indicadores o flechas del carrusel.`);
    }
  }

  return [...new Set(warnings)];
}

export function computeMagneticSnap(
  x,
  y,
  widthPct,
  aspectRatio,
  otherLayers = [],
  { enabled = true, threshold = 1.8, device = "desktop" } = {}
) {
  if (!enabled) {
    return { x: round1(x), y: round1(y), snappedX: null, snappedY: null };
  }

  const snapTargetsX = [10, 18, 29, 33.3, 50, 66.7, 71, 82, 90];
  const snapTargetsY = [18, 23, 24, 33.3, 36, 49, 50, 62, 66.7, 76, 82];

  for (const other of otherLayers) {
    if (other.isStructural) {
      if (other.effectiveVisible !== false && Number.isFinite(other.x) && Number.isFinite(other.y)) {
        snapTargetsX.push(other.x);
        snapTargetsY.push(other.y);
      }
    } else {
      const res = resolveLayerForDevice(other, device);
      if (res.effectiveVisible) {
        snapTargetsX.push(res.x);
        snapTargetsY.push(res.y);
      }
    }
  }

  let bestX = x;
  let snappedX = null;
  let minDx = threshold;
  for (const tx of snapTargetsX) {
    const d = Math.abs(x - tx);
    if (d <= minDx) {
      minDx = d;
      bestX = tx;
      snappedX = tx;
    }
  }

  let bestY = y;
  let snappedY = null;
  let minDy = threshold;
  for (const ty of snapTargetsY) {
    const d = Math.abs(y - ty);
    if (d <= minDy) {
      minDy = d;
      bestY = ty;
      snappedY = ty;
    }
  }

  return { x: round1(bestX), y: round1(bestY), snappedX, snappedY };
}

export class LayerHistoryManager {
  constructor(maxDepth = 50) {
    this.maxDepth = maxDepth;
    this.undoStack = [];
    this.redoStack = [];
  }

  cloneGraphicLayers(layers = []) {
    return (Array.isArray(layers) ? layers : []).map((l) => ({
      ...l,
      initialDefaults: l.initialDefaults ? { ...l.initialDefaults } : undefined,
      deviceOverrides: {
        tablet: { ...(l.deviceOverrides?.tablet || {}) },
        mobile: { ...(l.deviceOverrides?.mobile || {}) },
      },
    }));
  }

  cloneContentLayers(contentLayers = null) {
    if (!contentLayers || typeof contentLayers !== "object") return null;
    const copy = {};
    for (const id of STRUCTURAL_LAYER_IDS) {
      if (contentLayers[id]) {
        copy[id] = {
          ...contentLayers[id],
          deviceOverrides: {
            tablet: { ...(contentLayers[id].deviceOverrides?.tablet || {}) },
            mobile: { ...(contentLayers[id].deviceOverrides?.mobile || {}) },
          },
        };
      }
    }
    return copy;
  }

  serializeSnapshot(snap) {
    return JSON.stringify({
      g: (snap.graphicLayers || []).map((p) => ({ ...p, blob: null })),
      c: snap.contentLayers || null,
      scene: snap.scene?.cinematic ?? null,
      videoRevision: snap.scene?.videoRevision ?? null,
    });
  }

  record(graphicLayers = [], selectedLayerId = null, contentLayers = null, scene = null) {
    const snapshot = {
      graphicLayers: this.cloneGraphicLayers(graphicLayers),
      contentLayers: this.cloneContentLayers(contentLayers),
      selectedLayerId,
      scene: scene ? { ...scene, cinematic: structuredClone(scene.cinematic) } : null,
    };
    const prev = this.undoStack[this.undoStack.length - 1];
    if (prev && this.serializeSnapshot(prev) === this.serializeSnapshot(snapshot)) {
      return;
    }
    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.maxDepth) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  canUndo() {
    return this.undoStack.length > 1;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  undo() {
    if (!this.canUndo()) return null;
    const current = this.undoStack.pop();
    this.redoStack.push(current);
    const target = this.undoStack[this.undoStack.length - 1];
    const clonedGraphic = this.cloneGraphicLayers(target.graphicLayers);
    clonedGraphic.graphicLayers = clonedGraphic;
    clonedGraphic.contentLayers = this.cloneContentLayers(target.contentLayers);
    clonedGraphic.selectedLayerId = target.selectedLayerId;
    clonedGraphic.scene = target.scene ? { ...target.scene, cinematic: structuredClone(target.scene.cinematic) } : null;
    return clonedGraphic;
  }

  redo() {
    if (!this.canRedo()) return null;
    const next = this.redoStack.pop();
    this.undoStack.push(next);
    const clonedGraphic = this.cloneGraphicLayers(next.graphicLayers);
    clonedGraphic.graphicLayers = clonedGraphic;
    clonedGraphic.contentLayers = this.cloneContentLayers(next.contentLayers);
    clonedGraphic.selectedLayerId = next.selectedLayerId;
    clonedGraphic.scene = next.scene ? { ...next.scene, cinematic: structuredClone(next.scene.cinematic) } : null;
    return clonedGraphic;
  }

  reset(initialGraphicLayers = [], selectedLayerId = null, initialContentLayers = null, scene = null) {
    this.undoStack = [
      {
        graphicLayers: this.cloneGraphicLayers(initialGraphicLayers),
        contentLayers: this.cloneContentLayers(initialContentLayers),
        selectedLayerId,
        scene: scene ? { ...scene, cinematic: structuredClone(scene.cinematic) } : null,
      },
    ];
    this.redoStack = [];
  }
}
