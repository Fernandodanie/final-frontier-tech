import { svgMetricsText } from "./image-media.js";

export function downloadSvg(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function setupSvgPublication(prepare) {
  const get = name => document.getElementById("svg-publication-" + name);
  const dialog = get("dialog");
  const optimize = get("optimize");
  const webp = get("webp");
  const downloadOptimized = get("download-optimized");
  const status = get("status");
  let request;

  function finish(result) {
    const current = request;
    request = null;
    dialog.close();
    current?.resolve(result);
  }

  async function convert(strategy) {
    const current = request;
    optimize.disabled = webp.disabled = true;
    status.textContent = strategy === "webp" ? "Generando las versiones WebP…" : "Optimizando los trazados…";
    try {
      const image = await prepare(current.file, strategy);
      if (request === current) finish(image);
    } catch (error) {
      if (request !== current) return;
      if (strategy === "optimize" && error.code === "svg-publication") {
        current.optimized = error.svg.blob;
        downloadOptimized.hidden = false;
        status.textContent = "El SVG optimizado todavía supera el presupuesto del carrusel. " +
          svgMetricsText(error.svg.metrics) + ". Puedes descargarlo o generar un WebP para publicarlo.";
      } else {
        status.textContent = error.message;
      }
    } finally {
      if (request === current) optimize.disabled = webp.disabled = false;
    }
  }

  optimize.addEventListener("click", () => convert("optimize"));
  webp.addEventListener("click", () => convert("webp"));
  get("download").addEventListener("click", () => downloadSvg(request.file, request.file.name));
  downloadOptimized.addEventListener("click", () => downloadSvg(request.optimized,
    request.file.name.replace(/\.svg$/i, "") + "-optimizado.svg"));
  get("close").addEventListener("click", () => finish(null));
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    finish(null);
  });

  return (file, svg) => {
    if (request) finish(null);
    get("metrics").textContent = svgMetricsText(svg.metrics);
    status.textContent = "";
    downloadOptimized.hidden = true;
    optimize.disabled = webp.disabled = false;
    return new Promise(resolve => {
      request = { file, resolve };
      dialog.showModal();
    });
  };
}
