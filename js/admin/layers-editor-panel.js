import { decodeImage, encodeCanvas, imageCanvas, isSvg } from "../image-media.js";
import {
  LayerHistoryManager,
  STRUCTURAL_LAYER_IDS,
  STRUCTURAL_LAYER_META,
  copyDesktopConfigToDevice,
  copyStructuralDesktopToDevice,
  createGraphicLayer,
  createLayerDescriptor,
  isStructuralLayerId,
  normalizeContentLayers,
  normalizeGraphicLayer,
  normalizeSingleStructuralLayer,
  resetStructuralLayer,
  resolveLayerForDevice,
  resolveStructuralLayerForDevice,
} from "../layers/layer-model.js";
import { escapeHtml } from "./ui-feedback.js";

/**
 * Controlador del editor visual de capas estructurales y decorativas, historial Undo/Redo e inspector.
 */
export function createLayersEditorPanel({
  state,
  elements,
  mediaStore,
  bannersStore,
  storeUploadedImage,
  loadMedia,
  openMediaPickerModal,
  showToast,
  scheduleMediaUrlCleanup,
  getActionEditor,
  getSceneStudio,
  getSceneHistoryState,
  updateWizardPreview,
  resizeWizardPreviewStage,
  goToWizardStep,
  validateStep,
}) {
  const layerHistory = new LayerHistoryManager(50);

  function getHistoryManager() {
    return layerHistory;
  }

  function ensureDraftContentLayers() {
    const alignment = elements.stepAlignment?.value || "left";
    state.wizard.draft.contentLayers = normalizeContentLayers(state.wizard.draft.contentLayers, alignment);
    return state.wizard.draft.contentLayers;
  }

  function previewLayerGeometry(id) {
    try {
      return elements.wizardPreviewIframe.contentWindow?.getLayerGeometry?.(id) || null;
    } catch {
      return null;
    }
  }

  function syncCompositionWarnings() {
    if (state.wizard.currentStep !== 5 || !elements.graphicLayersWarning) return;
    try {
      const warnings = elements.wizardPreviewIframe.contentWindow?.getCompositionWarnings?.();
      if (!warnings) return;
      elements.graphicLayersWarning.hidden = warnings.length === 0;
      elements.graphicLayersWarning.textContent = warnings.length ? "Advertencia de composición: " + warnings.join(" ") : "";
    } catch {}
  }

  function syncInspectorGeometry() {
    const g = previewLayerGeometry(state.wizard.selectedLayerId);
    if (!g) return;
    for (const [key, input, label] of [
      ["x", elements.layerCtrlX, elements.lblLayerX],
      ["y", elements.layerCtrlY, elements.lblLayerY],
      ["widthPct", elements.layerCtrlWidth, elements.lblLayerWidth],
    ]) {
      if (document.activeElement !== input) input.value = g[key];
      label.textContent = `${g[key]}%`;
    }
    if (g.textAlign && elements.layerCtrlTextAlign) elements.layerCtrlTextAlign.value = g.textAlign;
    syncCompositionWarnings();
  }

  function selectPreviewLayer(id) {
    try {
      elements.wizardPreviewIframe.contentWindow?.selectLayer?.(id);
    } catch {}
  }

  function updateUndoRedoButtons() {
    if (elements.veBtnUndo) elements.veBtnUndo.disabled = !layerHistory.canUndo();
    if (elements.veBtnRedo) elements.veBtnRedo.disabled = !layerHistory.canRedo();
  }

  function recordLayerHistorySnapshot() {
    ensureDraftContentLayers();
    layerHistory.record(
      state.wizard.draft.graphicLayers || [],
      state.wizard.selectedLayerId || null,
      state.wizard.draft.contentLayers,
      getSceneHistoryState()
    );
    updateUndoRedoButtons();
    scheduleMediaUrlCleanup();
  }

  function resetHistorySnapshot() {
    layerHistory.reset(
      state.wizard.draft.graphicLayers,
      state.wizard.selectedLayerId,
      state.wizard.draft.contentLayers,
      getSceneHistoryState()
    );
  }

  async function storeGraphicElementFile(file) {
    if (isSvg(file)) {
      return storeUploadedImage(file);
    }
    const validTypes = ["image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      throw new Error("El elemento gráfico debe ser un archivo PNG, WebP o SVG con transparencia.");
    }
    const img = await decodeImage(file);
    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    let blob = file;
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    if (longest > 1280) {
      const canvas = imageCanvas(img, 1280);
      width = canvas.width;
      height = canvas.height;
      blob = await encodeCanvas(canvas, file.type === "image/png" ? "image/png" : "image/webp", 0.92);
    }
    const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    return mediaStore.saveMediaItem({
      id: `media-${Date.now().toString(36)}-${suffix}`,
      name: file.name,
      format: blob.type,
      origWidth: img.naturalWidth,
      origHeight: img.naturalHeight,
      origSize: file.size,
      desktopBlob: blob,
      desktopWidth: width,
      desktopHeight: height,
      desktopSize: blob.size,
      createdAt: Date.now(),
    });
  }

  function addGraphicLayerFromMediaItem(item) {
    if (!Array.isArray(state.wizard.draft.graphicLayers)) {
      state.wizard.draft.graphicLayers = [];
    }
    const cleanName = (item.packageTitle || item.name || "Elemento").replace(/\.[^/.]+$/, "");
    const layer = createGraphicLayer({
      name: cleanName,
      mediaId: item.id,
      format: item.format || item.desktopBlob?.type || "image/png",
      blob: item.desktopBlob || null,
      src: item.desktopImage || item.mobileImage || "",
      naturalWidth: item.desktopWidth || 240,
      naturalHeight: item.desktopHeight || 240,
      alignment: elements.stepAlignment.value || "left",
      existingCount: state.wizard.draft.graphicLayers.length,
      existingLayers: state.wizard.draft.graphicLayers,
    });
    state.wizard.draft.graphicLayers.push(layer);
    state.wizard.selectedLayerId = layer.id;
    state.wizard.isDirty = true;
    recordLayerHistorySnapshot();
    renderGraphicLayersEditor();
    showToast(`Elemento «${layer.name}» añadido al banner`, "success");
  }

  function getSelectedLayerDescriptor() {
    const alignment = elements.stepAlignment?.value || "left";
    const device = elements.layerCtrlDevice?.value || "desktop";
    const selId = state.wizard.selectedLayerId;
    ensureDraftContentLayers();
    const descriptor =
      createLayerDescriptor(state.wizard.draft, selId, { alignment, device }) ||
      createLayerDescriptor(state.wizard.draft, state.wizard.draft.graphicLayers?.[0]?.id || "titleLine1", { alignment, device });
    return {
      isStructural: Boolean(descriptor?.isStructural),
      layer: descriptor?.raw || null,
      descriptor,
    };
  }

  function getSelectedGraphicLayer() {
    const desc = getSelectedLayerDescriptor();
    return desc.isStructural ? null : desc.layer;
  }

  function deleteGraphicLayerById(layerId, { askConfirm = true } = {}) {
    if (isStructuralLayerId(layerId)) return;
    const list = state.wizard.draft.graphicLayers || [];
    const target = list.find((l) => l.id === layerId);
    if (!target) return;
    if (askConfirm && !confirm(`¿Deseas eliminar el elemento adicional «${target.name}» del banner?`)) return;

    state.wizard.draft.graphicLayers = list.filter((l) => l.id !== layerId);
    if (state.wizard.draft.cinematic?.layers) delete state.wizard.draft.cinematic.layers[layerId];
    if (state.wizard.selectedLayerId === layerId) {
      state.wizard.selectedLayerId = state.wizard.draft.graphicLayers[0]?.id || "titleLine1";
    }
    state.wizard.isDirty = true;
    recordLayerHistorySnapshot();
    renderGraphicLayersEditor();
    showToast("Elemento adicional eliminado del banner", "info");
  }

  function duplicateGraphicLayerById(layerId) {
    if (isStructuralLayerId(layerId)) return;
    const list = state.wizard.draft.graphicLayers || [];
    const sel = list.find((l) => l.id === layerId);
    if (!sel) return;
    const random = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).slice(0, 4);
    const copy = normalizeGraphicLayer({
      ...structuredClone(sel),
      id: `${sel.id}-dup-${random}`,
      name: `${sel.name} (Copia)`,
      x: Math.min(92, sel.x + 5),
      y: Math.min(88, sel.y + 5),
      zIndex: (state.wizard.draft.graphicLayers?.length || 1) + 1,
    });
    state.wizard.draft.graphicLayers.push(copy);
    const tracks = state.wizard.draft.cinematic?.layers;
    if (tracks?.[layerId]) tracks[copy.id] = structuredClone(tracks[layerId]);
    state.wizard.selectedLayerId = copy.id;
    state.wizard.isDirty = true;
    recordLayerHistorySnapshot();
    renderGraphicLayersEditor();
    showToast(`Elemento duplicado como «${copy.name}»`, "success");
  }

  function reorderGraphicLayers(draggedId, targetId) {
    if (!draggedId || !targetId || draggedId === targetId) return;
    if (isStructuralLayerId(draggedId) || isStructuralLayerId(targetId)) return;
    const list = [...(state.wizard.draft.graphicLayers || [])].sort((a, b) => a.zIndex - b.zIndex);
    const fromIdx = list.findIndex((l) => l.id === draggedId);
    const toIdx = list.findIndex((l) => l.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    list.forEach((layer, index) => {
      layer.zIndex = index + 1;
    });
    state.wizard.draft.graphicLayers = list.map((l, idx) => normalizeGraphicLayer(l, idx));
    state.wizard.isDirty = true;
    recordLayerHistorySnapshot();
    renderGraphicLayersEditor();
  }

  function applyInteractiveLayerPatch(layerId, patch, device = "desktop", committed = false, fromCanvas = true) {
    const alignment = elements.stepAlignment.value || "left";
    const specific = device === "tablet" || device === "mobile";
    if (isStructuralLayerId(layerId)) {
      const contentMap = ensureDraftContentLayers();
      const idx = STRUCTURAL_LAYER_IDS.indexOf(layerId);
      const layer = normalizeSingleStructuralLayer(layerId, contentMap[layerId], alignment, idx);
      const g = previewLayerGeometry(layerId) || resolveStructuralLayerForDevice(layer, alignment, device, idx);
      let dest = layer;
      if (specific) {
        if (!layer.deviceOverrides[device].enabled) {
          layer.deviceOverrides[device] = {
            ...layer.deviceOverrides[device],
            ...g,
            enabled: true,
            sizeCustomized: false,
            alignmentCustomized: false,
          };
        }
        dest = layer.deviceOverrides[device];
      } else if (!layer.customized) {
        Object.assign(layer, g, { customized: true, sizeCustomized: false, alignmentCustomized: false });
      }
      Object.assign(dest, patch);
      if (patch.widthPct !== undefined) dest.sizeCustomized = true;
      if (patch.textAlign !== undefined) dest.alignmentCustomized = true;
      if (patch.buttonGapRem !== undefined) {
        contentMap.primaryButton.buttonGapRem = patch.buttonGapRem;
        if (specific) contentMap.primaryButton.deviceOverrides[device].buttonGapRem = patch.buttonGapRem;
      }
      contentMap[layerId] = normalizeSingleStructuralLayer(layerId, layer, alignment, idx);
    } else {
      const list = state.wizard.draft.graphicLayers || [];
      const idx = list.findIndex((l) => l.id === layerId);
      if (idx === -1) return;
      const layer = normalizeGraphicLayer(list[idx], idx);
      if (specific) {
        if (!layer.deviceOverrides[device].enabled) {
          layer.deviceOverrides[device] = {
            ...layer.deviceOverrides[device],
            ...resolveLayerForDevice(layer, device),
            enabled: true,
          };
        }
        Object.assign(layer.deviceOverrides[device], patch);
      } else {
        Object.assign(layer, patch);
      }
      list[idx] = normalizeGraphicLayer(layer, idx);
    }
    state.wizard.selectedLayerId = layerId;
    state.wizard.isDirty = true;
    if (committed) {
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    } else if (fromCanvas) {
      syncInspectorGeometry();
    } else {
      renderGraphicLayersEditor();
    }
  }

  function renderStep4LayersSummary(layers) {
    const summaryBox = elements.step4LayersSummary;
    const listEl = elements.step4LayersList;
    if (!summaryBox || !listEl) return;

    if (layers.length === 0) {
      summaryBox.hidden = true;
      listEl.innerHTML = "";
      return;
    }

    summaryBox.hidden = false;
    listEl.innerHTML = "";
    const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex);
    for (const layer of sorted) {
      const item = document.createElement("div");
      item.className = "step4-layer-pill";
      item.innerHTML = `
      ${layer.src ? `<img src="${escapeHtml(layer.src)}" alt="" class="step4-layer-pill__thumb">` : ""}
      <span class="step4-layer-pill__meta">
        <strong>${escapeHtml(layer.name)}</strong>
        <small>Posición inicial: X ${Math.round(layer.x)}% · Y ${Math.round(layer.y)}% · Tamaño ${Math.round(layer.widthPct)}%</small>
      </span>
      <button type="button" class="step4-layer-pill__del" title="Quitar elemento" aria-label="Quitar ${escapeHtml(layer.name)}">✕</button>
    `;
      item.querySelector(".step4-layer-pill__del").addEventListener("click", () => {
        deleteGraphicLayerById(layer.id, { askConfirm: false });
      });
      listEl.appendChild(item);
    }
  }

  function renderGraphicLayersEditor({ skipPreviewSync = false } = {}) {
    const layers = state.wizard.draft.graphicLayers || [];
    const alignment = elements.stepAlignment.value || "left";
    const contentMap = ensureDraftContentLayers();
    const structuralListEl = elements.structuralLayersList;
    const listEl = elements.graphicLayersList;
    const inspector = elements.graphicLayerInspector;
    const warningEl = elements.graphicLayersWarning;
    const emptyNote = elements.veEmptyLayersNote;
    const noSelectionEl = elements.veNoSelection;
    const editDevice = elements.layerCtrlDevice?.value || "desktop";

    renderStep4LayersSummary(layers);
    updateUndoRedoButtons();

    if (!listEl || !inspector) return;

    const actions = getActionEditor().read();
    const configured = STRUCTURAL_LAYER_IDS.filter((id) => {
      if (id === "titleLine2") return Boolean(elements.stepTitle2.value.trim());
      if (id === "primaryButton") return Boolean(actions.buttonText && actions.buttonDestination !== "none");
      if (id === "secondaryButton") {
        return Boolean(actions.secondaryEnabled && actions.secondaryButton?.text && actions.secondaryButton?.destination !== "none");
      }
      return true;
    });
    const validSelection =
      configured.includes(state.wizard.selectedLayerId) || layers.some((l) => l.id === state.wizard.selectedLayerId);
    if (!validSelection) {
      state.wizard.selectedLayerId = layers[0]?.id || "titleLine1";
    }

    if (structuralListEl) {
      structuralListEl.innerHTML = "";
      STRUCTURAL_LAYER_IDS.forEach((sId, idx) => {
        if (!configured.includes(sId)) return;
        const sLayer = contentMap[sId];
        const meta = STRUCTURAL_LAYER_META[sId];
        const resolved = resolveStructuralLayerForDevice(sLayer, alignment, editDevice, idx);
        const isSelected = state.wizard.selectedLayerId === sId;

        const row = document.createElement("div");
        row.className =
          "ve-layer-row ve-layer-row--structural" +
          (isSelected ? " is-selected" : "") +
          (!sLayer.visible ? " is-hidden-layer" : "");
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", isSelected ? "true" : "false");
        row.dataset.layerId = sId;

        const badgeText = meta.kind === "button" ? "BTN" : "TXT";
        const isLayerPositioned =
          editDevice === "desktop"
            ? sLayer.customized
            : editDevice === "tablet"
              ? Boolean(sLayer.deviceOverrides?.tablet?.enabled || sLayer.customized)
              : Boolean(sLayer.deviceOverrides?.[editDevice]?.enabled);
        row.innerHTML = `
        <span class="ve-layer-row__badge" aria-hidden="true">${badgeText}</span>
        <div class="ve-layer-row__info">
          <span class="ve-layer-row__name">${escapeHtml(meta.name)}</span>
          <span class="ve-layer-row__meta">${isLayerPositioned ? `X ${Math.round(resolved.x)}% · Y ${Math.round(resolved.y)}%` : "Composición automática"}${!sLayer.visible ? " · Oculto" : ""}</span>
        </div>
        <div class="ve-layer-row__actions">
          <button type="button" class="ve-layer-row__btn btn-row-vis" aria-label="${sLayer.visible ? "Ocultar" : "Mostrar"} ${escapeHtml(meta.name)}" title="${sLayer.visible ? "Ocultar capa" : "Mostrar capa"}">
            <span aria-hidden="true">${sLayer.visible ? "👁" : "🚫"}</span>
          </button>
          <button type="button" class="ve-layer-row__btn btn-row-reset" aria-label="Restaurar posición original de ${escapeHtml(meta.name)}" title="Restaurar posición original"><span aria-hidden="true">↺</span></button>
        </div>
      `;

        row.addEventListener("click", (e) => {
          if (e.target.closest(".ve-layer-row__actions")) return;
          state.wizard.selectedLayerId = sId;
          selectPreviewLayer(sId);
          renderGraphicLayersEditor({ skipPreviewSync: true });
        });

        row.querySelector(".btn-row-vis").addEventListener("click", (e) => {
          e.stopPropagation();
          sLayer.visible = !sLayer.visible;
          state.wizard.isDirty = true;
          recordLayerHistorySnapshot();
          renderGraphicLayersEditor();
        });

        row.querySelector(".btn-row-reset").addEventListener("click", (e) => {
          e.stopPropagation();
          contentMap[sId] = resetStructuralLayer(sId, alignment);
          state.wizard.selectedLayerId = sId;
          state.wizard.isDirty = true;
          recordLayerHistorySnapshot();
          renderGraphicLayersEditor();
          showToast(`«${meta.name}» restaurado a su posición original`, "info");
        });

        structuralListEl.appendChild(row);
      });
    }

    listEl.innerHTML = "";
    if (emptyNote) emptyNote.hidden = layers.length > 0;
    const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex);
    let draggedLayerId = null;

    for (const layer of sorted) {
      const isSelected = layer.id === state.wizard.selectedLayerId;
      const row = document.createElement("div");
      row.className =
        "ve-layer-row ve-layer-row--graphic" + (isSelected ? " is-selected" : "") + (!layer.visible ? " is-hidden-layer" : "");
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", isSelected ? "true" : "false");
      row.dataset.layerId = layer.id;
      row.draggable = true;

      row.innerHTML = `
      <span class="ve-layer-row__drag" title="Arrastrar para reordenar" aria-hidden="true">⋮⋮</span>
      ${layer.src ? `<img src="${escapeHtml(layer.src)}" alt="" class="ve-layer-row__thumb">` : ""}
      <div class="ve-layer-row__info">
        <span class="ve-layer-row__name">${escapeHtml(layer.name)}</span>
        <span class="ve-layer-row__meta">Capa #${layer.zIndex} · ${Math.round(layer.widthPct)}%${!layer.visible ? " · Oculto" : ""}</span>
      </div>
      <div class="ve-layer-row__actions">
        <button type="button" class="ve-layer-row__btn btn-row-vis" aria-label="${layer.visible ? "Ocultar" : "Mostrar"} ${escapeHtml(layer.name)}" title="${layer.visible ? "Ocultar capa" : "Mostrar capa"}">
          <span aria-hidden="true">${layer.visible ? "👁" : "🚫"}</span>
        </button>
        <button type="button" class="ve-layer-row__btn btn-row-dup" aria-label="Duplicar ${escapeHtml(layer.name)}" title="Duplicar capa"><span aria-hidden="true">⧉</span></button>
        <button type="button" class="ve-layer-row__btn ve-layer-row__btn--danger btn-row-del" aria-label="Eliminar ${escapeHtml(layer.name)}" title="Eliminar capa"><span aria-hidden="true">✕</span></button>
      </div>
    `;

      row.addEventListener("click", (e) => {
        if (e.target.closest(".ve-layer-row__actions")) return;
        state.wizard.selectedLayerId = layer.id;
        selectPreviewLayer(layer.id);
        renderGraphicLayersEditor({ skipPreviewSync: true });
      });

      row.querySelector(".btn-row-vis").addEventListener("click", (e) => {
        e.stopPropagation();
        layer.visible = !layer.visible;
        state.wizard.isDirty = true;
        recordLayerHistorySnapshot();
        renderGraphicLayersEditor();
      });

      row.querySelector(".btn-row-dup").addEventListener("click", (e) => {
        e.stopPropagation();
        duplicateGraphicLayerById(layer.id);
      });

      row.querySelector(".btn-row-del").addEventListener("click", (e) => {
        e.stopPropagation();
        deleteGraphicLayerById(layer.id, { askConfirm: true });
      });

      row.addEventListener("dragstart", (e) => {
        draggedLayerId = layer.id;
        row.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", layer.id);
        }
      });

      row.addEventListener("dragend", () => {
        draggedLayerId = null;
        row.classList.remove("is-dragging");
        listEl.querySelectorAll(".ve-layer-row").forEach((r) => r.classList.remove("is-drag-target"));
      });

      row.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (draggedLayerId && draggedLayerId !== layer.id) {
          row.classList.add("is-drag-target");
        }
      });

      row.addEventListener("dragleave", () => {
        row.classList.remove("is-drag-target");
      });

      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("is-drag-target");
        const sourceId = draggedLayerId || e.dataTransfer?.getData("text/plain");
        if (sourceId && sourceId !== layer.id) {
          reorderGraphicLayers(sourceId, layer.id);
        }
      });

      listEl.appendChild(row);
    }

    const { isStructural, layer: selected, descriptor } = getSelectedLayerDescriptor();
    if (!selected || !descriptor) {
      inspector.hidden = true;
      if (noSelectionEl) noSelectionEl.hidden = false;
      return;
    }

    inspector.hidden = false;
    if (noSelectionEl) noSelectionEl.hidden = true;

    const isDeviceSpecific = editDevice === "tablet" || editDevice === "mobile";
    if (elements.layerDeviceOverrideBox) {
      elements.layerDeviceOverrideBox.hidden = !isDeviceSpecific;
    }
    const overrideEnabled = isDeviceSpecific && Boolean(selected.deviceOverrides?.[editDevice]?.enabled);
    if (elements.layerCtrlDeviceOverride) {
      elements.layerCtrlDeviceOverride.checked = overrideEnabled;
    }

    const effective = descriptor.resolve(editDevice);

    if (isStructural) {
      const meta = STRUCTURAL_LAYER_META[selected.id] || STRUCTURAL_LAYER_META.category;
      if (elements.layerInspectorThumb) {
        elements.layerInspectorThumb.hidden = true;
        elements.layerInspectorThumb.removeAttribute("src");
      }
      if (elements.layerInspectorKind) {
        elements.layerInspectorKind.textContent = meta.kind === "button" ? "Capa estructural · Botón" : "Capa estructural · Texto";
      }
      elements.layerCtrlName.value = meta.name;
      elements.layerCtrlName.readOnly = true;
      elements.layerCtrlWidth.min = "3";
      elements.layerCtrlWidth.max = "98";
      if (elements.lblLayerWidthTitle) {
        elements.lblLayerWidthTitle.textContent = meta.kind === "button" ? "Ancho relativo del botón" : "Ancho relativo del bloque";
      }

      if (elements.fieldLayerTextAlign) {
        elements.fieldLayerTextAlign.hidden = false;
        if (elements.lblLayerAlignTitle) {
          elements.lblLayerAlignTitle.textContent = meta.kind === "button" ? "Alineación del botón" : "Alineación del texto";
        }
        if (elements.layerCtrlTextAlign) {
          elements.layerCtrlTextAlign.value = effective.textAlign || "left";
        }
      }

      if (elements.fieldLayerBtnGap) {
        const isBtn = meta.kind === "button";
        elements.fieldLayerBtnGap.hidden = !isBtn;
        if (isBtn && elements.layerCtrlBtnGap) {
          const gapVal = effective.buttonGapRem ?? 0.7;
          elements.layerCtrlBtnGap.value = gapVal;
          if (elements.lblLayerBtnGap) elements.lblLayerBtnGap.textContent = `${gapVal} rem`;
        }
      }

      if (elements.btnLayerDuplicate) elements.btnLayerDuplicate.hidden = true;
      if (elements.btnLayerDelete) elements.btnLayerDelete.hidden = true;
    } else {
      if (elements.layerInspectorThumb) {
        if (selected.src) {
          elements.layerInspectorThumb.src = selected.src;
          elements.layerInspectorThumb.hidden = false;
        } else {
          elements.layerInspectorThumb.hidden = true;
        }
      }
      if (elements.layerInspectorKind) {
        elements.layerInspectorKind.textContent = "Elemento gráfico adicional";
      }
      elements.layerCtrlName.value = selected.name;
      elements.layerCtrlName.readOnly = false;
      elements.layerCtrlWidth.min = "3";
      elements.layerCtrlWidth.max = "45";
      if (elements.lblLayerWidthTitle) {
        elements.lblLayerWidthTitle.textContent = "Tamaño (Ancho relativo)";
      }

      if (elements.fieldLayerTextAlign) elements.fieldLayerTextAlign.hidden = true;
      if (elements.fieldLayerBtnGap) elements.fieldLayerBtnGap.hidden = true;
      if (elements.btnLayerDuplicate) elements.btnLayerDuplicate.hidden = false;
      if (elements.btnLayerDelete) elements.btnLayerDelete.hidden = false;
    }

    elements.layerCtrlX.value = effective.x;
    elements.lblLayerX.textContent = `${effective.x}%`;
    elements.layerCtrlY.value = effective.y;
    elements.lblLayerY.textContent = `${effective.y}%`;
    elements.layerCtrlWidth.value = effective.widthPct;
    elements.lblLayerWidth.textContent = `${effective.widthPct}%`;
    elements.layerCtrlOpacity.value = selected.opacity ?? 100;
    elements.lblLayerOpacity.textContent = `${selected.opacity ?? 100}%`;

    if (elements.btnLayerToggleVis) {
      elements.btnLayerToggleVis.textContent = selected.visible ? "Ocultar" : "Mostrar";
    }

    if (warningEl && state.wizard.currentStep !== 5) warningEl.hidden = true;
    if (state.wizard.currentStep === 5) getSceneStudio()?.refresh();

    if (!skipPreviewSync && (state.wizard.currentStep === 5 || state.wizard.currentStep === 6)) {
      updateWizardPreview();
    } else if (state.wizard.currentStep === 5) {
      syncInspectorGeometry();
    }
  }

  function setupGraphicLayersControls() {
    const handleFileUpload = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const stored = await storeGraphicElementFile(file);
        if (!stored) return;
        await loadMedia();
        const resolvedItem = state.mediaList.find((m) => m.id === stored.id) || bannersStore.resolveBannerMedia(stored, stored);
        addGraphicLayerFromMediaItem(resolvedItem);
      } catch (err) {
        showToast("Error al añadir elemento gráfico: " + err.message, "error");
      } finally {
        e.target.value = "";
      }
    };

    elements.layerFileInput?.addEventListener("change", handleFileUpload);
    elements.veLayerFileInput?.addEventListener("change", handleFileUpload);

    elements.btnAddLayerFromLibrary?.addEventListener("click", () => openMediaPickerModal("layer"));
    elements.veBtnAddLibrary?.addEventListener("click", () => openMediaPickerModal("layer"));

    elements.btnGoVisualEditor?.addEventListener("click", () => {
      if (validateStep(4)) goToWizardStep(5);
    });

    elements.btnSkipToStep6?.addEventListener("click", () => {
      if (validateStep(4)) goToWizardStep(6);
    });

    const applyHistorySnap = (snap) => {
      if (!snap) return;
      state.wizard.draft.graphicLayers = snap.graphicLayers || snap;
      if (snap.contentLayers) state.wizard.draft.contentLayers = snap.contentLayers;
      if (snap.scene) Object.assign(state.wizard.draft, snap.scene);
      if (
        snap.selectedLayerId &&
        (isStructuralLayerId(snap.selectedLayerId) || state.wizard.draft.graphicLayers.some((l) => l.id === snap.selectedLayerId))
      ) {
        state.wizard.selectedLayerId = snap.selectedLayerId;
      }
      state.wizard.isDirty = true;
      renderGraphicLayersEditor();
    };

    const performUndo = () => applyHistorySnap(layerHistory.undo());
    const performRedo = () => applyHistorySnap(layerHistory.redo());

    elements.veBtnUndo?.addEventListener("click", performUndo);
    elements.veBtnRedo?.addEventListener("click", performRedo);

    window.addEventListener("keydown", (e) => {
      if (state.activeTab !== "wizard" || state.wizard.currentStep !== 5) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        performUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        e.preventDefault();
        performRedo();
      }
    });

    elements.veToggleSnap?.addEventListener("change", (e) => {
      state.wizard.veSnapEnabled = e.target.checked;
      updateWizardPreview();
    });
    elements.veToggleGuides?.addEventListener("change", (e) => {
      state.wizard.veShowGuides = e.target.checked;
      updateWizardPreview();
    });
    elements.veToggleGrid?.addEventListener("change", (e) => {
      state.wizard.veShowGrid = e.target.checked;
      updateWizardPreview();
    });
    elements.veToggleClean?.addEventListener("change", (e) => {
      state.wizard.veCleanView = e.target.checked;
      updateWizardPreview();
    });

    elements.veBtnFullscreen?.addEventListener("click", () => {
      if (!elements.visualEditorCard) return;
      const isFull = elements.visualEditorCard.classList.toggle("is-fullscreen");
      elements.veBtnFullscreen.textContent = isFull ? "Salir de pantalla completa" : "Pantalla completa";
      requestAnimationFrame(() => resizeWizardPreviewStage());
    });

    elements.veBtnResetAll?.addEventListener("click", () => {
      if (
        !confirm(
          "¿Deseas restablecer la posición, tamaño y opacidad de todas las capas (textos, botones y elementos adicionales) a sus valores iniciales?"
        )
      ) {
        return;
      }
      const alignment = elements.stepAlignment.value || "left";
      state.wizard.draft.contentLayers = normalizeContentLayers(null, alignment);
      const layers = state.wizard.draft.graphicLayers || [];
      state.wizard.draft.graphicLayers = layers.map((layer, idx) => {
        const fresh = createGraphicLayer({ ...layer, alignment, existingCount: idx });
        return normalizeGraphicLayer(
          {
            ...layer,
            x: fresh.x,
            y: fresh.y,
            widthPct: fresh.widthPct,
            opacity: 100,
            visible: true,
            deviceOverrides: {
              tablet: { enabled: false, x: fresh.x, y: fresh.y, widthPct: Math.min(35, Math.round(fresh.widthPct * 1.15)) },
              mobile: { enabled: false, x: fresh.x, y: fresh.y, widthPct: Math.min(40, Math.round(fresh.widthPct * 1.35)) },
            },
          },
          idx
        );
      });
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
      showToast("Todas las capas del banner fueron restablecidas", "info");
    });

    elements.layerCtrlName?.addEventListener("input", () => {
      const sel = getSelectedGraphicLayer();
      if (!sel) return;
      sel.name = elements.layerCtrlName.value.trim() || "Elemento";
      state.wizard.isDirty = true;
      renderGraphicLayersEditor();
    });
    elements.layerCtrlName?.addEventListener("change", () => {
      if (getSelectedGraphicLayer()) recordLayerHistorySnapshot();
    });

    elements.layerCtrlDevice?.addEventListener("change", () => {
      const mode = elements.layerCtrlDevice.value || "desktop";
      for (const btn of [elements.veDeviceDesktop, elements.btnDeviceDesktop]) btn?.classList.toggle("is-selected", mode === "desktop");
      for (const btn of [elements.veDeviceTablet, elements.btnDeviceTablet]) btn?.classList.toggle("is-selected", mode === "tablet");
      for (const btn of [elements.veDeviceMobile, elements.btnDeviceMobile]) btn?.classList.toggle("is-selected", mode === "mobile");
      elements.wizardPreviewStage.dataset.mode = mode;
      resizeWizardPreviewStage();
      renderGraphicLayersEditor();
    });

    elements.layerCtrlDeviceOverride?.addEventListener("change", (e) => {
      const { isStructural, layer: sel } = getSelectedLayerDescriptor();
      const dev = elements.layerCtrlDevice?.value;
      if (!sel || (dev !== "tablet" && dev !== "mobile")) return;
      if (e.target.checked && isStructural) {
        const current = previewLayerGeometry(sel.id);
        if (current) Object.assign(sel.deviceOverrides[dev], current, { sizeCustomized: false, alignmentCustomized: false });
      }
      sel.deviceOverrides[dev].enabled = e.target.checked;
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    });

    const copySelectedLayerToDevice = (targetDevice) => {
      const { isStructural, layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      const alignment = elements.stepAlignment.value || "left";
      if (isStructural) {
        const contentMap = ensureDraftContentLayers();
        if (!sel.customized) {
          contentMap[sel.id].deviceOverrides[targetDevice].enabled = false;
        } else {
          contentMap[sel.id] = copyStructuralDesktopToDevice(sel, alignment, targetDevice);
        }
      } else {
        const idx = state.wizard.draft.graphicLayers.findIndex((l) => l.id === sel.id);
        if (idx === -1) return;
        state.wizard.draft.graphicLayers[idx] = copyDesktopConfigToDevice(sel, targetDevice);
      }
      if (elements.layerCtrlDevice) elements.layerCtrlDevice.value = targetDevice;
      elements.wizardPreviewStage.dataset.mode = targetDevice;
      elements.veDeviceDesktop?.classList.toggle("is-selected", targetDevice === "desktop");
      elements.veDeviceTablet?.classList.toggle("is-selected", targetDevice === "tablet");
      elements.veDeviceMobile?.classList.toggle("is-selected", targetDevice === "mobile");
      resizeWizardPreviewStage();
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
      showToast(`Configuración de Escritorio copiada a ${targetDevice === "tablet" ? "Tablet" : "Móvil"}`, "success");
    };

    elements.btnLayerCopyToTablet?.addEventListener("click", () => copySelectedLayerToDevice("tablet"));
    elements.btnLayerCopyToMobile?.addEventListener("click", () => copySelectedLayerToDevice("mobile"));

    const onGeomInput = (event, commitHistory = false) => {
      const { layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      const dev = elements.layerCtrlDevice?.value || "desktop";
      const input = event.target;
      if (input === elements.layerCtrlOpacity) {
        sel.opacity = input.valueAsNumber;
        state.wizard.isDirty = true;
        if (commitHistory) recordLayerHistorySnapshot();
        renderGraphicLayersEditor();
        return;
      }
      const fields = new Map([
        [elements.layerCtrlX, "x"],
        [elements.layerCtrlY, "y"],
        [elements.layerCtrlWidth, "widthPct"],
        [elements.layerCtrlBtnGap, "buttonGapRem"],
        [elements.layerCtrlTextAlign, "textAlign"],
      ]);
      const field = fields.get(input);
      if (!field) return;
      applyInteractiveLayerPatch(sel.id, { [field]: field === "textAlign" ? input.value : input.valueAsNumber }, dev, commitHistory, false);
    };
    [elements.layerCtrlX, elements.layerCtrlY, elements.layerCtrlWidth, elements.layerCtrlOpacity, elements.layerCtrlBtnGap].forEach(
      (inp) => {
        inp?.addEventListener("input", (e) => onGeomInput(e, false));
        inp?.addEventListener("change", (e) => onGeomInput(e, true));
      }
    );
    elements.layerCtrlTextAlign?.addEventListener("change", (e) => onGeomInput(e, true));

    elements.btnLayerCenterH?.addEventListener("click", () => {
      const { layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      applyInteractiveLayerPatch(sel.id, { x: 50 }, elements.layerCtrlDevice?.value || "desktop", true);
    });
    elements.btnLayerCenterV?.addEventListener("click", () => {
      const { layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      applyInteractiveLayerPatch(sel.id, { y: 50 }, elements.layerCtrlDevice?.value || "desktop", true);
    });
    elements.btnLayerCenter?.addEventListener("click", () => {
      const { layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      applyInteractiveLayerPatch(sel.id, { x: 50, y: 50 }, elements.layerCtrlDevice?.value || "desktop", true);
    });

    elements.btnLayerReset?.addEventListener("click", () => {
      const { isStructural, layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      const alignment = elements.stepAlignment.value || "left";
      if (isStructural) {
        const contentMap = ensureDraftContentLayers();
        contentMap[sel.id] = resetStructuralLayer(sel.id, alignment);
        state.wizard.isDirty = true;
        recordLayerHistorySnapshot();
        renderGraphicLayersEditor();
        showToast(`«${sel.name}» restaurado a su posición original`, "info");
        return;
      }

      const list = state.wizard.draft.graphicLayers || [];
      const idx = list.findIndex((l) => l.id === sel.id);
      if (idx === -1) return;
      const fresh = createGraphicLayer({ ...sel, alignment, existingCount: idx });
      const dev = elements.layerCtrlDevice?.value || "desktop";
      if ((dev === "tablet" || dev === "mobile") && sel.deviceOverrides?.[dev]?.enabled) {
        sel.deviceOverrides[dev].x = fresh.x;
        sel.deviceOverrides[dev].y = fresh.y;
        sel.deviceOverrides[dev].widthPct = fresh.widthPct;
      } else {
        sel.x = fresh.x;
        sel.y = fresh.y;
        sel.widthPct = fresh.widthPct;
        sel.opacity = 100;
      }
      list[idx] = normalizeGraphicLayer(sel, idx);
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
      showToast(`Elemento «${sel.name}» restablecido`, "info");
    });

    elements.btnLayerUp?.addEventListener("click", () => {
      const { layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      sel.zIndex = Math.min(50, (sel.zIndex || 1) + 1);
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    });
    elements.btnLayerDown?.addEventListener("click", () => {
      const { layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      sel.zIndex = Math.max(1, (sel.zIndex || 1) - 1);
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    });
    elements.btnLayerToggleVis?.addEventListener("click", () => {
      const { layer: sel } = getSelectedLayerDescriptor();
      if (!sel) return;
      sel.visible = !sel.visible;
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    });
    elements.btnLayerDuplicate?.addEventListener("click", () => {
      const sel = getSelectedGraphicLayer();
      if (sel) duplicateGraphicLayerById(sel.id);
    });
    elements.btnLayerDelete?.addEventListener("click", () => {
      const sel = getSelectedGraphicLayer();
      if (sel) deleteGraphicLayerById(sel.id, { askConfirm: true });
    });
  }

  return {
    getHistoryManager,
    renderGraphicLayersEditor,
    setupGraphicLayersControls,
    applyInteractiveLayerPatch,
    recordLayerHistorySnapshot,
    resetHistorySnapshot,
    addGraphicLayerFromMediaItem,
    syncInspectorGeometry,
  };
}
