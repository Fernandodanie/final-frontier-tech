import { saveMediaItem } from "./banners.repository.js";
import { setupImageComparison } from "./image-comparison.js";
import {
  createZipBlob,
  decodeImage,
  desktopWebpSize,
  encodeCanvas,
  imageCanvas,
  imageCanvasAtSize,
  imageSize,
  isSvg,
  mobileWebpSize,
  renderPreparedCanvas,
  sanitizeSvg,
  tabletWebpSize,
} from "./image-media.js";

const MiB = 1024 ** 2;
const maxSide = 2560;
const maxPixels = 4_000_000;
const base = {
  preset: "poster",
  hierarchical: "stacked",
  mode: "spline",
  colorPrecision: 8,
  filterSpeckle: 1,
  layerDifference: 12,
  pathPrecision: 3,
  maxColors: null,
  simplify: null,
  lengthThreshold: 3,
  optimize: 1,
};
const presets = {
  logo: { ...base, mode: "polygon" },
  illustration: { ...base, layerDifference: 5 },
  poster: { ...base, mode: "pixel", layerDifference: 8, filterSpeckle: 0, lengthThreshold: 2, optimize: 2 },
  photo: { ...base, preset: "photo", layerDifference: 4, lengthThreshold: 4 },
};
const engineFields = {
  "color-precision": "colorPrecision",
  colors: "maxColors",
  speckle: "filterSpeckle",
  layer: "layerDifference",
  precision: "pathPrecision",
  simplify: "simplify",
};
const tracePhases = { segment: [0, 80], compose: [80, 12], optimize: [92, 7] };
const weight = bytes => `${(bytes / 1024).toLocaleString("es-BO", { maximumFractionDigits: 1 })} KB`;

export function createConverterVariantCard(variant, isCurrent) {
  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  const prefix = "converter-variant-card";
  const card = element("article", prefix);
  card.classList.toggle("is-comparing", isCurrent);
  card.dataset.key = variant.key;

  const thumb = element("div", prefix + "__thumb");
  if (variant.url) {
    const image = element("img");
    image.alt = `Miniatura de ${variant.name}`;
    image.src = variant.url;
    thumb.append(image);
  } else {
    thumb.append(element("span", "device-spec-info", "No disponible"));
  }

  const header = element("div", prefix + "__header");
  header.append(element("span", prefix + "__name", variant.name), element("span", prefix + "__format", variant.formatLabel));
  const specs = element("div", prefix + "__specs");
  const dimensions = element("span", "", "Dimensiones: ");
  dimensions.append(element("strong", "", variant.width ? `${variant.width} × ${variant.height} px` : "N/A"));
  const size = element("span", "", "Peso: ");
  size.append(element("strong", "", variant.blob ? weight(variant.blob.size) : "N/A"));
  specs.append(dimensions, size, element("span", prefix + "__reduction", variant.reductionText));
  if (variant.metrics) specs.append(element("span", "", `Trazados: ${variant.metrics.paths.toLocaleString("es-BO")}`));

  const compatibility = ["ok", "warn"].includes(variant.compatStatus) ? variant.compatStatus : "fallback";
  const status = element("span", `${prefix}__compat ${prefix}__compat--${compatibility}`, variant.compatLabel);
  const actions = element("div", prefix + "__actions");
  if (variant.url) {
    const compare = element("button", "btn-outline-sm", isCurrent ? "Comparando" : "Comparar con original");
    compare.type = "button";
    compare.dataset.action = "compare";
    const download = element("button", "btn-outline-sm", "Descargar");
    download.type = "button";
    download.dataset.action = "download";
    actions.append(compare, download);
  }
  card.append(thumb, header, specs, status, actions);
  return card;
}

function reductionLabel(newBytes, origBytes) {
  if (!(origBytes > 0) || !(newBytes >= 0)) return "—";
  const pct = ((origBytes - newBytes) / origBytes) * 100;
  if (pct >= 0) {
    return `${pct.toLocaleString("es-BO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} % de reducción`;
  }
  return `+${Math.abs(pct).toLocaleString("es-BO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} % respecto al original`;
}

