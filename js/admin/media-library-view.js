import { downloadSvg } from "../svg-publication.js";
import { ICONS, escapeHtml } from "./ui-feedback.js";

/**
 * Controlador de la Biblioteca Multimedia y del modal selector de recursos.
 */
export function createMediaLibraryView({
  state,
  elements,
  mediaStore,
  prepareLibraryImage,
  getChooseSvgPublication,
  showToast,
  scheduleMediaUrlCleanup,
  onSelectMediaForBanner,
  onAddGraphicLayer,
}) {
  let pickerMedia = [];

  function getPickerMedia() {
    return pickerMedia;
  }

  function clearPickerMedia() {
    pickerMedia = [];
  }

  async function storeUploadedImage(file) {
    let image;
    try {
      image = await prepareLibraryImage(file);
    } catch (error) {
      if (error.code !== "svg-publication") throw error;
      image = await getChooseSvgPublication()(file, error.svg);
    }
    if (!image) return null;
    const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    return mediaStore.saveMediaItem({ ...image, id: `media-${Date.now().toString(36)}-${suffix}`, createdAt: Date.now() });
  }

  async function handleDeleteMedia(item) {
    try {
      await mediaStore.deleteMediaItem(item.id);
      await loadMedia();
      showToast("Imagen eliminada de la biblioteca", "success");
    } catch (err) {
      elements.modalInuseMessage.textContent = err.message;
      elements.modalMediaInUse.showModal();
    }
  }

  function renderMediaLibraryGrid() {
    elements.mediaLibraryGrid.innerHTML = "";

    state.mediaList.forEach((item) => {
      const card = document.createElement("div");
      card.className = "media-item-card";

      const thumb = item.desktopImage || item.mobileImage;
      const dims = item.dimensions || (item.desktopWidth ? `${item.desktopWidth} × ${item.desktopHeight}` : "1672 × 941");
      const size = item.sizeText || (item.desktopSize ? `${(item.desktopSize / 1024).toFixed(1)} KB` : "Optimizada");

      card.innerHTML = `
      <div class="media-item-thumb">
        <img src="${escapeHtml(thumb || "")}" alt="${escapeHtml(item.name)}" loading="lazy">
        <span class="media-item-badge">${
          item.isBuiltin ? "Predeterminada" : item.isResponsivePackage ? "Paquete responsive" : "Subida"
        }</span>
      </div>
      <div class="media-item-body">
        <h4 class="media-item-name" title="${escapeHtml(item.packageTitle || item.name)}">${escapeHtml(
          item.packageTitle ? `${item.packageTitle} (Paquete 3 en 1)` : item.name
        )}</h4>
        <span class="media-item-meta">${escapeHtml(dims)} · ${escapeHtml(size)}${item.format === "image/svg+xml" ? " · SVG" : ""}</span>
        ${
          item.isResponsivePackage
            ? `<div class="media-package-tags">
                 <span class="media-package-tag">WebP Escritorio (${escapeHtml(item.desktopWidth)}×${escapeHtml(item.desktopHeight)})</span>
                 ${
                   item.tabletWidth
                     ? `<span class="media-package-tag">WebP Tablet (${escapeHtml(item.tabletWidth)}×${escapeHtml(item.tabletHeight)})</span>`
                     : ""
                 }
                 <span class="media-package-tag">WebP Móvil (${escapeHtml(item.mobileWidth)}×${escapeHtml(item.mobileHeight)})</span>
                 ${
                   item.svgBlob
                     ? `<span class="media-package-tag">${
                         item.svgPublishable ? "SVG Publicable" : "SVG (Respaldo WebP)"
                       }</span>`
                     : ""
                 }
               </div>`
            : ""
        }
        ${item.complexityWarning && !item.isResponsivePackage ? '<span class="input-hint">SVG seguro de complejidad elevada.</span>' : ""}
        ${item.originalSvg ? '<button type="button" class="btn-outline-sm btn-download-svg-original">Descargar SVG original</button>' : ""}
      </div>
      <div class="media-item-footer">
        <button type="button" class="btn-outline-sm btn-use-media">
          ${ICONS.plus}
          <span>Usar en banner</span>
        </button>
        ${
          !item.isBuiltin
            ? `
          <button type="button" class="card-action-btn card-action-btn--delete btn-del-media" aria-label="Eliminar ${escapeHtml(item.name)} de la biblioteca" title="Eliminar de la biblioteca">
            ${ICONS.trash}
          </button>
        `
            : `<span></span>`
        }
      </div>
    `;

      card.querySelector(".btn-use-media").addEventListener("click", () => onSelectMediaForBanner(item));
      card.querySelector(".btn-download-svg-original")?.addEventListener("click", () =>
        downloadSvg(item.originalSvg, item.originalSvgName)
      );
      card.querySelector(".btn-del-media")?.addEventListener("click", () => handleDeleteMedia(item));

      elements.mediaLibraryGrid.appendChild(card);
    });
  }

  async function loadMedia() {
    state.mediaList = await mediaStore.getMediaList();
    elements.tabCountMedia.textContent = state.mediaList.length;
    renderMediaLibraryGrid();
    scheduleMediaUrlCleanup();
  }

  function setupMediaLibrary() {
    elements.mediaLibraryUploadInput.addEventListener("change", async (e) => {
      if (e.target.files?.length) {
        try {
          showToast("Optimizando y subiendo imagen...", "info");
          const item = await storeUploadedImage(e.target.files[0]);
          if (!item) return;
          await loadMedia();
          showToast(
            item.complexityWarning ? "SVG guardado. Su complejidad puede ralentizar la portada." : "Imagen agregada a la biblioteca.",
            "success"
          );
        } catch (err) {
          showToast("Error: " + err.message, "error");
        } finally {
          e.target.value = "";
        }
      }
    });
  }

  function openMediaPickerModal(pickerTarget = "main") {
    state.mediaPickerTarget = typeof pickerTarget === "string" ? pickerTarget : "main";
    elements.modalMediaGrid.innerHTML = "";

    pickerMedia = state.mediaList;
    pickerMedia.forEach((item) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "media-picker-item";
      const dims = item.dimensions || (item.desktopWidth ? `${item.desktopWidth}×${item.desktopHeight}` : "1672×941");
      const size = item.sizeText || (item.desktopSize ? `${(item.desktopSize / 1024).toFixed(1)} KB` : "Optimizada");

      card.innerHTML = `
      <span class="media-picker-thumb">
        <img src="${escapeHtml(item.desktopImage || item.mobileImage || "")}" alt="${escapeHtml(item.name)}" loading="lazy">
      </span>
      <span class="media-picker-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
      <span class="media-picker-dims">${escapeHtml(dims)} · ${escapeHtml(size)}</span>
    `;

      card.addEventListener("click", () => {
        if (state.mediaPickerTarget === "layer") {
          onAddGraphicLayer(item);
          elements.modalMediaPicker.close();
        } else {
          onSelectMediaForBanner(item);
        }
      });

      elements.modalMediaGrid.appendChild(card);
    });

    elements.modalMediaPicker.showModal();
  }

  return {
    loadMedia,
    setupMediaLibrary,
    storeUploadedImage,
    openMediaPickerModal,
    getPickerMedia,
    clearPickerMedia,
  };
}
