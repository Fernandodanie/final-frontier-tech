/**
 * Motor Modular de Capas y Editor Visual Interactivo — FASE 7.5 y FASE 7.6
 * Tech Landing Studio
 *
 * Responsabilidades:
 * 1. Capas decorativas adicionales (`graphicLayers`): logotipos, escudos e imágenes con posicionamiento
 *    inicial escalonado, 4 tiradores de redimensionamiento proporcional y overrides por dispositivo.
 * 2. Capas estructurales HTML accesibles (`contentLayers`):
 *    - `category` (Categoría / antetítulo)
 *    - `titleLine1` (Título principal)
 *    - `titleLine2` (Subtítulo / línea enfatizada)
 *    - `description` (Descripción)
 *    - `primaryButton` (Botón principal)
 *    - `secondaryButton` (Botón secundario)
 *    Los textos y botones NO se convierten en imágenes: siguen renderizándose como HTML accesible
 *    tanto en la portada pública como en la vista previa, guardando únicamente su configuración
 *    estructurada de posición, alineación, ancho relativo, separación y visibilidad por dispositivo.
 * 3. Historial en memoria (Undo / Redo) para cambios de capas decorativas y estructurales.
 * 4. Protección de composición: advertencias cuando un texto sale del área visible, un botón invade
 *    flechas o indicadores, un logotipo cubre el título, la descripción colisiona con botones o el
 *    grupo de botones queda fuera del margen seguro.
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

const clamp = (val, min, max, fallback) =>
  Number.isFinite(Number(val)) ? Math.min(max, Math.max(min, Number(val))) : fallback;

const round1 = val => Math.round(Number(val) * 10) / 10;

// Posiciones iniciales escalonadas en la zona libre para evitar superponer elementos nuevos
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
  const align = isMobile ? "center" : (alignment === "right" || alignment === "center" ? alignment : "left");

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

/**
 * Normaliza una capa estructural individual asegurando retrocompatibilidad.
 */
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

/**
 * Normaliza el mapa completo `contentLayers` de un banner. Si el banner es antiguo y no tiene
 * `contentLayers`, genera valores por defecto razonables sin alterar el flujo original (`customized: false`).
 */
export function normalizeContentLayers(rawContentLayers = null, alignment = "left") {
  const result = {};
  const source = rawContentLayers && typeof rawContentLayers === "object" ? rawContentLayers : {};
  STRUCTURAL_LAYER_IDS.forEach((id, idx) => {
    result[id] = normalizeSingleStructuralLayer(id, source[id] || {}, alignment, idx);
  });
  return result;
}

/**
 * Determina si un banner tiene alguna personalización activa en sus capas estructurales
 * para el dispositivo indicado.
 */
export function hasCustomStructuralLayout(contentLayers, device = "desktop") {
  if (!contentLayers || typeof contentLayers !== "object") return false;
  return STRUCTURAL_LAYER_IDS.some(id => {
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

/**
 * Resuelve la configuración efectiva de una capa estructural para el dispositivo indicado.
 */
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
      // Si la capa fue personalizada en escritorio y no hay override explícito de tablet, heredar la composición base de escritorio
      return {
        ...norm,
        effectiveVisible: true,
      };
    }
    // Si la capa no fue personalizada en escritorio (o en móvil sin override), usar los valores adaptativos naturales del dispositivo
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
  return {
    ...norm,
    effectiveVisible: true,
  };
}

/**
 * Copia la configuración de escritorio de una capa estructural hacia tablet o móvil.
 */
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

/**
 * Restablece una capa estructural a sus valores predeterminados según la alineación.
 */
export function resetStructuralLayer(layerId, alignment = "left") {
  return normalizeSingleStructuralLayer(layerId, { customized: false }, alignment);
}

/**
 * Crea un elemento gráfico estructurado con posición inicial libre de superposiciones.
 */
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

  const occupied = existingLayers.some(l => Math.abs((l.x || 0) - defaultX) < 5 && Math.abs((l.y || 0) - defaultY) < 5);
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
      mobile: { enabled: true, x: [80, 20, 50][idx % 3], y: 16 + Math.floor(idx / 3)*13, widthPct: 16, visible: true },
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
    return /^https?:$/.test(url.protocol) && url.pathname.startsWith("/assets/") &&
      /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i.test(url.pathname) ? source : "";
  } catch {
    return "";
  }
}

