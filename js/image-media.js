const SVG_NS = "http://www.w3.org/2000/svg";
const SVG_TYPE = "image/svg+xml";
const elements = new Set("svg g path rect circle ellipse line polyline polygon defs linearGradient radialGradient stop clipPath title desc".split(" "));
const attributes = new Set(("id viewBox width height preserveAspectRatio version x y x1 x2 y1 y2 cx cy r rx ry fx fy fr " +
  "d points transform fill fill-rule fill-opacity stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin " +
  "stroke-miterlimit stroke-dasharray stroke-dashoffset opacity clip-path clip-rule clipPathUnits " +
  "gradientUnits gradientTransform spreadMethod offset stop-color stop-opacity").split(" "));
const localPaint = /^url\(#[\w.-]+\)$/;
const svgLimits = { bytes: 16 * 1024 ** 2, coordinates: 3_500_000, work: 80_000 };
const publicationBudget = 24000;
const pathArity = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const numberSource = String.raw`[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?`;
const svgNumber = new RegExp(numberSource, "gi");
const pathToken = new RegExp(String.raw`[\s,]*([a-z]|${numberSource})`, "iy");
const arcFlag = /[\s,]*([01])/y;

function svgError(kind, message) {
  return Object.assign(new Error(message), { code: "svg-" + kind });
}

function svgWork({ bytes, elements, coordinates = 0 }) {
  return elements + Math.ceil(coordinates / 64) + Math.ceil(bytes / 512);
}

function pathGeometry(path, coordinatesOnly) {
  let index = 0;
  let command;
  let arity = 0;
  let group = 0;
  let coordinates = 0;
  let previous = "";
  let compact = "";
  if (!path.trim() && coordinatesOnly) return 0;
  while (index < path.length) {
    pathToken.lastIndex = index;
    let token = pathToken.exec(path);
    if (!token) {
      if (!path.slice(index).trim()) break;
      throw svgError("invalid", "El SVG contiene un trazado con sintaxis no válida.");
    }
    if (!command && !/^[Mm]$/.test(token[1])) {
      throw svgError("invalid", "El SVG contiene un trazado sin punto de inicio.");
    }
    if (/^[a-z]$/i.test(token[1])) {
      const next = pathArity[token[1].toUpperCase()];
      if (next === undefined || (arity && (!group || group % arity))) {
        throw svgError("invalid", "El SVG contiene un comando de trazado incompleto o no válido.");
      }
      command = token[1].toUpperCase();
      arity = next;
      group = 0;
      previous = "";
      if (!coordinatesOnly) compact += token[1];
      index = pathToken.lastIndex;
      continue;
    }
    if (!arity) throw svgError("invalid", "El SVG contiene coordenadas fuera de un comando de trazado.");
    const flag = command === "A" && [3, 4].includes(group % arity);
    if (flag) {
      arcFlag.lastIndex = index;
      token = arcFlag.exec(path);
      if (!token) throw svgError("invalid", "El SVG contiene un indicador de arco no válido.");
    }
    const raw = token[1];
    const value = Number(raw);
    if (!Number.isFinite(value)) throw svgError("invalid", "El SVG contiene coordenadas no válidas.");
    if (!coordinatesOnly) {
      // Arc flags and their adjacent coordinates keep the author's own spacing.
      if (command === "A") return path;
      const text = String(Number(value.toFixed(2))).replace(/^(-?)0\./, "$1.");
      if (previous && !text.startsWith("-") && !(text.startsWith(".") && previous.includes("."))) compact += " ";
      compact += text;
      previous = text;
    }
    group++;
    coordinates++;
    index = flag ? arcFlag.lastIndex : pathToken.lastIndex;
  }
  if (!coordinates || (arity && (!group || group % arity))) {
    throw svgError("invalid", "El SVG contiene un trazado incompleto.");
  }
  return coordinatesOnly ? coordinates : compact;
}

export function isSvg(file) {
  return file.type === SVG_TYPE || /\.svg$/i.test(file.name ?? "");
}

export function svgMetricsText(metrics) {
  const format = number => number.toLocaleString("es-BO");
  return `${format(metrics.bytes / 1024 ** 2)} MiB · ${format(metrics.elements)} elementos · ${format(metrics.paths)} trazados · ${format(metrics.coordinates)} valores geométricos`;
}

export async function sanitizeSvg(file, { viewport, traced = false, optimize = false } = {}) {
  if (file.size > svgLimits.bytes) {
    throw svgError("capacity", "El SVG supera los 16 MiB que se pueden analizar en el navegador.");
  }
  const text = await file.text();
  if (/<!\s*(?:doctype|entity)\b/i.test(text)) {
    throw svgError("unsafe", "SVG bloqueado por seguridad: contiene declaraciones XML no permitidas.");
  }
  const xml = new DOMParser().parseFromString(text, SVG_TYPE);
  const root = xml.documentElement;
  if (xml.querySelector("parsererror") || root.localName !== "svg" || root.namespaceURI !== SVG_NS) {
    throw svgError("invalid", "El documento SVG no es válido.");
  }
  const walker = xml.createTreeWalker(xml, NodeFilter.SHOW_PROCESSING_INSTRUCTION);
  if (walker.nextNode()) {
    throw svgError("unsafe", "SVG bloqueado por seguridad: contiene instrucciones XML no permitidas.");
  }
  const descendants = root.querySelectorAll("*");
  const elementCount = descendants.length + 1;
  if (svgWork({ bytes: file.size, elements: elementCount }) > svgLimits.work) {
    throw svgError("capacity", "El peso y la estructura del SVG superan el límite de análisis del navegador.");
  }
  const nodes = [root, ...descendants];
  let coordinates = 0;
  let paths = 0;
  for (const node of nodes) {
    if (node.namespaceURI !== SVG_NS || !elements.has(node.localName)) {
      throw svgError("unsafe", "SVG bloqueado por seguridad: contiene elementos activos, externos o no permitidos.");
    }
    for (const { name, value, namespaceURI } of node.attributes) {
      if (node === root && name === "xmlns" && value === SVG_NS) continue;
      const paint = (name === "fill" || name === "stroke" || name === "clip-path") && localPaint.test(value.trim());
      if (namespaceURI || !attributes.has(name) || (!paint && /url\s*\(|[\\<>:]|@import/i.test(value))) {
        throw svgError("unsafe", "SVG bloqueado por seguridad: contiene atributos o referencias no permitidos.");
      }
      if (name === "d") coordinates += pathGeometry(value, true);
      if (name === "points") coordinates += (value.match(svgNumber) ?? []).length;
      if (coordinates > svgLimits.coordinates) {
        throw svgError("capacity", "El SVG supera los 3,5 millones de coordenadas que se pueden analizar en el navegador.");
      }
    }
    if (node.localName === "path" && node.getAttribute("d")?.trim()) paths++;
  }
  if (traced && !paths) throw svgError("invalid", "El motor no encontró trazados. Revisa que la imagen tenga contenido visible.");
  if (viewport) {
    const { width, height } = viewport;
    root.setAttribute("width", String(width));
    root.setAttribute("height", String(height));
    if (traced || !root.hasAttribute("viewBox")) root.setAttribute("viewBox", `0 0 ${width} ${height}`);
    if (traced || !root.hasAttribute("preserveAspectRatio")) root.setAttribute("preserveAspectRatio", "xMidYMid meet");
  }
  if (optimize) {
    const width = Number(root.getAttribute("width"));
    const height = Number(root.getAttribute("height"));
    const viewBox = root.getAttribute("viewBox")?.trim().split(/[ ,]+/).map(Number);
    // Only round flat, untransformed fills in a viewport expressed in source pixels.
    const roundable = width > 0 && height > 0 && viewBox?.length === 4 &&
      viewBox[2] === width && viewBox[3] === height &&
      nodes.slice(1).every(node => node.parentNode === root && node.localName === "path" &&
        [...node.attributes].every(attribute => ["d", "fill", "fill-rule"].includes(attribute.name)));
    for (const node of nodes) {
      if (["svg", "g", "defs"].includes(node.localName)) {
        for (const child of [...node.childNodes]) {
          if (child.nodeType === Node.COMMENT_NODE || (child.nodeType === Node.TEXT_NODE && !child.textContent.trim())) child.remove();
        }
      }
      if (!roundable || node === root) continue;
      const path = node.getAttribute("d");
      if (!path?.trim()) continue;
      const reduced = pathGeometry(path, false);
      if (reduced.length < path.length) node.setAttribute("d", reduced);
    }
  }
  const blob = new Blob([new XMLSerializer().serializeToString(root)], { type: SVG_TYPE });
  if (blob.size > svgLimits.bytes) throw svgError("capacity", "El SVG normalizado supera los 16 MiB.");
  const metrics = { bytes: blob.size, elements: elementCount, paths, coordinates };
  const score = svgWork(metrics);
  if (score > svgLimits.work) {
    throw svgError("capacity", "El peso y la geometría del SVG superan el límite de análisis del navegador.");
  }
  const publishable = score <= publicationBudget;
  return { blob, metrics, score, publishable, warning: score > 9000 || metrics.bytes > 250 * 1024 };
}

export async function decodeImage(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error();
    return image;
  } catch {
    throw new Error("El navegador no pudo decodificar la imagen.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function imageSize(image, limit) {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const scale = Math.min(1, limit / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}

export function desktopWebpSize(image, maxSideLimit = 1920) {
  return imageSize(image, maxSideLimit);
}

export function tabletWebpSize(image, maxSideLimit = 1280) {
  return imageSize(image, maxSideLimit);
}

export function mobileWebpSize(image, maxSideLimit = 1080) {
  return imageSize(image, maxSideLimit);
}

const ASPECT_RATIOS = {
  "16:9": 16 / 9,
  "4:3": 4 / 3,
  "1:1": 1,
  "4:5": 4 / 5,
  "9:16": 9 / 16,
};

/**
 * Genera un lienzo preparado de forma no destructiva (el archivo original permanece intacto)
 * aplicando proporción objetivo, desplazamiento (x, y), zoom y modo (recorte o relleno institucional/ambiental).
 */
export function renderPreparedCanvas(image, prep = {}) {
  const origW = image.naturalWidth || image.width;
  const origH = image.naturalHeight || image.height;
  const origRatio = origW / origH;
  const ratioKey = prep.ratio || "original";
  const targetRatio = ASPECT_RATIOS[ratioKey] || origRatio;
  const mode = prep.mode || "crop";
  const xPct = Number.isFinite(prep.x) ? Math.min(100, Math.max(0, prep.x)) / 100 : 0.5;
  const yPct = Number.isFinite(prep.y) ? Math.min(100, Math.max(0, prep.y)) / 100 : 0.5;
  const zoom = Number.isFinite(prep.zoom) ? Math.min(2.5, Math.max(1, prep.zoom)) : 1;

  const isUnchanged =
    !prep.enabled ||
    (ratioKey === "original" && Math.abs(zoom - 1) < 0.005 && Math.abs(xPct - 0.5) < 0.005 && Math.abs(yPct - 0.5) < 0.005);

  if (isUnchanged) {
    return image;
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (mode === "pad-institutional" || mode === "pad-ambient") {
    // El lienzo envuelve la imagen completa con la proporción objetivo sin recortar ni ampliar
    let outW = origW;
    let outH = origH;
    if (origRatio > targetRatio) {
      outH = Math.round(origW / targetRatio);
    } else if (origRatio < targetRatio) {
      outW = Math.round(origH * targetRatio);
    }
    const capScale = Math.min(1, 2560 / Math.max(outW, outH));
    outW = Math.max(1, Math.round(outW * capScale));
    outH = Math.max(1, Math.round(outH * capScale));
    canvas.width = outW;
    canvas.height = outH;

    // 1. Fondo institucional o ambiental
    const grad = ctx.createLinearGradient(0, 0, outW, outH);
    const palette = getComputedStyle(document.documentElement);
    grad.addColorStop(0, palette.getPropertyValue("--fft-obsidian").trim() || "#080d10");
    grad.addColorStop(0.58, palette.getPropertyValue("--brand-dark").trim() || "#10171a");
    grad.addColorStop(1, palette.getPropertyValue("--fft-petrol").trim() || "#12575c");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);

    if (mode === "pad-ambient") {
      ctx.save();
      const coverScale = Math.max(outW / origW, outH / origH) * 1.08;
      const ambW = origW * coverScale;
      const ambH = origH * coverScale;
      const ambX = (outW - ambW) * 0.5;
      const ambY = (outH - ambH) * 0.5;
      if ("filter" in ctx) {
        ctx.filter = "blur(22px) brightness(0.62) saturate(0.88)";
      }
      ctx.drawImage(image, ambX, ambY, ambW, ambH);
      ctx.restore();
      ctx.fillStyle = "rgba(10, 19, 38, 0.34)";
      ctx.fillRect(0, 0, outW, outH);
    }

    // 2. Imagen principal completa contenida y desplazable según xPct, yPct y zoom
    const fitScale = Math.min(outW / origW, outH / origH) * (1 / zoom);
    const drawW = Math.round(origW * fitScale);
    const drawH = Math.round(origH * fitScale);
    const slackX = outW - drawW;
    const slackY = outH - drawH;
    const drawX = Math.round(slackX * xPct);
    const drawY = Math.round(slackY * yPct);
    ctx.drawImage(image, drawX, drawY, drawW, drawH);
  } else {
    // Modo 'crop' (Recorte proporcional opcional sin ampliar píxeles originales)
    let cropW = origW;
    let cropH = origH;
    if (origRatio > targetRatio) {
      cropW = Math.round(origH * targetRatio);
    } else if (origRatio < targetRatio) {
      cropH = Math.round(origW / targetRatio);
    }
    canvas.width = Math.max(1, cropW);
    canvas.height = Math.max(1, cropH);

    const srcW = cropW / zoom;
    const srcH = cropH / zoom;
    const maxSrcX = Math.max(0, origW - srcW);
    const maxSrcY = Math.max(0, origH - srcH);
    const srcX = maxSrcX * xPct;
    const srcY = maxSrcY * yPct;

    ctx.drawImage(image, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);
  }

  canvas.naturalWidth = canvas.width;
  canvas.naturalHeight = canvas.height;
  return canvas;
}

export function imageCanvasAtSize(image, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function imageCanvas(image, limit) {
  const { width, height } = imageSize(image, limit);
  return imageCanvasAtSize(image, width, height);
}

export function encodeCanvas(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === type) resolve(blob);
      else reject(new Error("El navegador no pudo exportar el formato seleccionado."));
    }, type, quality);
  });
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) {
    crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

/**
 * Genera un archivo ZIP estándar (PKZIP STORE, sin dependencias externas)
 * a partir de una lista de entradas { name: string, blob: Blob }.
 */
export async function createZipBlob(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = new Uint8Array(await entry.blob.arrayBuffer());
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: "application/zip" });
}
