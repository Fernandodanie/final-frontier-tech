import { decodeImage, encodeCanvas, imageCanvas, isSvg, sanitizeSvg, svgMetricsText } from "../image-media.js";

/**
 * Sanitiza y valida un archivo SVG respecto al presupuesto de rendimiento del carrusel.
 */
export async function publishableSvg(file, options) {
  const svg = await sanitizeSvg(file, options);
  if (!svg.publishable) {
    throw Object.assign(
      new Error("El SVG es seguro, pero supera el presupuesto de rendimiento del carrusel. " + svgMetricsText(svg.metrics)),
      { code: "svg-publication", svg }
    );
  }
  return svg;
}

/**
 * Prepara una imagen para la biblioteca multimedia (raster WebP responsive o SVG validado).
 */
export async function prepareLibraryImage(file, strategy) {
  if (!isSvg(file)) return optimizeImageInBrowser(file);
  const svg = strategy === "webp" ? await sanitizeSvg(file) : await publishableSvg(file, { optimize: strategy === "optimize" });
  const image = await decodeImage(svg.blob);
  const baseName = (file.name || "imagen.svg").replace(/\.svg$/i, "");
  const original = strategy ? { originalSvg: file, originalSvgName: file.name || baseName + ".svg" } : {};
  if (strategy === "webp") {
    const desktop = imageCanvas(image, 1920);
    const desktopBlob = await encodeCanvas(desktop, "image/webp", 0.94);
    const mobile = imageCanvas(image, 1280);
    const mobileBlob = await encodeCanvas(mobile, "image/webp", 0.9);
    return {
      ...original,
      name: baseName + ".webp",
      format: desktopBlob.type,
      desktopBlob,
      desktopWidth: desktop.width,
      desktopHeight: desktop.height,
      desktopSize: desktopBlob.size,
      mobileBlob,
      mobileWidth: mobile.width,
      mobileHeight: mobile.height,
      mobileSize: mobileBlob.size,
    };
  }
  return {
    ...original,
    name: strategy === "optimize" ? baseName + "-optimizado.svg" : file.name,
    format: svg.blob.type,
    desktopBlob: svg.blob,
    desktopWidth: image.naturalWidth,
    desktopHeight: image.naturalHeight,
    desktopSize: svg.blob.size,
    complexityWarning: svg.warning,
  };
}

/**
 * Optimiza una imagen directamente en el navegador generando versiones de escritorio, tablet y móvil en WebP.
 * Reutiliza `decodeImage`, `imageCanvas` y `encodeCanvas` de `image-media.js`.
 */
export async function optimizeImageInBrowser(
  file,
  { desktopQuality = 0.88, tabletQuality = 0.86, mobileQuality = 0.85 } = {}
) {
  const validTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!validTypes.includes(file.type)) {
    throw new Error("Formato no compatible. Por favor suba una imagen PNG, JPG o WebP.");
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error("El archivo excede el tamaño máximo permitido de 20 MB.");
  }

  const img = await decodeImage(file);
  const origW = img.naturalWidth;
  const origH = img.naturalHeight;
  if (!origW || !origH) {
    throw new Error("Dimensiones de imagen no válidas.");
  }

  const desktop = imageCanvas(img, 1920);
  const desktopBlob = await encodeCanvas(desktop, "image/webp", desktopQuality);

  const tablet = imageCanvas(img, 1280);
  const tabletBlob = await encodeCanvas(tablet, "image/webp", tabletQuality);

  const mobile = imageCanvas(img, 1080);
  const mobileBlob = await encodeCanvas(mobile, "image/webp", mobileQuality);

  const baseStem = (file.name || "imagen").replace(/\.[^/.]+$/, "");
  const cleanName = baseStem + ".webp";

  return {
    name: cleanName,
    packageTitle: baseStem,
    isResponsivePackage: true,
    format: "image/webp",
    origWidth: origW,
    origHeight: origH,
    origSize: file.size,
    desktopBlob,
    desktopName: `${baseStem}.webp`,
    desktopWidth: desktop.width,
    desktopHeight: desktop.height,
    desktopSize: desktopBlob.size,
    tabletBlob,
    tabletName: `${baseStem}-tablet.webp`,
    tabletWidth: tablet.width,
    tabletHeight: tablet.height,
    tabletSize: tabletBlob.size,
    mobileBlob,
    mobileName: `${baseStem}-mobile.webp`,
    mobileWidth: mobile.width,
    mobileHeight: mobile.height,
    mobileSize: mobileBlob.size,
  };
}