/**
 * Normaliza las coordenadas de un elemento gráfico decorativo dentro del área visible.
 */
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

/**
 * Resuelve la geometría efectiva de una capa decorativa para el dispositivo dado ('desktop', 'tablet', 'mobile').
 */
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
  return {
    ...norm,
    effectiveVisible: true,
  };
}

/**
 * Copia la posición y tamaño de escritorio de una capa decorativa hacia tablet o móvil y activa el override.
 */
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
 * Devuelve las cajas de las zonas protegidas de la composición según alineación y dispositivo.
 */
export function getProtectedCompositionZones(alignment = "left", device = "desktop") {
  const headerZone = {
    id: "header",
    label: "Cabecera institucional",
    xMin: 0,
    xMax: 100,
    yMin: 0,
    yMax: 13,
  };
  const controlsZone = {
    id: "controls",
    label: "Indicadores y controles del carrusel",
    xMin: 0,
    xMax: 100,
    yMin: 86,
    yMax: 100,
  };
  const arrowsZoneLeft = {
    id: "arrows-left",
    label: "Flecha de navegación izquierda",
    xMin: 0,
    xMax: 6,
    yMin: 40,
    yMax: 60,
  };
  const arrowsZoneRight = {
    id: "arrows-right",
    label: "Flecha de navegación derecha",
    xMin: 94,
    xMax: 100,
    yMin: 40,
    yMax: 60,
  };

  let textZone;
  let buttonZone;
  if (device === "mobile") {
    textZone = {
      id: "text",
      label: "Zona recomendada de textos (Móvil)",
      xMin: 8,
      xMax: 92,
      yMin: 44,
      yMax: 75,
    };
    buttonZone = {
      id: "buttons",
      label: "Zona recomendada de botones (Móvil)",
      xMin: 14,
      xMax: 86,
      yMin: 75,
      yMax: 88,
    };
  } else if (alignment === "right") {
    textZone = {
      id: "text",
      label: "Zona recomendada de textos (Derecha)",
      xMin: 46,
      xMax: 93,
      yMin: 18,
      yMax: 68,
    };
    buttonZone = {
      id: "buttons",
      label: "Zona recomendada de botones (Derecha)",
      xMin: 52,
      xMax: 93,
      yMin: 68,
      yMax: 84,
    };
  } else if (alignment === "center") {
    textZone = {
      id: "text",
      label: "Zona recomendada de textos (Centro)",
      xMin: 20,
      xMax: 80,
      yMin: 18,
      yMax: 68,
    };
    buttonZone = {
      id: "buttons",
      label: "Zona recomendada de botones (Centro)",
      xMin: 30,
      xMax: 70,
      yMin: 68,
      yMax: 84,
    };
  } else {
    textZone = {
      id: "text",
      label: "Zona recomendada de textos (Izquierda)",
      xMin: 6,
      xMax: 54,
      yMin: 18,
      yMax: 68,
    };
    buttonZone = {
      id: "buttons",
      label: "Zona recomendada de botones (Izquierda)",
      xMin: 6,
      xMax: 48,
      yMin: 68,
      yMax: 84,
    };
  }

  return [headerZone, textZone, buttonZone, controlsZone, arrowsZoneLeft, arrowsZoneRight];
}

function boxesOverlap(a, b) {
  return a.xMin < b.xMax && a.xMax > b.xMin && a.yMin < b.yMax && a.yMax > b.yMin;
}

/**
 * Detecta advertencias detalladas de composición tanto para capas adicionales como para
 * textos y botones estructurales:
 * - si un texto sale del área visible,
 * - si un botón invade flechas o indicadores,
 * - si un logo cubre el título,
 * - si la descripción colisiona con botones,
 * - si el grupo de botones queda fuera del margen seguro.
 */
