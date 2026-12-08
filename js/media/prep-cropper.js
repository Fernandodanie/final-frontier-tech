import { renderPreparedCanvas } from "../image-media.js";

/**
 * Controlador de la herramienta opcional de recorte y relleno previo en Canvas.
 */
export function setupPrepCropper(controls, getSource, onChange) {
  let prepDrag = null;

  function readState() {
    if (!controls["prep-enable"]) {
      return { enabled: false, ratio: "original", mode: "crop", x: 50, y: 50, zoom: 1, device: "desktop" };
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

  function getActiveImage() {
    const source = getSource();
    if (!source) return null;
    const prep = readState();
    if (!prep.enabled || source.vector) return source.image;
    return renderPreparedCanvas(source.image, prep);
  }

  function updatePreview() {
    const prep = readState();
    if (controls["prep-x-out"]) controls["prep-x-out"].value = `${prep.x}%`;
    if (controls["prep-y-out"]) controls["prep-y-out"].value = `${prep.y}%`;
    if (controls["prep-zoom-out"]) controls["prep-zoom-out"].value = `${Math.round(prep.zoom * 100)}%`;

    const canvas = controls["prep-canvas"];
    const source = getSource();
    if (!canvas) return;
    if (!source) {
      canvas.hidden = true;
      if (controls["prep-info"]) {
        controls["prep-info"].textContent = "Carga una imagen para previsualizar o ajustar su encuadre opcional.";
      }
      return;
    }

    const prepared = getActiveImage();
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

  const triggerUpdate = () => {
    updatePreview();
    onChange?.();
  };

  const onPrepInput = () => {
    if (controls["prep-enable"] && !controls["prep-enable"].checked) {
      controls["prep-enable"].checked = true;
    }
    triggerUpdate();
  };

  controls["prep-enable"]?.addEventListener("change", triggerUpdate);
  for (const key of ["prep-ratio", "prep-mode", "prep-device"]) {
    controls[key]?.addEventListener("change", () => {
      if (key !== "prep-device" && controls["prep-enable"]) controls["prep-enable"].checked = true;
      triggerUpdate();
    });
  }
  for (const key of ["prep-x", "prep-y", "prep-zoom"]) {
    controls[key]?.addEventListener("input", onPrepInput);
  }
  controls["prep-center"]?.addEventListener("click", () => {
    if (controls["prep-x"]) controls["prep-x"].value = 50;
    if (controls["prep-y"]) controls["prep-y"].value = 50;
    triggerUpdate();
  });
  controls["prep-reset"]?.addEventListener("click", () => {
    if (controls["prep-enable"]) controls["prep-enable"].checked = false;
    if (controls["prep-ratio"]) controls["prep-ratio"].value = "original";
    if (controls["prep-mode"]) controls["prep-mode"].value = "crop";
    if (controls["prep-x"]) controls["prep-x"].value = 50;
    if (controls["prep-y"]) controls["prep-y"].value = 50;
    if (controls["prep-zoom"]) controls["prep-zoom"].value = 100;
    triggerUpdate();
  });

  controls["prep-canvas"]?.addEventListener("pointerdown", (event) => {
    const source = getSource();
    if (!source || !event.isPrimary || event.button !== 0) return;
    if (controls["prep-enable"]) controls["prep-enable"].checked = true;
    const prep = readState();
    prepDrag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: prep.x, y: prep.y };
    controls["prep-canvas"].setPointerCapture(event.pointerId);
  });
  controls["prep-canvas"]?.addEventListener("pointermove", (event) => {
    if (!prepDrag || prepDrag.id !== event.pointerId) return;
    const rect = controls["prep-canvas"].getBoundingClientRect();
    const dx = ((event.clientX - prepDrag.startX) / Math.max(1, rect.width)) * 100;
    const dy = ((event.clientY - prepDrag.startY) / Math.max(1, rect.height)) * 100;
    if (controls["prep-x"]) controls["prep-x"].value = Math.min(100, Math.max(0, Math.round(prepDrag.x - dx)));
    if (controls["prep-y"]) controls["prep-y"].value = Math.min(100, Math.max(0, Math.round(prepDrag.y - dy)));
    triggerUpdate();
  });
  controls["prep-canvas"]?.addEventListener("lostpointercapture", () => {
    prepDrag = null;
  });

  return { readState, getActiveImage, updatePreview };
}
