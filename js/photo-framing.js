export const MOBILE_PHOTO_QUERY = "(max-width: 640px)";
export const TABLET_PHOTO_QUERY = "(max-width: 1024px)";
export const PREVIEW_VIEWPORTS = {
  desktop: { width: 1366, height: 768 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

export function normalizeFit(value) {
  if (value === "adaptive") return "auto";
  return ["auto", "contain", "custom"].includes(value) ? value : "cover";
}

const bounded = (value, fallback, min, max) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

export function readPhotoFraming(banner, device) {
  const mobile = device === "mobile";
  const tablet = device === "tablet";
  const fit = banner
    ? normalizeFit(
        mobile
          ? (banner.mobileFit ?? banner.desktopFit)
          : tablet
            ? (banner.tabletFit ?? banner.desktopFit)
            : banner.desktopFit
      )
    : "auto";
  const position = mobile
    ? (banner?.mobileFocalPosition ?? banner?.focalPosition)
    : tablet
      ? (banner?.tabletFocalPosition ?? banner?.focalPosition)
      : banner?.focalPosition;
  const legacy = typeof position === "string" ? position.match(/^([\d.]+)%\s+([\d.]+)%$/) : null;
  const crop = (
    mobile
      ? banner?.mobileCrop
      : tablet
        ? (banner?.tabletCrop ?? banner?.desktopCrop)
        : banner?.desktopCrop
  ) ?? {};
  const auto = crop.auto ?? {};
  return {
    fit,
    x: bounded(crop.x, legacy ? Number(legacy[1]) : 50, 0, 100),
    y: bounded(crop.y, legacy ? Number(legacy[2]) : 45, 0, 100),
    zoom: bounded(crop.zoom, 1, 1, 2.5),
    auto: {
      layout: ["separate", "integrated"].includes(auto.layout) ? auto.layout : "auto",
      margin: bounded(auto.margin, mobile ? 5 : 6, 3, 12),
      ambient: bounded(auto.ambient, 36, 0, 65),
    },
  };
}

/**
 * Determina si una animación ambiental de fotografía requiere recorte (traslación lateral)
 * y devuelve una alternativa compatible cuando la composición muestra la imagen completa sin recorte.
 */
export function resolveCompatiblePhotoMotion(requestedMotion, fit, isSeparated = false, isAutoCover = true) {
  const motion = requestedMotion || "zoom-in";
  if (motion === "none") return { effectiveMotion: "none", adjusted: false };
  const isUnclipped = fit === "contain" || isSeparated || (fit === "auto" && !isAutoCover);
  if (!isUnclipped) {
    return { effectiveMotion: motion, adjusted: false };
  }
  // En composiciones sin recorte (contain / separada), los desplazamientos laterales (pan, diagonal, drift)
  // desplazarían los bordes visibles de la imagen; se aplica acercamiento sutil centrado ('approach').
  if (["pan", "diagonal", "drift"].includes(motion)) {
    return {
      effectiveMotion: "approach",
      adjusted: true,
      reason: "En composiciones de imagen completa sin recorte se aplica acercamiento centrado suave para no desplazar ni ocultar los bordes.",
    };
  }
  return { effectiveMotion: motion, adjusted: false };
}

export function paintPhotoFrame(frame, image, crop, device, alignment) {
  const { fit, x, y, zoom, auto } = crop;
  frame.dataset.fit = fit;
  frame.style.setProperty("--frame-position", `${x}% ${y}%`);
  frame.style.setProperty("--frame-zoom", String(zoom));

  const position =
    device !== "mobile" && alignment === "left"
      ? "100% 50%"
      : device !== "mobile" && alignment === "right"
        ? "0% 50%"
        : "50% 50%";
  frame.style.setProperty("--frame-auto-position", position);

  const aspect =
    image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : null;

  // Evaluación inteligente de proporciones en modo Automático:
  // - Imágenes verticales o cuadradas (aspect <= 1.15) o layout 'separate' explícito -> Composición separada del texto.
  // - Imágenes horizontales y panorámicas estándar (1.15 < aspect <= 2.45) con layout 'auto' o 'integrated' ->
  //   Composición cinematográfica a pantalla completa (cover) respetando punto focal y sin márgenes laterales.
  // - Panorámicas extremas (aspect > 2.45) donde cover recortaría más del 40% horizontal -> Composición ambiental con fondo difuminado.
  const isPortraitOrSquare = Boolean(aspect && aspect <= 1.15);
  const separated =
    fit === "auto" &&
    Boolean(aspect) &&
    (auto.layout === "separate" || (auto.layout === "auto" && isPortraitOrSquare));

  const containerRatio =
    frame.clientWidth && frame.clientHeight ? frame.clientWidth / frame.clientHeight : 16 / 9;
  const reasonableCrop =
    Boolean(aspect) &&
    aspect > 1.15 &&
    aspect <= 2.45;

  const autoCover = fit === "auto" && !separated && (!aspect || reasonableCrop);

  frame.toggleAttribute("data-separated", separated);
  frame.toggleAttribute("data-auto-cover", autoCover);

  if (separated) {
    frame.style.setProperty("--frame-margin", String(auto.margin / 100));
    frame.style.setProperty("--frame-ambient-strength", String(auto.ambient / 100));
    frame.style.setProperty("--frame-side", alignment === "right" ? "-1" : "1");
  }

  if (aspect) frame.style.setProperty("--frame-ratio", String(aspect));
  else frame.style.removeProperty("--frame-ratio");

  const fill =
    fit === "auto" &&
    !autoCover &&
    Boolean(
      aspect &&
        image.currentSrc &&
        (separated ||
          (containerRatio > 0 &&
            Number.isFinite(containerRatio) &&
            Math.abs(Math.log(containerRatio / aspect)) > 0.025))
    );

  frame.toggleAttribute("data-ambient", fill);
  if (fill) frame.style.setProperty("--frame-ambient", `url(${JSON.stringify(image.currentSrc)})`);
  else frame.style.removeProperty("--frame-ambient");

  return aspect;
}
