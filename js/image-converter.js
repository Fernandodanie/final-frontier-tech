import { createElement } from "./dom-utils.js";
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
  sanitizeSvg,
  tabletWebpSize,
} from "./image-media.js";
import { setupPrepCropper } from "./media/prep-cropper.js";
import { createVTracerRunner } from "./media/vtracer-runner.js";
import { saveMediaItem } from "./repositories/media-store.js";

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
const weight = (bytes) => `${(bytes / 1024).toLocaleString("es-BO", { maximumFractionDigits: 1 })} KB`;

export function createConverterVariantCard(variant, isCurrent) {
  const prefix = "converter-variant-card";
  const card = createElement("article", prefix);
  card.classList.toggle("is-comparing", isCurrent);
  card.dataset.key = variant.key;

  const thumb = createElement("div", prefix + "__thumb");
  if (variant.url) {
    const image = createElement("img");
    image.alt = `Miniatura de ${variant.name}`;
    image.src = variant.url;
    thumb.append(image);
  } else {
    thumb.append(createElement("span", "device-spec-info", "No disponible"));
  }

  const header = createElement("div", prefix + "__header");
  header.append(createElement("span", prefix + "__name", variant.name), createElement("span", prefix + "__format", variant.formatLabel));
  const specs = createElement("div", prefix + "__specs");
  const dimensions = createElement("span", "", "Dimensiones: ");
  dimensions.append(createElement("strong", "", variant.width ? `${variant.width} × ${variant.height} px` : "N/A"));
  const size = createElement("span", "", "Peso: ");
  size.append(createElement("strong", "", variant.blob ? weight(variant.blob.size) : "N/A"));
  specs.append(dimensions, size, createElement("span", prefix + "__reduction", variant.reductionText));
  if (variant.metrics) specs.append(createElement("span", "", `Trazados: ${variant.metrics.paths.toLocaleString("es-BO")}`));

  const compatibility = ["ok", "warn"].includes(variant.compatStatus) ? variant.compatStatus : "fallback";
  const status = createElement("span", `${prefix}__compat ${prefix}__compat--${compatibility}`, variant.compatLabel);
  const actions = createElement("div", prefix + "__actions");
  if (variant.url) {
    const compare = createElement("button", "btn-outline-sm", isCurrent ? "Comparando" : "Comparar con original");
    compare.type = "button";
    compare.dataset.action = "compare";
    const download = createElement("button", "btn-outline-sm", "Descargar");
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
  const get = (name) => document.getElementById("converter-" + name);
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
    ].map((name) => [name, get(name)])
  );

  const comparison = setupImageComparison(
    controls.zoom,
    [get("original-view"), get("result-view")],
    [controls["original-image"], controls["result-image"]]
  );
  const tracerRunner = createVTracerRunner();

  let source;
  let output;
  let reading = false;
  let running = false;
  let saving = false;
  let inputVersion = 0;
  let jobVersion = 0;
  let timeout;

  const prepCropper = setupPrepCropper(
    controls,
    () => source,
    () => updateResolution()
  );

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
    tracerRunner.terminate();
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
      prepCropper.updatePreview();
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
      const staticDescriptions = {
        responsive: "Paquete responsive (3 archivos WebP sin SVG): Escritorio (lado mayor máx. 1920 px), Tablet (máx. 1280 px) y Móvil (máx. 1080 px).",
        webp: "WebP escritorio: lado mayor máximo de 1920 px conservando proporciones, sin ampliar el original.",
        "webp-tablet": "WebP tablet: lado mayor máximo de 1280 px conservando proporciones, sin ampliar el original.",
        "webp-mobile": "WebP móvil: lado mayor máximo de 1080 px conservando proporciones, sin ampliar el original.",
      };
      controls["resolution-info"].textContent =
        staticDescriptions[format] ??
        "Conversión vectorial independiente para logotipos, escudos, iconos e ilustraciones (hasta 2560 px).";
      return null;
    }

    if (originalSvg) {
      controls["resolution-info"].textContent = "El SVG de origen conserva sus dimensiones y trazados.";
      return null;
    }

    const activeImg = prepCropper.getActiveImage();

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

    const singleTargets = {
      webp: { cap: 1920, fn: desktopWebpSize, label: "WebP escritorio", max: "1920 px", key: "deskDims" },
      "webp-tablet": { cap: 1280, fn: tabletWebpSize, label: "WebP tablet", max: "1280 px", key: "tabDims" },
      "webp-mobile": { cap: 1080, fn: mobileWebpSize, label: "WebP móvil", max: "1080 px", key: "mobDims" },
    };
    const singleTarget = singleTargets[format];
    if (singleTarget) {
      const dims = singleTarget.fn(activeImg, Math.min(singleTarget.cap, requested));
      controls["resolution-info"].textContent =
        `Resolución efectiva ${singleTarget.label}: ${dims.width} × ${dims.height} px (lado mayor máx. ${singleTarget.max}).`;
      return { ...dims, limit: Math.max(dims.width, dims.height), [singleTarget.key]: dims };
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
      controls["results-grid"].querySelectorAll(".converter-variant-card").forEach((card) => {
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
      card.querySelector("[data-action='compare']")?.addEventListener("click", () => selectVariantForComparison(variant));
      card.querySelector("[data-action='download']")?.addEventListener("click", () => {
        if (variant.url) triggerDownload(variant.url, variant.name);
      });
      grid.appendChild(card);
    }
  }

  async function encodeCheckedWebp(activeImg, dims, quality, label, job) {
    const canvas = imageCanvasAtSize(activeImg, dims.width, dims.height);
    const blob = await encodeCanvas(canvas, "image/webp", quality);
    const rendered = await decodeImage(blob);
    if (job !== jobVersion) return null;
    if (rendered.naturalWidth !== dims.width || rendered.naturalHeight !== dims.height) {
      throw new Error(`Las dimensiones de ${label} no coinciden con las esperadas.`);
    }
    return blob;
  }

  async function convert(event) {
    event.preventDefault();
    if (!source || running || !controls.form.reportValidity()) return;
    const job = ++jobVersion;
    const input = source;
    const activeImg = prepCropper.getActiveImage();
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
      () => stopJob("La conversión superó el límite de 120 s. Prueba una resolución menor o un filtro de regiones más alto."),
      120000
    );
    updateButtons();
    const started = performance.now();

    try {
      if (format === "responsive") {
        const specs = [
          { key: "desktop", suffix: "", formatLabel: "WebP escritorio", dims: dimensions.deskDims, quality: deskQuality, compat: "Compatible · Escritorio (> 1024 px)" },
          { key: "tablet", suffix: "-tablet", formatLabel: "WebP tablet", dims: dimensions.tabDims, quality: tabQuality, compat: "Compatible · Tablet (≤ 1024 px)" },
          { key: "mobile", suffix: "-mobile", formatLabel: "WebP móvil", dims: dimensions.mobDims, quality: mobQuality, compat: "Compatible · Móvil (≤ 640 px)" },
        ];
        const variants = [];
        for (const spec of specs) {
          const blob = await encodeCheckedWebp(activeImg, spec.dims, spec.quality, spec.formatLabel, job);
          if (!blob) return;
          variants.push({
            key: spec.key,
            name: `${baseName}${spec.suffix}.webp`,
            formatLabel: spec.formatLabel,
            blob,
            width: spec.dims.width,
            height: spec.dims.height,
            url: URL.createObjectURL(blob),
            reductionText: reductionLabel(blob.size, input.file.size),
            publishable: true,
            compatStatus: "ok",
            compatLabel: spec.compat,
          });
        }
        const [desktopVariant, tabletVariant, mobileVariant] = variants;
        const zipBlob = await createZipBlob(variants.map((v) => ({ name: v.name, blob: v.blob })));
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
        const prep = prepCropper.readState();
        const prepSummary = prep.enabled ? ` · Preparación activa (${prep.ratio}, ${prep.mode})` : " · Proporción original intacta";
        controls["effective-info"].textContent =
          `Paquete WebP 3 dispositivos: Escritorio (${Math.round(deskQuality * 100)} %, máx. 1920 px) · Tablet (${Math.round(tabQuality * 100)} %, máx. 1280 px) · Móvil (${Math.round(mobQuality * 100)} %, máx. 1080 px)${prepSummary}`;

        const time = Math.round(performance.now() - started);
        controls.status.textContent = `Paquete responsive WebP (escritorio, tablet y móvil) generado en ${time.toLocaleString("es-BO")} ms.`;
        return;
      }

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
        const svgRes = await tracerRunner.run(input, activeImg, dimensions.limit, options, {
          isActive: () => job === jobVersion,
          onProgress: (value, visible) => {
            controls.progress.value = Math.max(controls.progress.value, value);
            controls.progress.hidden = !visible;
          },
          onStatus: (msg) => {
            controls.status.textContent = msg;
          },
        });
        if (job !== jobVersion || !svgRes) return;
        ({ blob, warning, metrics, publishable, width, height, label } = svgRes);
        fileName = `${baseName}.svg`;
        compatStatus = publishable ? (warning ? "warn" : "ok") : "fallback";
        compatLabel = publishable
          ? warning
            ? "Compatible · Complejidad media"
            : "Compatible · SVG publicable"
          : "Complejidad elevada · Requiere optimización o WebP";
      } else if (format === "webp" || format === "webp-tablet" || format === "webp-mobile") {
        const webpMap = {
          webp: { dims: dimensions.deskDims || desktopWebpSize(activeImg, 1920), q: deskQuality, label: "WebP escritorio", suffix: "", compat: "Compatible · Escritorio" },
          "webp-tablet": { dims: dimensions.tabDims || tabletWebpSize(activeImg, 1280), q: tabQuality, label: "WebP tablet", suffix: "-tablet", compat: "Compatible · Tablet" },
          "webp-mobile": { dims: dimensions.mobDims || mobileWebpSize(activeImg, 1080), q: mobQuality, label: "WebP móvil", suffix: "-mobile", compat: "Compatible · Móvil" },
        };
        const target = webpMap[format];
        width = target.dims.width;
        height = target.dims.height;
        blob = await encodeCanvas(imageCanvasAtSize(activeImg, width, height), "image/webp", target.q);
        label = target.label;
        fileName = `${baseName}${target.suffix}.webp`;
        compatLabel = target.compat;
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
          profile + " · " + Object.entries(options).map(([key, value]) => key + "=" + (value ?? "desactivado")).join(" · ");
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
      const stored = await saveMediaItem({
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
      });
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
      ...(isTabOnly ? { tabletBlob: result.blob, tabletWidth: result.width, tabletHeight: result.height, tabletSize: result.blob.size } : {}),
      ...(isMobOnly ? { mobileBlob: result.blob, mobileWidth: result.width, mobileHeight: result.height, mobileSize: result.blob.size } : {}),
      createdAt: Date.now(),
    });
    result.saved = true;
    result.savedItem = stored;
    await refreshLibrary();
    return stored;
  }

  controls.file.addEventListener("change", () => {
    if (controls.file.files[0]) readFile(controls.file.files[0]);
  });
  controls.drop.addEventListener("dragover", (event) => {
    event.preventDefault();
    controls.drop.classList.add("is-dragover");
  });
  controls.drop.addEventListener("dragleave", () => controls.drop.classList.remove("is-dragover"));
  controls.drop.addEventListener("drop", (event) => {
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
  controls.advanced.addEventListener("invalid", () => { controls.advanced.open = true; }, true);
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

  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    stopJob();
    if (source) URL.revokeObjectURL(source.url);
    resetResult();
  });

  applyPreset();
  prepCropper.updatePreview();
  updateResolution();
}