export function detectLayerInterferences(
  layers = [],
  alignment = "left",
  device = "desktop",
  contentLayers = null
) {
  const warnings = [];
  const zones = getProtectedCompositionZones(alignment, device);
  const headerZone = zones.find(z => z.id === "header");
  const controlsZone = zones.find(z => z.id === "controls");
  const arrowLeft = zones.find(z => z.id === "arrows-left");
  const arrowRight = zones.find(z => z.id === "arrows-right");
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
      box: {
        xMin: res.x - halfW,
        xMax: res.x + halfW,
        yMin: res.y - halfH,
        yMax: res.y + halfH,
      },
    };
  });

  // 1. Validar capas estructurales (textos y botones) si están personalizadas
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

  // 2. Validar elementos gráficos adicionales (logos, escudos, imágenes)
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

    const lBox = {
      xMin: l.x - halfW,
      xMax: l.x + halfW,
      yMin: l.y - halfH,
      yMax: l.y + halfH,
    };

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

/**
 * Calcula el ajuste magnético (snapping) de una posición (x, y) respecto a ejes centrales,
 * tercios, márgenes seguros y posiciones de otros elementos visibles.
 */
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

  return {
    x: round1(bestX),
    y: round1(bestY),
    snappedX,
    snappedY,
  };
}

/**
 * Gestor de historial en memoria (Deshacer / Rehacer) para la sesión del editor visual.
 * Soporta tanto `graphicLayers` como `contentLayers`.
 */
export class LayerHistoryManager {
  constructor(maxDepth = 50) {
    this.maxDepth = maxDepth;
    this.undoStack = [];
    this.redoStack = [];
  }

