import { decodeImage, imageCanvas, sanitizeSvg } from "../image-media.js";

const tracePhases = { segment: [0, 80], compose: [80, 12], optimize: [92, 7] };

/**
 * Encapsula la ejecución y cancelación del trabajador WebAssembly `vtracer`.
 */
export function createVTracerRunner() {
  let tracer = null;

  function terminate() {
    tracer?.terminate();
    tracer = null;
  }

  async function run(input, activeImg, limit, options, { isActive, onProgress, onStatus }) {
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
    const { createVTracer } = await import("../../vendor/vtracer/dist/index.js");
    if (!isActive()) return null;

    tracer = createVTracer();
    const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    canvas.width = canvas.height = 0;

    onProgress?.(0, true);
    const svg = await tracer.convertPixels(pixels, width, height, {
      ...options,
      onProgress: ({ phase, fraction }) => {
        if (!isActive()) return;
        const [offset, span] = tracePhases[phase];
        onProgress?.(offset + span * fraction, true);
      },
    });
    if (!isActive()) return null;

    terminate();
    onStatus?.("Validando y comprobando el renderizado del SVG…");
    onProgress?.(100, true);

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

  return { run, terminate };
}