function triggerDownload(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

function resolutionFor(image, requested) {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const longest = Math.max(width, height);
  const chosen = Math.min(longest, requested);
  const ceiling = Math.min(maxSide, Math.floor(Math.sqrt((maxPixels * longest) / Math.min(width, height))));
  let limit = Math.min(ceiling, chosen);
  let size = imageSize(image, limit);
  if (size.width * size.height > maxPixels) size = imageSize(image, --limit);
  return { ...size, limit, limited: limit < chosen };
}

export function setupImageConverter(refreshLibrary, saveSvg, onUseInBanner) {
  const get = name => document.getElementById("converter-" + name);
  const controls = Object.fromEntries(
    [
      "form",
      "drop",
      "file",
      "format",
      "preset",
      "resolution",
      "size",
      "custom-size",
      "desktop-quality-field",
      "desktop-quality",
      "tablet-quality-field",
      "tablet-quality",
      "mobile-quality-field",
      "mobile-quality",
      "resolution-info",
      "prep-box",
      "prep-enable",
      "prep-ratio",
      "prep-mode",
      "prep-x",
      "prep-x-out",
      "prep-y",
      "prep-y-out",
      "prep-zoom",
      "prep-zoom-out",
      "prep-center",
      "prep-reset",
      "prep-device",
      "prep-stage",
      "prep-canvas",
      "prep-info",
      "mode",
      ...Object.keys(engineFields),
      "advanced",
      "poster-hint",
      "vector-options",
      "run",
      "cancel",
      "download",
      "download-zip",
      "save",
      "use-banner",
      "status",
      "progress",
      "results-grid",
      "zoom",
      "original-image",
      "original-info",
      "result-image",
      "result-info",
      "effective",
      "effective-info",
    ].map(name => [name, get(name)])
  );

  const comparison = setupImageComparison(
    controls.zoom,
    [get("original-view"), get("result-view")],
    [controls["original-image"], controls["result-image"]]
  );

  let source;
  let output;
  let tracer;
  let reading = false;
  let running = false;
  let saving = false;
  let inputVersion = 0;
  let jobVersion = 0;
  let timeout;
  let prepDrag = null;

  function readPrepState() {
    if (!controls["prep-enable"]) {
      return { enabled: false, ratio: "original", mode: "crop", x: 50, y: 50, zoom: 1 };
    }
    return {
      enabled: Boolean(controls["prep-enable"].checked),
      ratio: controls["prep-ratio"]?.value || "original",
      mode: controls["prep-mode"]?.value || "crop",
      x: controls["prep-x"] ? controls["prep-x"].valueAsNumber : 50,
      y: controls["prep-y"] ? controls["prep-y"].valueAsNumber : 50,
      zoom: controls["prep-zoom"] ? controls["prep-zoom"].valueAsNumber / 100 : 1,
      device: controls["prep-device"]?.value || "desktop",
    };
  }

  function getActiveSourceImage() {
    if (!source) return null;
    const prep = readPrepState();
    if (!prep.enabled || source.vector) return source.image;
    return renderPreparedCanvas(source.image, prep);
  }

  function updatePrepPreview() {
    const prep = readPrepState();
    if (controls["prep-x-out"]) controls["prep-x-out"].value = `${prep.x}%`;
    if (controls["prep-y-out"]) controls["prep-y-out"].value = `${prep.y}%`;
    if (controls["prep-zoom-out"]) controls["prep-zoom-out"].value = `${Math.round(prep.zoom * 100)}%`;

    const canvas = controls["prep-canvas"];
    if (!canvas) return;
    if (!source) {
      canvas.hidden = true;
      if (controls["prep-info"]) {
        controls["prep-info"].textContent = "Carga una imagen para previsualizar o ajustar su encuadre opcional.";
      }
      return;
    }

    const prepared = getActiveSourceImage();
    const pw = prepared.naturalWidth || prepared.width;
    const ph = prepared.naturalHeight || prepared.height;
    const previewLimit = prep.device === "mobile" ? 360 : prep.device === "tablet" ? 520 : 680;
    const scale = Math.min(1, previewLimit / Math.max(pw, ph));
    canvas.width = Math.max(1, Math.round(pw * scale));
    canvas.height = Math.max(1, Math.round(ph * scale));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(prepared, 0, 0, canvas.width, canvas.height);
    canvas.hidden = false;

    if (controls["prep-stage"]) {
      controls["prep-stage"].dataset.device = prep.device;
    }

    if (controls["prep-info"]) {
      if (!prep.enabled) {
        controls["prep-info"].textContent =
          `Original conservado sin recorte (${source.image.naturalWidth} × ${source.image.naturalHeight} px). Activa la casilla para exportar con proporción o relleno personalizado.`;
      } else {
        const modeDesc =
          prep.mode === "pad-institutional"
            ? "Fondo de marca"
            : prep.mode === "pad-ambient"
              ? "Fondo ambiental difuminado"
              : "Recorte proporcional";
        controls["prep-info"].textContent =
          `Exportación preparada activa (${modeDesc} · Proporción ${prep.ratio} · ${pw} × ${ph} px · Vista ${prep.device}). El archivo original se conserva intacto.`;
      }
    }
  }

  function updateButtons() {
    controls.run.disabled = !source || reading || running;
    controls.cancel.disabled = !running;
    const hasOutput = Boolean(output);
    const isPkg = Boolean(output?.isPackage);
    controls.download.disabled = !hasOutput || !output.activeVariant?.url;
    controls.download.textContent = isPkg ? "Descargar variante comparada" : "Descargar resultado";
    if (controls["download-zip"]) {
      controls["download-zip"].hidden = !isPkg;
      controls["download-zip"].disabled = !isPkg || !output?.zipUrl;
    }
    controls.save.disabled = !hasOutput || saving || Boolean(output.saved);
    controls.save.textContent =
      hasOutput && !isPkg && !output.publishable ? "Opciones para publicar" : "Guardar en biblioteca";
    if (controls["use-banner"]) {
      controls["use-banner"].disabled = !hasOutput || saving;
    }
  }

  function resetResult() {
    if (output) {
      if (output.url) URL.revokeObjectURL(output.url);
      if (output.zipUrl) URL.revokeObjectURL(output.zipUrl);
      if (Array.isArray(output.variants)) {
        for (const v of output.variants) {
          if (v.url) URL.revokeObjectURL(v.url);
        }
      }
    }
    output = null;
    controls["result-image"].hidden = true;
    controls["result-image"].removeAttribute("src");
    controls["result-info"].textContent = "";
    controls.effective.hidden = true;
    controls["effective-info"].textContent = "";
    if (controls["results-grid"]) {
      controls["results-grid"].innerHTML = "";
      controls["results-grid"].hidden = true;
    }
  }

  function stopJob(message = "") {
    jobVersion++;
    tracer?.terminate();
    tracer = null;
    clearTimeout(timeout);
    running = false;
    controls.progress.hidden = true;
    if (message) controls.status.textContent = message;
    updateButtons();
  }

  async function readFile(file) {
    const version = ++inputVersion;
    stopJob();
    resetResult();
    if (source) URL.revokeObjectURL(source.url);
    source = null;
    comparison.setSource(null);
    reading = true;
    controls["original-image"].hidden = true;
    controls["original-image"].removeAttribute("src");
    controls["original-info"].textContent = "";
    controls.status.textContent = "Cargando imagen…";
    updateResolution();
    updateButtons();
    try {
      if (file.size > 20 * MiB) throw new Error("El archivo supera el límite de 20 MiB.");
      const vector = isSvg(file);
      const blob = vector ? (await sanitizeSvg(file)).blob : file;
      const image = await decodeImage(blob);
      if (version !== inputVersion) return;
      if (
        image.naturalWidth * image.naturalHeight > 32_000_000 ||
        Math.max(image.naturalWidth, image.naturalHeight) > 16384
      ) {
        throw new Error("La imagen supera el límite de entrada de 32 megapíxeles o 16 384 px por lado.");
      }
      const url = URL.createObjectURL(blob);
      source = { file, blob, image, url, vector };
      controls["original-image"].src = url;
      controls["original-image"].hidden = false;
      controls["original-info"].textContent = `${file.name} · ${image.naturalWidth} × ${image.naturalHeight} px · ${weight(file.size)}`;
      comparison.setSource(image);
      updatePrepPreview();
      updateResolution();
      controls.status.textContent = "Imagen lista para convertir.";
    } catch (error) {
      if (version === inputVersion) controls.status.textContent = error.message;
    } finally {
      if (version === inputVersion) {
        reading = false;
        updateButtons();
      }
    }
  }

  function applyPreset() {
    const preset = presets[controls.preset.value];
    controls.mode.value = preset.mode;
    for (const [field, key] of Object.entries(engineFields)) controls[field].value = preset[key] ?? "";
    controls.simplify.disabled = controls.mode.value !== "spline";
    controls["poster-hint"].hidden = controls.preset.value !== "poster";
  }

  function updateResolution() {
    const format = controls.format.value;
    const value = controls.resolution.value;
    // FASE 7.4: VTracer se ejecuta únicamente cuando se selecciona 'svg' independiente
    const isVectorFormat = format === "svg";
    const originalSvg = Boolean(source?.vector && format === "svg");
    const custom = value === "custom";
    const vectorOptions = isVectorFormat && !originalSvg;

    controls["vector-options"].hidden = !vectorOptions;
    controls["vector-options"].disabled = !vectorOptions;
    controls.resolution.disabled = originalSvg || format === "responsive";
    controls["custom-size"].hidden = !custom || originalSvg || format === "responsive";
    controls.size.disabled = !custom || originalSvg || format === "responsive";

    const showDeskQ = format === "webp" || format === "responsive";
    const showTabQ = format === "webp-tablet" || format === "responsive";
    const showMobQ = format === "webp-mobile" || format === "responsive";
    if (controls["desktop-quality-field"]) {
      controls["desktop-quality-field"].hidden = !showDeskQ;
      controls["desktop-quality"].disabled = !showDeskQ;
    }
    if (controls["tablet-quality-field"]) {
      controls["tablet-quality-field"].hidden = !showTabQ;
      controls["tablet-quality"].disabled = !showTabQ;
    }
    if (controls["mobile-quality-field"]) {
      controls["mobile-quality-field"].hidden = !showMobQ;
      controls["mobile-quality"].disabled = !showMobQ;
    }
    if (controls["prep-box"]) {
      controls["prep-box"].hidden = Boolean(source?.vector && format === "svg");
    }

    if (!source) {
      if (format === "responsive") {
        controls["resolution-info"].textContent =
          "Paquete responsive (3 archivos WebP sin SVG): Escritorio (lado mayor máx. 1920 px), Tablet (máx. 1280 px) y Móvil (máx. 1080 px).";
      } else if (format === "webp") {
        controls["resolution-info"].textContent =
          "WebP escritorio: lado mayor máximo de 1920 px conservando proporciones, sin ampliar el original.";
      } else if (format === "webp-tablet") {
        controls["resolution-info"].textContent =
          "WebP tablet: lado mayor máximo de 1280 px conservando proporciones, sin ampliar el original.";
      } else if (format === "webp-mobile") {
        controls["resolution-info"].textContent =
          "WebP móvil: lado mayor máximo de 1080 px conservando proporciones, sin ampliar el original.";
      } else {
        controls["resolution-info"].textContent =
          "Conversión vectorial independiente para logotipos, escudos, iconos e ilustraciones (hasta 2560 px).";
      }
      return null;
    }

    if (originalSvg) {
      controls["resolution-info"].textContent = "El SVG de origen conserva sus dimensiones y trazados.";
      return null;
    }

    const activeImg = getActiveSourceImage();

    if (format === "responsive") {
      const deskDims = desktopWebpSize(activeImg, 1920);
      const tabDims = tabletWebpSize(activeImg, 1280);
      const mobDims = mobileWebpSize(activeImg, 1080);
      controls["resolution-info"].textContent =
        `Paquete responsive WebP: Escritorio ${deskDims.width} × ${deskDims.height} px · Tablet ${tabDims.width} × ${tabDims.height} px · Móvil ${mobDims.width} × ${mobDims.height} px.`;
      return { width: deskDims.width, height: deskDims.height, limit: 1920, deskDims, tabDims, mobDims };
    }

    const requested = value === "original" ? Infinity : custom ? controls.size.valueAsNumber : Number(value);
    if (!(requested > 0)) {
      controls["resolution-info"].textContent = "";
      return null;
    }

    if (format === "webp") {
      const cap = Math.min(1920, requested);
      const deskDims = desktopWebpSize(activeImg, cap);
      controls["resolution-info"].textContent =
        `Resolución efectiva WebP escritorio: ${deskDims.width} × ${deskDims.height} px (lado mayor máx. 1920 px).`;
      return { ...deskDims, limit: Math.max(deskDims.width, deskDims.height), deskDims };
    }
    if (format === "webp-tablet") {
      const cap = Math.min(1280, requested);
      const tabDims = tabletWebpSize(activeImg, cap);
      controls["resolution-info"].textContent =
        `Resolución efectiva WebP tablet: ${tabDims.width} × ${tabDims.height} px (lado mayor máx. 1280 px).`;
      return { ...tabDims, limit: Math.max(tabDims.width, tabDims.height), tabDims };
    }
    if (format === "webp-mobile") {
      const cap = Math.min(1080, requested);
      const mobDims = mobileWebpSize(activeImg, cap);
      controls["resolution-info"].textContent =
        `Resolución efectiva WebP móvil: ${mobDims.width} × ${mobDims.height} px (lado mayor máx. 1080 px).`;
      return { ...mobDims, limit: Math.max(mobDims.width, mobDims.height), mobDims };
    }

    const svgDims = resolutionFor(activeImg, requested);
    controls["resolution-info"].textContent =
      `Resolución efectiva ${svgDims.width} × ${svgDims.height} px` +
      (svgDims.limited ? " por el límite de 2560 px o 4 megapíxeles." : ".");
    return svgDims;
  }

  function traceOptions() {
    const options = { ...presets[controls.preset.value], mode: controls.mode.value };
    for (const [field, key] of Object.entries(engineFields)) options[key] = controls[field].valueAsNumber;
    options.maxColors = options.maxColors || null;
    options.simplify = options.mode === "spline" ? options.simplify || null : null;
    return options;
  }

  function selectVariantForComparison(variant) {
    if (!output || !variant || !variant.url) return;
    output.activeVariant = variant;
    output.url = variant.url;
    output.name = variant.name;
    controls["result-image"].src = variant.url;
    controls["result-image"].hidden = false;
    const pathInfo = variant.metrics ? ` · ${variant.metrics.paths.toLocaleString("es-BO")} trazados` : "";
    controls["result-info"].textContent =
      `${variant.formatLabel} (${variant.name}) · ${variant.width} × ${variant.height} px · ${weight(variant.blob.size)} (${variant.reductionText})${pathInfo}`;
    comparison.refresh();

    if (controls["results-grid"]) {
      controls["results-grid"].querySelectorAll(".converter-variant-card").forEach(card => {
        const isCurrent = card.dataset.key === variant.key;
        card.classList.toggle("is-comparing", isCurrent);
        const cmpBtn = card.querySelector("[data-action='compare']");
        if (cmpBtn) {
          cmpBtn.textContent = isCurrent ? "Comparando" : "Comparar con original";
        }
      });
    }
    updateButtons();
  }

  function renderResultsCards(variants) {
    const grid = controls["results-grid"];
    if (!grid) return;
    grid.replaceChildren();
    grid.hidden = false;

    for (const variant of variants) {
      const card = createConverterVariantCard(variant, output?.activeVariant?.key === variant.key);

      card.querySelector("[data-action='compare']")?.addEventListener("click", () => {
        selectVariantForComparison(variant);
      });
      card.querySelector("[data-action='download']")?.addEventListener("click", () => {
        if (variant.url) triggerDownload(variant.url, variant.name);
      });

      grid.appendChild(card);
    }
  }

  async function runVTracerOnImage(input, activeImg, limit, options, job) {
    if (input.vector) {
      const width = input.image.naturalWidth;
      const height = input.image.naturalHeight;
      const res = await sanitizeSvg(input.blob, { viewport: { width, height } });
      return { ...res, width, height, label: "SVG de origen conservado" };
    }
    if (typeof Worker === "undefined" || typeof WebAssembly === "undefined") {
      throw new Error("La vectorización requiere Web Workers y WebAssembly.");
    }
    const canvas = imageCanvas(activeImg, limit);
    const { width, height } = canvas;
    const { createVTracer } = await import("../vendor/vtracer/dist/index.js");
    if (job !== jobVersion) return null;
    tracer = createVTracer();
    const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    canvas.width = canvas.height = 0;
    controls.progress.value = 0;
    controls.progress.hidden = false;
    const svg = await tracer.convertPixels(pixels, width, height, {
      ...options,
      onProgress: ({ phase, fraction }) => {
        if (job !== jobVersion) return;
        const [offset, span] = tracePhases[phase];
        controls.progress.value = Math.max(controls.progress.value, offset + span * fraction);
      },
    });
    if (job !== jobVersion) return null;
    tracer.terminate();
    tracer = null;
    controls.status.textContent = "Validando y comprobando el renderizado del SVG…";
    controls.progress.value = 100;
    const res = await sanitizeSvg(new Blob([svg], { type: "image/svg+xml" }), {
      viewport: { width, height },
      traced: true,
    });
    const rendered = await decodeImage(res.blob);
    if (rendered.naturalWidth !== width || rendered.naturalHeight !== height) {
      throw new Error("Las dimensiones del SVG convertido no coinciden con las solicitadas.");
    }
    return { ...res, width, height, label: "SVG vectorial" };
  }

  async function convert(event) {
    event.preventDefault();
    if (!source || running || !controls.form.reportValidity()) return;
    const job = ++jobVersion;
    const input = source;
    const activeImg = getActiveSourceImage();
    const format = controls.format.value;
    const baseName = input.file.name.replace(/\.[^/.]+$/, "") || "imagen";
    const deskQuality = Math.min(100, Math.max(40, Number(controls["desktop-quality"]?.value) || 88)) / 100;
    const tabQuality = Math.min(100, Math.max(40, Number(controls["tablet-quality"]?.value) || 86)) / 100;
    const mobQuality = Math.min(100, Math.max(40, Number(controls["mobile-quality"]?.value) || 85)) / 100;
    const dimensions = updateResolution();
    const profile = controls.preset.selectedOptions[0].textContent;

    running = true;
    controls.status.textContent =
      format === "responsive"
        ? "Generando paquete responsive (WebP escritorio 1920 px, tablet 1280 px y móvil 1080 px)…"
        : "Procesando imagen…";
    timeout = setTimeout(
      () =>
        stopJob(
          "La conversión superó el límite de 120 s. Prueba una resolución menor o un filtro de regiones más alto."
        ),
      120000
    );
    updateButtons();
    const started = performance.now();

    try {
      if (format === "responsive") {
        // FASE 7.4: Generar 3 versiones WebP sin ejecutar VTracer ni generar SVG
        // 1. WebP Escritorio (lado mayor máx 1920 px)
        const deskDims = dimensions.deskDims;
        const deskCanvas = imageCanvasAtSize(activeImg, deskDims.width, deskDims.height);
        const deskBlob = await encodeCanvas(deskCanvas, "image/webp", deskQuality);
        const deskRendered = await decodeImage(deskBlob);
        if (job !== jobVersion) return;
        if (deskRendered.naturalWidth !== deskDims.width || deskRendered.naturalHeight !== deskDims.height) {
          throw new Error("Las dimensiones de WebP escritorio no coinciden con las esperadas.");
        }

        // 2. WebP Tablet (lado mayor máx 1280 px)
        const tabDims = dimensions.tabDims;
        const tabCanvas = imageCanvasAtSize(activeImg, tabDims.width, tabDims.height);
        const tabBlob = await encodeCanvas(tabCanvas, "image/webp", tabQuality);
        const tabRendered = await decodeImage(tabBlob);
        if (job !== jobVersion) return;
        if (tabRendered.naturalWidth !== tabDims.width || tabRendered.naturalHeight !== tabDims.height) {
          throw new Error("Las dimensiones de WebP tablet no coinciden con las esperadas.");
        }

        // 3. WebP Móvil (lado mayor máx 1080 px)
        const mobDims = dimensions.mobDims;
        const mobCanvas = imageCanvasAtSize(activeImg, mobDims.width, mobDims.height);
        const mobBlob = await encodeCanvas(mobCanvas, "image/webp", mobQuality);
        const mobRendered = await decodeImage(mobBlob);
        if (job !== jobVersion) return;
        if (mobRendered.naturalWidth !== mobDims.width || mobRendered.naturalHeight !== mobDims.height) {
          throw new Error("Las dimensiones de WebP móvil no coinciden con las esperadas.");
        }

        const desktopVariant = {
          key: "desktop",
          name: `${baseName}.webp`,
          formatLabel: "WebP escritorio",
          blob: deskBlob,
          width: deskDims.width,
          height: deskDims.height,
          url: URL.createObjectURL(deskBlob),
          reductionText: reductionLabel(deskBlob.size, input.file.size),
          publishable: true,
          compatStatus: "ok",
          compatLabel: "Compatible · Escritorio (> 1024 px)",
        };

        const tabletVariant = {
          key: "tablet",
          name: `${baseName}-tablet.webp`,
          formatLabel: "WebP tablet",
          blob: tabBlob,
          width: tabDims.width,
          height: tabDims.height,
          url: URL.createObjectURL(tabBlob),
          reductionText: reductionLabel(tabBlob.size, input.file.size),
          publishable: true,
          compatStatus: "ok",
          compatLabel: "Compatible · Tablet (≤ 1024 px)",
        };

        const mobileVariant = {
          key: "mobile",
          name: `${baseName}-mobile.webp`,
          formatLabel: "WebP móvil",
          blob: mobBlob,
          width: mobDims.width,
          height: mobDims.height,
          url: URL.createObjectURL(mobBlob),
          reductionText: reductionLabel(mobBlob.size, input.file.size),
          publishable: true,
          compatStatus: "ok",
          compatLabel: "Compatible · Móvil (≤ 640 px)",
        };

        const variants = [desktopVariant, tabletVariant, mobileVariant];
        const zipEntries = variants.map(v => ({ name: v.name, blob: v.blob }));
        const zipBlob = await createZipBlob(zipEntries);
        if (job !== jobVersion) return;

        resetResult();
        output = {
          isPackage: true,
          baseName,
          name: desktopVariant.name,
          blob: desktopVariant.blob,
          width: desktopVariant.width,
          height: desktopVariant.height,
          publishable: true,
          variants,
          desktopVariant,
          tabletVariant,
          mobileVariant,
          activeVariant: desktopVariant,
          url: desktopVariant.url,
          zipBlob,
          zipUrl: URL.createObjectURL(zipBlob),
          zipName: `${baseName}-responsive.zip`,
        };

        renderResultsCards(variants);
        selectVariantForComparison(desktopVariant);

        controls.effective.hidden = false;
        const prep = readPrepState();
        const prepSummary = prep.enabled ? ` · Preparación activa (${prep.ratio}, ${prep.mode})` : " · Proporción original intacta";
        controls["effective-info"].textContent =
          `Paquete WebP 3 dispositivos: Escritorio (${Math.round(deskQuality * 100)} %, máx. 1920 px) · Tablet (${Math.round(tabQuality * 100)} %, máx. 1280 px) · Móvil (${Math.round(mobQuality * 100)} %, máx. 1080 px)${prepSummary}`;

        const time = Math.round(performance.now() - started);
        controls.status.textContent = `Paquete responsive WebP (escritorio, tablet y móvil) generado en ${time.toLocaleString("es-BO")} ms.`;
        return;
      }

      // Conversiones individuales: 'webp', 'webp-tablet', 'webp-mobile', 'svg', 'png'
      let blob;
      let width = activeImg.naturalWidth || activeImg.width;
      let height = activeImg.naturalHeight || activeImg.height;
      let warning = false;
      let publishable = true;
      let metrics;
      let label;
      let fileName;
      let compatLabel = "Compatible con el carrusel";
      let compatStatus = "ok";
      const vector = format === "svg";
      const traced = vector && !input.vector;
      const options = traced ? traceOptions() : null;

      if (vector) {
        const svgRes = await runVTracerOnImage(input, activeImg, dimensions.limit, options, job);
        if (job !== jobVersion || !svgRes) return;
        ({ blob, warning, metrics, publishable, width, height, label } = svgRes);
        fileName = `${baseName}.svg`;
        compatStatus = publishable ? (warning ? "warn" : "ok") : "fallback";
        compatLabel = publishable
          ? warning
            ? "Compatible · Complejidad media"
            : "Compatible · SVG publicable"
          : "Complejidad elevada · Requiere optimización o WebP";
      } else if (format === "webp") {
        const deskDims = dimensions.deskDims || desktopWebpSize(activeImg, 1920);
        width = deskDims.width;
        height = deskDims.height;
        const canvas = imageCanvasAtSize(activeImg, width, height);
        blob = await encodeCanvas(canvas, "image/webp", deskQuality);
        label = "WebP escritorio";
        fileName = `${baseName}.webp`;
        compatLabel = "Compatible · Escritorio";
      } else if (format === "webp-tablet") {
        const tabDims = dimensions.tabDims || tabletWebpSize(activeImg, 1280);
        width = tabDims.width;
        height = tabDims.height;
        const canvas = imageCanvasAtSize(activeImg, width, height);
        blob = await encodeCanvas(canvas, "image/webp", tabQuality);
        label = "WebP tablet";
        fileName = `${baseName}-tablet.webp`;
        compatLabel = "Compatible · Tablet";
      } else if (format === "webp-mobile") {
        const mobDims = dimensions.mobDims || mobileWebpSize(activeImg, 1080);
        width = mobDims.width;
        height = mobDims.height;
        const canvas = imageCanvasAtSize(activeImg, width, height);
        blob = await encodeCanvas(canvas, "image/webp", mobQuality);
        label = "WebP móvil";
        fileName = `${baseName}-mobile.webp`;
        compatLabel = "Compatible · Móvil";
      } else {
        const canvas = imageCanvas(activeImg, dimensions.limit);
        ({ width, height } = canvas);
        blob = await encodeCanvas(canvas, "image/png", 0.92);
        label = "PNG";
        fileName = `${baseName}.png`;
      }

      const rendered = await decodeImage(blob);
      if (job !== jobVersion) return;
      if (rendered.naturalWidth !== width || rendered.naturalHeight !== height) {
        throw new Error("Las dimensiones del archivo convertido no coinciden con las solicitadas.");
      }

      resetResult();
      const singleVariant = {
        key: "single",
        name: fileName,
        formatLabel: label,
        blob,
        width,
        height,
        url: URL.createObjectURL(blob),
        reductionText: reductionLabel(blob.size, input.file.size),
        publishable,
        warning,
        metrics,
        compatStatus,
        compatLabel,
      };
      const original = vector && input.vector ? input.file : null;
      output = {
        isPackage: false,
        baseName,
        format,
        blob,
        width,
        height,
        name: fileName,
        publishable,
        warning,
        metrics,
        original,
        variants: [singleVariant],
        activeVariant: singleVariant,
        url: singleVariant.url,
      };

      renderResultsCards([singleVariant]);
      selectVariantForComparison(singleVariant);

      const time = Math.round(performance.now() - started);
      const pathInfo = metrics ? ` · ${metrics.paths.toLocaleString("es-BO")} trazados` : "";
      controls["result-info"].textContent =
        `${label} · ${width} × ${height} px · ${weight(blob.size)} (${singleVariant.reductionText})${pathInfo} · ${time.toLocaleString("es-BO")} ms`;

      if (options) {
        controls.effective.hidden = false;
        controls["effective-info"].textContent =
          profile +
          " · " +
          Object.entries(options)
            .map(([key, value]) => key + "=" + (value ?? "desactivado"))
            .join(" · ");
      }
      controls.status.textContent = !publishable
        ? "SVG seguro de complejidad elevada. Puedes descargarlo o abrir las opciones para publicarlo en el carrusel."
        : warning
          ? "Resultado listo. Un SVG con muchos trazados puede tardar en mostrarse en un banner."
          : "Resultado listo.";
    } catch (error) {
      if (job === jobVersion) controls.status.textContent = `No se pudo convertir. ${error.message}`;
    } finally {
      if (job === jobVersion) stopJob();
    }
  }

  async function persistCurrentOutput() {
    const result = output;
    if (!result) return null;
    if (result.saved && result.savedItem) return result.savedItem;

    const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    const id = `media-${Date.now().toString(36)}-${random}`;

    if (result.isPackage) {
      const { desktopVariant, tabletVariant, mobileVariant } = result;
      const itemToSave = {
        id,
        name: desktopVariant.name,
        packageTitle: result.baseName,
        isResponsivePackage: true,
        format: "image/webp",
        origWidth: source?.image?.naturalWidth || desktopVariant.width,
        origHeight: source?.image?.naturalHeight || desktopVariant.height,
        origSize: source?.file?.size || desktopVariant.blob.size,
        desktopBlob: desktopVariant.blob,
        desktopName: desktopVariant.name,
        desktopWidth: desktopVariant.width,
        desktopHeight: desktopVariant.height,
        desktopSize: desktopVariant.blob.size,
        tabletBlob: tabletVariant.blob,
        tabletName: tabletVariant.name,
        tabletWidth: tabletVariant.width,
        tabletHeight: tabletVariant.height,
        tabletSize: tabletVariant.blob.size,
        mobileBlob: mobileVariant.blob,
        mobileName: mobileVariant.name,
        mobileWidth: mobileVariant.width,
        mobileHeight: mobileVariant.height,
        mobileSize: mobileVariant.blob.size,
        createdAt: Date.now(),
      };
      const stored = await saveMediaItem(itemToSave);
      result.saved = true;
      result.savedItem = stored;
      await refreshLibrary();
      return stored;
    }

    if (isSvg(result.blob)) {
      const file = result.original || new File([result.blob], result.name, { type: result.blob.type });
      const stored = await saveSvg(file);
      if (!stored) return null;
      result.saved = true;
      result.savedItem = stored;
      await refreshLibrary();
      return stored;
    }

    const isMobOnly = result.format === "webp-mobile";
    const isTabOnly = result.format === "webp-tablet";
    const stored = await saveMediaItem({
      id,
      name: result.name,
      format: result.blob.type,
      origWidth: source?.image?.naturalWidth || result.width,
      origHeight: source?.image?.naturalHeight || result.height,
      origSize: source?.file?.size || result.blob.size,
      desktopBlob: result.blob,
      desktopWidth: result.width,
      desktopHeight: result.height,
      desktopSize: result.blob.size,
      ...(isTabOnly
        ? {
            tabletBlob: result.blob,
            tabletWidth: result.width,
            tabletHeight: result.height,
            tabletSize: result.blob.size,
          }
        : {}),
      ...(isMobOnly
        ? {
            mobileBlob: result.blob,
            mobileWidth: result.width,
            mobileHeight: result.height,
            mobileSize: result.blob.size,
          }
        : {}),
      createdAt: Date.now(),
    });
    result.saved = true;
    result.savedItem = stored;
    await refreshLibrary();
    return stored;
  }

  // Eventos de la herramienta opcional de preparación visual
  const onPrepChange = () => {
    if (controls["prep-enable"] && !controls["prep-enable"].checked) {
      controls["prep-enable"].checked = true;
    }
    updatePrepPreview();
    updateResolution();
  };

  controls["prep-enable"]?.addEventListener("change", () => {
    updatePrepPreview();
    updateResolution();
  });
  for (const key of ["prep-ratio", "prep-mode", "prep-device"]) {
    controls[key]?.addEventListener("change", () => {
      if (key !== "prep-device" && controls["prep-enable"]) controls["prep-enable"].checked = true;
      updatePrepPreview();
      updateResolution();
    });
  }
  for (const key of ["prep-x", "prep-y", "prep-zoom"]) {
    controls[key]?.addEventListener("input", onPrepChange);
  }
  controls["prep-center"]?.addEventListener("click", () => {
    if (controls["prep-x"]) controls["prep-x"].value = 50;
    if (controls["prep-y"]) controls["prep-y"].value = 50;
    updatePrepPreview();
    updateResolution();
  });
  controls["prep-reset"]?.addEventListener("click", () => {
    if (controls["prep-enable"]) controls["prep-enable"].checked = false;
    if (controls["prep-ratio"]) controls["prep-ratio"].value = "original";
    if (controls["prep-mode"]) controls["prep-mode"].value = "crop";
    if (controls["prep-x"]) controls["prep-x"].value = 50;
    if (controls["prep-y"]) controls["prep-y"].value = 50;
    if (controls["prep-zoom"]) controls["prep-zoom"].value = 100;
    updatePrepPreview();
    updateResolution();
  });

  // Arrastre directo con ratón o táctil sobre el lienzo de preparación
  controls["prep-canvas"]?.addEventListener("pointerdown", event => {
    if (!source || !event.isPrimary || event.button !== 0) return;
    if (controls["prep-enable"]) controls["prep-enable"].checked = true;
    const prep = readPrepState();
    prepDrag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: prep.x,
      y: prep.y,
    };
    controls["prep-canvas"].setPointerCapture(event.pointerId);
  });
  controls["prep-canvas"]?.addEventListener("pointermove", event => {
    if (!prepDrag || prepDrag.id !== event.pointerId) return;
    const rect = controls["prep-canvas"].getBoundingClientRect();
    const dx = ((event.clientX - prepDrag.startX) / Math.max(1, rect.width)) * 100;
    const dy = ((event.clientY - prepDrag.startY) / Math.max(1, rect.height)) * 100;
    if (controls["prep-x"]) controls["prep-x"].value = Math.min(100, Math.max(0, Math.round(prepDrag.x - dx)));
    if (controls["prep-y"]) controls["prep-y"].value = Math.min(100, Math.max(0, Math.round(prepDrag.y - dy)));
    updatePrepPreview();
    updateResolution();
  });
  controls["prep-canvas"]?.addEventListener("lostpointercapture", () => {
    prepDrag = null;
  });

  controls.file.addEventListener("change", () => {
    if (controls.file.files[0]) readFile(controls.file.files[0]);
  });
  controls.drop.addEventListener("dragover", event => {
    event.preventDefault();
    controls.drop.classList.add("is-dragover");
  });
  controls.drop.addEventListener("dragleave", () => controls.drop.classList.remove("is-dragover"));
  controls.drop.addEventListener("drop", event => {
    event.preventDefault();
    controls.drop.classList.remove("is-dragover");
    if (event.dataTransfer.files[0]) {
      controls.file.files = event.dataTransfer.files;
      readFile(controls.file.files[0]);
    }
  });
  controls.preset.addEventListener("change", applyPreset);
  controls.mode.addEventListener("change", () => {
    controls.simplify.disabled = controls.mode.value !== "spline";
  });
  controls.resolution.addEventListener("change", updateResolution);
  controls.size.addEventListener("input", updateResolution);
  controls.advanced.addEventListener(
    "invalid",
    () => {
      controls.advanced.open = true;
    },
    true
  );
  controls.format.addEventListener("change", updateResolution);
  controls.form.addEventListener("submit", convert);
  controls.cancel.addEventListener("click", () => stopJob("Conversión cancelada."));

  controls.download.addEventListener("click", () => {
    if (!output?.activeVariant?.url) return;
    triggerDownload(output.activeVariant.url, output.activeVariant.name);
  });

  controls["download-zip"]?.addEventListener("click", () => {
    if (!output?.zipUrl) return;
    triggerDownload(output.zipUrl, output.zipName);
  });

  controls.save.addEventListener("click", async () => {
    const result = output;
    if (!result || saving || result.saved) return;
    saving = true;
    updateButtons();
    try {
      const stored = await persistCurrentOutput();
      if (!stored) return;
      if (output === result) {
        controls.status.textContent = result.isPackage
          ? "Paquete responsive WebP (escritorio, tablet y móvil) guardado en la biblioteca multimedia."
          : "Resultado guardado en la biblioteca multimedia.";
      }
    } catch (error) {
      if (output === result) controls.status.textContent = error.message;
    } finally {
      saving = false;
      updateButtons();
    }
  });

  controls["use-banner"]?.addEventListener("click", async () => {
    const result = output;
    if (!result || saving) return;
    saving = true;
    updateButtons();
    try {
      const stored = await persistCurrentOutput();
      if (!stored) return;
      if (typeof onUseInBanner === "function") {
        onUseInBanner(stored);
      }
    } catch (error) {
      if (output === result) controls.status.textContent = error.message;
    } finally {
      saving = false;
      updateButtons();
    }
  });

  window.addEventListener("pagehide", event => {
    if (event.persisted) return;
    stopJob();
    if (source) URL.revokeObjectURL(source.url);
    resetResult();
  });

  applyPreset();
  updatePrepPreview();
  updateResolution();
}