  cloneGraphicLayers(layers = []) {
    return (Array.isArray(layers) ? layers : []).map(l => ({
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
      g: (snap.graphicLayers || []).map(p => ({ ...p, blob: null })),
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
    // Retrocompatibilidad: exponer como array con propiedades adjuntas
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
  hostElement._layerResizeObserver?.disconnect();
  hostElement._layerRelayout = null;
  hostElement._layerEventController?.abort();
  const eventController = new AbortController();
  hostElement._layerEventController = eventController;
  let container = hostElement.querySelector(".banner-graphic-layers");
  const layers = Array.isArray(banner?.graphicLayers) ? banner.graphicLayers : [];
  const activeInteractive = Boolean(interactive && !cleanView);
  const alignment = banner?.alignment || "left";
  const hasCustomContent = hasCustomStructuralLayout(banner?.contentLayers, device);

  // Configurar posicionamiento e interactividad de las capas estructurales HTML (textos y botones)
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

    // 1. Zonas seguras y guías de referencia cuando el editor tiene showGuides activo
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

    // 2. Líneas dinámicas de ajuste magnético (snapping)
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

  // 3. Aplicar y vincular capas estructurales HTML (Categoría, Título, Subtítulo, Descripción, Botones)
  const structural = applyStructuralHtmlLayers(hostElement, banner, {
    device,
    alignment,
    activeInteractive,
    hasCustomContent,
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

  // 4. Elementos gráficos adicionales ordenados por zIndex
  const sorted = [...layers]
    .map((l, idx) => normalizeGraphicLayer(l, idx))
    .sort((a, b) => a.zIndex - b.zIndex);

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

      const otherLayers = sorted.filter(o => o.id !== layer.id);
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

  // All coordinates use the same full banner canvas, independent of text height.
  const canvas = hostElement.closest('.cover') || hostElement;
  const layout = () => {
    if (hostElement.hidden || hostElement.hasAttribute("data-scene-transition") || !canvas.clientWidth || !canvas.clientHeight) return;
    const a = canvas.getBoundingClientRect(), b = hostElement.getBoundingClientRect();
    container.style.inset = 'auto';
    container.style.left = `${a.left - b.left}px`;
    container.style.top = `${a.top - b.top}px`;
    container.style.width = `${a.width}px`;
    container.style.height = `${a.height}px`;
    structural?.();
  };
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  observer.observe(hostElement);
  hostElement._layerResizeObserver = observer;
  hostElement._layerRelayout = layout;
  return container;
}

/**
 * Configura los nodos HTML reales del slide (`category`, `titleLine1`, `titleLine2`, `description`,
 * `primaryButton`, `secondaryButton`) para que puedan posicionarse y editarse directamente sobre el
 * lienzo en el Paso 5 sin dejar de ser HTML accesible en la portada pública.
 */
function applyStructuralHtmlLayers(slide, banner, options) {
  const {device, alignment, activeInteractive, hasCustomContent, selectedLayerId,
    container, snapLineX, snapLineY, snapEnabled, onSelectLayer, onUpdateLayer, signal} = options;
  const norm = normalizeContentLayers(banner?.contentLayers, alignment);
  slide.removeAttribute('data-custom-content-layout');
  slide.toggleAttribute('data-structured-banner', Boolean(banner?.contentLayers || activeInteractive));
  slide.toggleAttribute('data-interactive-content-layers', activeInteractive);
  const domMap = {
    category: slide.querySelector('.slide__subtitle'),
    titleLine1: slide.querySelector('.slide__title-line1'),
    titleLine2: slide.querySelector('.slide__accent'),
    description: slide.querySelector('.slide__description'),
    primaryButton: slide.querySelector('[data-action-layer="primaryButton"]'),
    secondaryButton: slide.querySelector('[data-action-layer="secondaryButton"]'),
  };
  const entries = [];
  const gap = resolveStructuralLayerForDevice(norm.primaryButton, alignment, device, 4).buttonGapRem;
  const buttons = slide.querySelector('.slide__buttons');
  if (buttons) buttons.style.setProperty('--buttons-gap', `${gap}rem`);
  for (const [idx, id] of STRUCTURAL_LAYER_IDS.entries()) {
    const el = domMap[id];
    if (!el) continue;
    el.querySelectorAll('.banner-graphic-layer__hud, .banner-graphic-layer__resize').forEach(n => n.remove());
    el.classList.remove('banner-structural-layer', 'is-selected');
    el.removeAttribute('data-layer-id');
    el.removeAttribute('data-layer-sized');
    el.removeAttribute('data-layer-align');
    el.removeAttribute('tabindex');
    for (const prop of ['--layer-x','--layer-y','--layer-width','--layer-opacity','--layer-z','--layer-align','--layer-dx','--layer-dy','--layer-size','--layer-font','--layer-scale']) el.style.removeProperty(prop);
    const res = resolveStructuralLayerForDevice(norm[id], alignment, device, idx);
    const positioned =
      device === "desktop"
        ? norm[id].customized
        : device === "tablet"
          ? Boolean(norm[id].deviceOverrides?.tablet?.enabled || norm[id].customized)
          : Boolean(norm[id].deviceOverrides?.[device]?.enabled);
    el.hidden = !res.effectiveVisible;
    if (!activeInteractive && !positioned && res.opacity === 100 && res.effectiveVisible) continue;
    el.classList.add('banner-structural-layer');
    el.dataset.layerId = id;
    el.style.setProperty('--layer-opacity', String(res.opacity / 100));
    el.style.setProperty('--layer-z', String(res.zIndex));
    const record = {el, res, positioned, hud:null};
    entries.push(record);
    if (positioned) {
      if(res.alignmentCustomized) el.dataset.layerAlign = res.textAlign;
      if (res.sizeCustomized) el.setAttribute('data-layer-sized','');
    }
    if (activeInteractive && res.effectiveVisible) {
      el.classList.toggle('is-selected', id === selectedLayerId);
      el.tabIndex = 0;
      const hud = document.createElement('span');
      hud.className = 'banner-graphic-layer__hud banner-structural-layer__hud';
      hud.setAttribute('aria-hidden','true');
      el.append(hud);
      record.hud = hud;
      for (const corner of ['nw','ne','sw','se']) {
        const handle = document.createElement('span');
        handle.className = `banner-graphic-layer__resize banner-graphic-layer__resize--${corner}`;
        handle.dataset.corner = corner;
        handle.setAttribute('aria-hidden','true');
        el.append(handle);
      }
    }
  }
  if (!container || !entries.length) return null;
  const layout = () => {
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    // Read layout without entrance transforms. They remain intact for public playback.
    const animated = [...slide.querySelectorAll('[data-enter], [data-scene-layer]')];
    const saved = animated.map(el => [el,el.style.getPropertyValue('transform'),el.style.getPropertyPriority('transform')]);
    animated.forEach(el => el.style.setProperty('transform','none','important'));
    for (const rec of entries) {
      const {el,res,positioned} = rec;
      if (el.hidden || el.closest('[hidden]')) continue;
      el.style.setProperty('--layer-dx','0px');
      el.style.setProperty('--layer-dy','0px');
      el.style.setProperty('--layer-scale','1');
      const r = el.getBoundingClientRect();
      const bx = (r.left + r.width/2 - bounds.left) / bounds.width * 100;
      const by = (r.top + r.height/2 - bounds.top) / bounds.height * 100;
      rec.baseX=bx; rec.baseY=by;
      if ((positioned || rec.live) && res.sizeCustomized && r.width) {
        el.style.setProperty('--layer-scale', String(bounds.width * res.widthPct / 100 / r.width));
      }
      if (!positioned && !rec.live) {
        res.x=round1(bx); res.y=round1(by); res.widthPct=round1(r.width/bounds.width*100);
        res.textAlign = getComputedStyle(el).textAlign === 'start' ? alignment : getComputedStyle(el).textAlign;
        if (!['left','center','right'].includes(res.textAlign)) res.textAlign=alignment;
      }
      if (positioned || rec.live) {
        el.style.setProperty('--layer-dx', `${(res.x-bx)*bounds.width/100}px`);
        el.style.setProperty('--layer-dy', `${(res.y-by)*bounds.height/100}px`);
      }
      el.style.setProperty('--layer-x', `${res.x}%`);
      el.style.setProperty('--layer-y', `${res.y}%`);
      el.style.setProperty('--layer-width', `${res.widthPct}%`);
      if (rec.hud) rec.hud.textContent=`${res.name} · X:${res.x}% Y:${res.y}% · ${res.widthPct}%`;
      el._layerGeometry={x:res.x,y:res.y,widthPct:res.widthPct,textAlign:res.textAlign,fontScale:res.fontScale||1};
    }
    for (const [el,val,priority] of saved) { if(val) el.style.setProperty('transform',val,priority); else el.style.removeProperty('transform'); }
  };
  for (const rec of entries) {
    if (!activeInteractive || !rec.hud) continue;
    const {el,res,hud}=rec;
    bindInteractiveLayerEvents({item:el,hud,container,snapLineX,snapLineY,resolvedLayer:res,
      otherLayers:entries.filter(o=>o!==rec).map(o=>o.res),device,snapEnabled,
      allowCornerResize:true,minWidthPct:3,maxWidthPct:98,
      signal,onSelectLayer,onUpdateLayer,
      paint(patch) {
        Object.assign(res,patch); rec.live=true;
        if (patch.widthPct!==undefined) {
          el.setAttribute('data-layer-sized',''); res.sizeCustomized=true;
          // Visual scaling is applied in layout() without moving other fields.
        }
        layout();
      }
    });
  }
  return layout;
}

function bindInteractiveLayerEvents({item,hud,container,snapLineX,snapLineY,resolvedLayer,otherLayers,device,
  snapEnabled,allowCornerResize=true,minWidthPct=3,maxWidthPct=45,onSelectLayer,onUpdateLayer,signal,paint}) {
  let drag=null;
  const opts={signal};
  const select=()=>{
    const slide=item.closest('.slide');
    slide?.querySelectorAll('[data-layer-id].is-selected').forEach(el=>el.classList.remove('is-selected'));
    item.classList.add('is-selected');
    onSelectLayer?.(resolvedLayer.id);
  };
  const draw=patch=>{
    Object.assign(resolvedLayer,patch);
    if(paint) paint(patch);
    else {
      for(const [key,prop] of [['x','--layer-x'],['y','--layer-y'],['widthPct','--layer-width']]) {
        if(patch[key]!==undefined) item.style.setProperty(prop,`${patch[key]}%`);
      }
      if(hud) hud.textContent=`${resolvedLayer.name} · X:${resolvedLayer.x}% Y:${resolvedLayer.y}% · ${resolvedLayer.widthPct}%`;
    }
  };
  item.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0) return;
    event.preventDefault(); event.stopPropagation();
    if(!item.classList.contains('is-selected')) select();
    const bounds=container.getBoundingClientRect(), r=item.getBoundingClientRect();
    if(!bounds.width||!bounds.height) return;
    const corner=allowCornerResize?event.target.dataset?.corner:null;
    drag={id:event.pointerId,corner,startX:event.clientX,startY:event.clientY,
      x:resolvedLayer.x,y:resolvedLayer.y,w:resolvedLayer.widthPct,font:resolvedLayer.fontScale||1,
      bw:bounds.width,bh:bounds.height,iw:r.width,ih:r.height,patch:null};
    try{item.setPointerCapture(event.pointerId)}catch{}
  },opts);
  item.addEventListener('pointermove',event=>{
    if(!drag || event.pointerId!==drag.id) return;
    event.preventDefault(); event.stopPropagation();
    const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
    if(!drag.patch && Math.hypot(dx,dy)<2) return;
    let patch;
    if(drag.corner){
      const sx=drag.corner.endsWith('w')?-1:1, sy=drag.corner.startsWith('n')?-1:1;
      // Project the gesture onto the original corner diagonal; center stays fixed.
      const dw=2*(dx*sx*drag.iw+dy*sy*drag.ih)/(drag.iw**2+drag.ih**2)*drag.w;
      const w=round1(clamp(drag.w+dw,minWidthPct,maxWidthPct,drag.w));
      patch={widthPct:w};
      if(resolvedLayer.isStructural) patch.fontScale=clamp(drag.font*w/Math.max(1,drag.w),.65,1.5,1);
    } else {
      const halfW=Math.min(48,drag.iw/drag.bw*50),halfH=Math.min(45,drag.ih/drag.bh*50);
      const minX=Math.min(drag.x,Math.max(4,halfW)),maxX=Math.max(drag.x,Math.min(96,100-halfW));
      const minY=Math.min(drag.y,Math.max(6,halfH)),maxY=Math.max(drag.y,Math.min(94,100-halfH));
      const x=clamp(drag.x+dx/drag.bw*100,minX,maxX,drag.x), y=clamp(drag.y+dy/drag.bh*100,minY,maxY,drag.y);
      const snap=computeMagneticSnap(x,y,drag.w,resolvedLayer.aspectRatio||1,otherLayers,{enabled:snapEnabled&&!event.altKey,device,threshold:.8});
      patch={x:round1(clamp(snap.x,minX,maxX,x)),y:round1(clamp(snap.y,minY,maxY,y))};
      if(snapLineX){snapLineX.hidden=snap.snappedX===null; if(!snapLineX.hidden)snapLineX.style.left=`${snap.snappedX}%`;}
      if(snapLineY){snapLineY.hidden=snap.snappedY===null; if(!snapLineY.hidden)snapLineY.style.top=`${snap.snappedY}%`;}
    }
    drag.patch=patch; draw(patch);
    onUpdateLayer?.(resolvedLayer.id,patch,false);
  },opts);
  const finish=event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const patch=drag.patch;drag=null;
    if(snapLineX)snapLineX.hidden=true;if(snapLineY)snapLineY.hidden=true;
    if(patch)onUpdateLayer?.(resolvedLayer.id,patch,true);
  };
  item.addEventListener('pointerup',finish,opts);
  item.addEventListener('pointercancel',finish,opts);
  item.addEventListener('lostpointercapture',finish,opts);
  item.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()}, {...opts,capture:true});
  item.addEventListener('keydown',event=>{
    const step=event.shiftKey?2:.5;
    const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
    if(!delta)return;event.preventDefault();event.stopPropagation();
    const patch={x:round1(clamp(resolvedLayer.x+delta[0],4,96,resolvedLayer.x)),y:round1(clamp(resolvedLayer.y+delta[1],6,94,resolvedLayer.y))};
    draw(patch);onUpdateLayer?.(resolvedLayer.id,patch,true);
  },opts);
}
