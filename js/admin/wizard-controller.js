import { setupActionEditor } from "../action-editor.js";
import { setupFramingEditor } from "../framing-editor.js";
import { createGraphicLayer, normalizeContentLayers, normalizeGraphicLayer, STRUCTURAL_LAYER_META } from "../layers/layer-model.js";
import { PREVIEW_VIEWPORTS, resolveCompatiblePhotoMotion } from "../photo-framing.js";
import { normalizeScene } from "../scene-config.js";
import { setupSceneStudio } from "../scene-studio.js";
import { VISUAL_TEMPLATES } from "./admin-state.js";

/**
 * Controlador del Asistente de 6 pasos (Wizard), vista previa compartida y guardado de banners.
 */
export function createWizardController({
  state,
  elements,
  bannersStore,
  getStoreUploadedImage,
  loadMedia,
  openMediaPickerModal,
  switchTab,
  showToast,
  scheduleMediaUrlCleanup,
  setPreviewBanner,
  layersPanel,
}) {
  let uploadVersion = 0;
  let imageBusy = false;
  let bannerCommit = null;
  let framingEditor;
  let actionEditor;
  let sceneStudio;
  let scenePreviewVersion = 0;
  let resizeWizardPreviewStage = () => {};

  const getActionEditor = () => actionEditor;
  const getSceneStudio = () => sceneStudio;
  const getBannerCommit = () => bannerCommit;
  const getScenePreviewVersion = () => scenePreviewVersion;

  function sceneHistoryState() {
    const { cinematic = null, videoBlob = null, videoName = "", videoRevision = null } = state.wizard.draft;
    return { cinematic, videoBlob, videoName, videoRevision };
  }

  function mountWizardStage(mount) {
    const stage = elements.wizardPreviewStage;
    if (!mount || stage.parentElement === mount) return;
    if (typeof mount.moveBefore === "function") mount.moveBefore(stage, null);
    else mount.append(stage);
  }

  function updateMotionCompatibilityHint() {
    if (!elements.stepMotionCompatHint || !framingEditor) return;
    const { desktop } = framingEditor.read();
    const deskFrame = document.querySelector('.image-edit-frame[data-device="desktop"]');
    const isSeparated = Boolean(deskFrame?.hasAttribute("data-separated"));
    const isAutoCover = deskFrame ? deskFrame.hasAttribute("data-auto-cover") : true;
    const res = resolveCompatiblePhotoMotion(elements.stepPhotoMotion.value, desktop.fit, isSeparated, isAutoCover);
    if (res.adjusted) {
      elements.stepMotionCompatHint.textContent = res.reason;
      elements.stepMotionCompatHint.style.color = "var(--rose)";
    } else {
      elements.stepMotionCompatHint.textContent =
        "Movimiento continuo de cámara sobre la fotografía durante la exposición del banner.";
      elements.stepMotionCompatHint.style.color = "";
    }
  }

  function applyVisualTemplate(templateKey, { fromAutoDetection = false } = {}) {
    const tpl = VISUAL_TEMPLATES[templateKey];
    if (!tpl || templateKey === "custom") {
      if (elements.stepVisualTemplate) elements.stepVisualTemplate.value = "custom";
      if (elements.stepTemplateHint) elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.custom.description;
      return;
    }

    if (elements.stepVisualTemplate) elements.stepVisualTemplate.value = templateKey;
    elements.stepPhotoMotion.value = tpl.photoMotion;
    elements.stepAnimation.value = tpl.animation;
    elements.stepOverlayOpacity.value = tpl.overlayOpacity;
    elements.lblOverlayOp.textContent = tpl.overlayOpacity + "%";
    elements.stepDuration.value = tpl.durationSec;
    elements.lblDuration.textContent = tpl.durationSec + " s";
    state.wizard.draft.overlaySpread = tpl.overlaySpread;
    state.wizard.draft.visualTemplate = templateKey;

    if (framingEditor && tpl.autoLayout) {
      framingEditor.setAutoLayout(tpl.autoLayout);
    }

    if (elements.stepTemplateHint) {
      elements.stepTemplateHint.textContent = fromAutoDetection
        ? `${tpl.description} (Sugerida automáticamente según las proporciones de la imagen; puedes cambiarla).`
        : tpl.description;
    }

    state.wizard.manualAppearance = false;
    updateMotionCompatibilityHint();
  }

  function handleDetectedImageAspect(aspect) {
    state.wizard.draft.detectedAspect = aspect;
    updateMotionCompatibilityHint();
    if (state.wizard.isEditing || state.wizard.manualAppearance) return;

    const isVerticalOrSquare = aspect <= 1.15;
    const targetTemplate = isVerticalOrSquare ? "poster" : "cinematic";
    if (state.wizard.draft.lastAutoTemplate === targetTemplate) return;
    state.wizard.draft.lastAutoTemplate = targetTemplate;

    applyVisualTemplate(targetTemplate, { fromAutoDetection: true });
  }

  function displayWizardImagePreview(name, desktopUrl, tabletUrl, mobileUrl, deskInfo, tabInfo, mobInfo) {
    elements.previewImgName.textContent = name;
    elements.previewImgDesktopThumb.src = desktopUrl;
    if (elements.previewImgTabletThumb) {
      elements.previewImgTabletThumb.onerror = () => {
        if (desktopUrl && elements.previewImgTabletThumb.getAttribute("src") !== desktopUrl) {
          elements.previewImgTabletThumb.src = desktopUrl;
        }
      };
      elements.previewImgTabletThumb.src = tabletUrl || desktopUrl;
    }
    elements.previewImgMobileThumb.onerror = () => {
      if (desktopUrl && elements.previewImgMobileThumb.getAttribute("src") !== desktopUrl) {
        elements.previewImgMobileThumb.src = desktopUrl;
      }
    };
    elements.previewImgMobileThumb.src = mobileUrl;
    elements.previewDesktopInfo.textContent = deskInfo;
    if (elements.previewTabletInfo) elements.previewTabletInfo.textContent = tabInfo;
    elements.previewMobileInfo.textContent = mobInfo;

    elements.singleDropzone.hidden = true;
    elements.imageProcessedPreview.hidden = false;
    framingEditor.refresh();
  }

  function configureWizardVariantSelector(item) {
    const box = elements.wizardVariantSelectorBox;
    const select = elements.stepMediaVariant;
    const hint = elements.stepMediaVariantHint;
    if (!box || !select) return;

    const isPkg = Boolean(item?.isResponsivePackage || item?.tabletBlob || item?.tabletImage || item?.svgBlob || item?.svgImage);
    if (!isPkg) {
      box.hidden = true;
      select.value = "auto";
      state.wizard.draft.preferredVariant = "auto";
      return;
    }

    box.hidden = false;
    const tabOpt = select.querySelector('option[value="tablet"]');
    if (tabOpt) {
      const hasTab = Boolean(item?.tabletBlob || item?.tabletImage);
      tabOpt.disabled = !hasTab;
      tabOpt.textContent = hasTab
        ? `Forzar WebP Tablet (${item.tabletWidth || 1280}×${item.tabletHeight || ""})`
        : "Forzar WebP Tablet (No incluida en paquete anterior)";
    }

    const svgOpt = select.querySelector('option[value="svg"]');
    const hasSvg = Boolean(item?.svgBlob || item?.svgImage);
    const canPublishSvg = Boolean(item?.svgPublishable && hasSvg);
    if (svgOpt) {
      svgOpt.hidden = !hasSvg;
      svgOpt.disabled = !canPublishSvg;
      svgOpt.textContent = canPublishSvg
        ? "SVG vectorial (Paquete anterior)"
        : "SVG vectorial (Complejidad elevada — Respaldo WebP activo)";
    }

    const pref = state.wizard.draft.preferredVariant === "webp" ? "auto" : state.wizard.draft.preferredVariant || "auto";
    if (pref === "svg" && canPublishSvg) {
      select.value = "svg";
    } else if (["desktop", "tablet", "mobile"].includes(pref)) {
      select.value = pref;
    } else {
      select.value = "auto";
      state.wizard.draft.preferredVariant = "auto";
    }

    if (hint) {
      hint.textContent =
        "Selecciona automáticamente WebP escritorio (> 1024 px), WebP tablet (≤ 1024 px) o WebP móvil (≤ 640 px) sin descargar todas las variantes simultáneamente.";
    }
  }

  function refreshWizardVariantDisplay() {
    const d = state.wizard.draft;
    const pref = d.preferredVariant === "webp" ? "auto" : d.preferredVariant || "auto";
    const useSvg = pref === "svg" && d.svgPublishable && d.svgImage;
    const vectorOnly = !d.isResponsivePackage && (d.desktopBlob?.type === "image/svg+xml" || d.mobileBlob?.type === "image/svg+xml");

    const badgeEl = document.getElementById("preview-badge-status");
    if (badgeEl) {
      badgeEl.textContent = useSvg
        ? "Paquete Responsive · SVG Activo"
        : d.isResponsivePackage
          ? "Paquete Responsive WebP (3 versiones)"
          : vectorOnly
            ? "SVG vectorial"
            : "WebP Optimizado";
    }

    const deskUrl = useSvg
      ? d.svgImage
      : pref === "tablet" && d.tabletImage
        ? d.tabletImage
        : pref === "mobile" && d.mobileImage
          ? d.mobileImage
          : d.desktopImage || d.tabletImage || d.mobileImage;
    const tabUrl = useSvg
      ? d.svgImage
      : pref === "desktop" && d.desktopImage
        ? d.desktopImage
        : pref === "mobile" && d.mobileImage
          ? d.mobileImage
          : d.tabletImage || d.desktopImage || d.mobileImage;
    const mobUrl = useSvg
      ? d.svgImage
      : pref === "desktop" && d.desktopImage
        ? d.desktopImage
        : pref === "tablet" && d.tabletImage
          ? d.tabletImage
          : d.mobileImage || d.tabletImage || d.desktopImage;

    const deskInfo = useSvg ? d.svgInfoText || "Variante SVG vectorial" : d.deskInfoText || "Escritorio asignado";
    const tabInfo = useSvg
      ? "Escalable vectorial (SVG)"
      : pref === "desktop"
        ? d.deskInfoText || "Forzada variante escritorio"
        : pref === "mobile"
          ? d.mobInfoText || "Forzada variante móvil"
          : d.tabInfoText || (d.tabletImage ? "Variante tablet (Tablet WebP)" : "Usa variante escritorio");
    const mobInfo = useSvg
      ? "Escalable vectorial (SVG)"
      : pref === "desktop"
        ? d.deskInfoText || "Forzada variante escritorio"
        : pref === "tablet"
          ? d.tabInfoText || "Forzada variante tablet"
          : d.mobInfoText || (d.mobileImage ? "Variante móvil (Mobile WebP)" : "Usa la imagen principal");

    displayWizardImagePreview(d.displayName || "imagen.webp", deskUrl, tabUrl, mobUrl, deskInfo, tabInfo, mobInfo);
  }

  function assignWizardImage(item) {
    state.wizard.draft.desktopImage = item.desktopImage || "";
    state.wizard.draft.tabletImage = item.tabletImage || "";
    state.wizard.draft.mobileImage = item.mobileImage || "";
    state.wizard.draft.desktopBlob = item.desktopBlob || null;
    state.wizard.draft.tabletBlob = item.tabletBlob || null;
    state.wizard.draft.mobileBlob = item.mobileBlob || null;
    state.wizard.draft.svgBlob = item.svgBlob || null;
    state.wizard.draft.svgImage = item.svgImage || "";
    state.wizard.draft.svgPublishable = Boolean(item.svgPublishable && (item.svgBlob || item.svgImage));
    state.wizard.draft.isResponsivePackage = Boolean(item.isResponsivePackage);
    state.wizard.draft.preferredVariant = "auto";
    state.wizard.draft.mediaId = item.id;
    state.wizard.draft.displayName = item.packageTitle ? `${item.packageTitle} (Paquete responsive)` : item.name;
    state.wizard.isDirty = true;

    const dims = item.dimensions || (item.desktopWidth ? `${item.desktopWidth} × ${item.desktopHeight} px` : "1672 × 941 px");
    const size = item.sizeText || (item.desktopSize ? `${(item.desktopSize / 1024).toFixed(1)} KB` : "Optimizada");
    const tabDims = item.tabletWidth ? `${item.tabletWidth} × ${item.tabletHeight} px` : "";
    const tabSize = item.tabletSize ? `${(item.tabletSize / 1024).toFixed(1)} KB` : "";
    const mobDims = item.mobileWidth ? `${item.mobileWidth} × ${item.mobileHeight} px` : "";
    const mobSize = item.mobileSize ? `${(item.mobileSize / 1024).toFixed(1)} KB` : "";

    state.wizard.draft.deskInfoText = `${dims} · ${size}`;
    state.wizard.draft.tabInfoText = tabDims && tabSize ? `${tabDims} · ${tabSize}` : item.tabletImage ? "Variante tablet" : `Usa variante escritorio (${dims})`;
    state.wizard.draft.mobInfoText = mobDims && mobSize ? `${mobDims} · ${mobSize}` : item.mobileImage ? "Variante móvil" : "Usa la imagen principal";
    state.wizard.draft.svgInfoText = item.svgWidth ? `${item.svgWidth} × ${item.svgHeight} px · ${(item.svgSize / 1024).toFixed(1)} KB` : "Variante SVG vectorial";

    configureWizardVariantSelector(item);
    refreshWizardVariantDisplay();
  }

  function selectMediaForBanner(item) {
    uploadVersion++;
    imageBusy = false;
    assignWizardImage(item);
    elements.modalMediaPicker.close();
    switchTab("wizard");
    goToWizardStep(2);
    showToast(`Fotografía «${item.name}» asignada al banner`, "success");
  }

  async function processUploadedImage(file) {
    const current = ++uploadVersion;
    imageBusy = true;
    state.wizard.isDirty = true;
    try {
      const stored = await getStoreUploadedImage()(file);
      if (current !== uploadVersion) return;
      if (!stored) {
        elements.singleFileInput.value = "";
        return;
      }
      const item = bannersStore.resolveBannerMedia(stored);
      assignWizardImage(item);
      showToast(item.complexityWarning ? "SVG guardado. Su complejidad puede ralentizar la portada." : "Imagen guardada en la biblioteca.", "success");
      await loadMedia();
    } catch (err) {
      if (current === uploadVersion) showToast("Error al procesar la imagen: " + err.message, "error");
    } finally {
      if (current === uploadVersion) imageBusy = false;
    }
  }

  function validateStep(step) {
    if (step === 1) {
      if (!elements.stepCategory.value.trim()) {
        showToast("Ingresa una categoría o subtítulo para el banner.", "error");
        elements.stepCategory.focus();
        return false;
      }
      if (!elements.stepTitle1.value.trim()) {
        showToast("Ingresa la primera línea del título.", "error");
        elements.stepTitle1.focus();
        return false;
      }
      if (!elements.stepDescription.value.trim()) {
        showToast("Ingresa la descripción del banner.", "error");
        elements.stepDescription.focus();
        return false;
      }
    }

    if (step === 2) {
      if (imageBusy) {
        showToast("Espera a que termine de guardarse la imagen.", "info");
        return false;
      }
      if (!state.wizard.draft.desktopImage && !state.wizard.draft.desktopBlob && !state.wizard.draft.mobileImage) {
        showToast("Debes cargar una fotografía o seleccionar una de la biblioteca.", "error");
        return false;
      }
    }

    if (step === 3) {
      const error = actionEditor.validate();
      if (error) {
        showToast(error, "error");
        return false;
      }
    }

    return true;
  }

  function collectWizardData() {
    const t1 = elements.stepTitle1.value.trim();
    const t2 = elements.stepTitle2.value.trim();
    const title = t2 ? [t1, t2] : t1;

    let id = elements.stepId.value.trim() || state.wizard.editingId;
    if (!id) {
      const slug = t1
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      state.wizard.draft.idSuffix ??= crypto.randomUUID();
      id = `${slug || "banner"}-${state.wizard.draft.idSuffix}`;
    }

    const { desktop, tablet, mobile } = framingEditor.read();
    const overlayOpacity = parseInt(elements.stepOverlayOpacity.value, 10) / 100;
    const durationMs = parseInt(elements.stepDuration.value, 10) * 1000;

    const existing = state.banners.find((banner) => state.wizard.editingId === banner.id);
    const d = state.wizard.draft;
    const pref = d.preferredVariant || "auto";
    const useSvg = pref === "svg" && d.svgPublishable && d.svgImage;

    let deskImg = d.desktopImage;
    let tabImg = d.tabletImage || "";
    let mobImg = d.mobileImage;
    let deskBlob = d.desktopBlob;
    let tabBlob = d.tabletBlob || null;
    let mobBlob = d.mobileBlob;

    if (useSvg) {
      deskImg = tabImg = mobImg = d.svgImage;
      deskBlob = d.svgBlob;
      tabBlob = mobBlob = null;
    } else if (pref === "desktop") {
      tabImg = mobImg = deskImg;
      tabBlob = mobBlob = null;
    } else if (pref === "tablet" && (tabImg || tabBlob)) {
      deskImg = mobImg = tabImg || deskImg;
      deskBlob = tabBlob || deskBlob;
      mobBlob = null;
    } else if (pref === "mobile" && (mobImg || mobBlob)) {
      deskImg = tabImg = mobImg || deskImg;
      deskBlob = mobBlob || deskBlob;
      tabBlob = null;
    }

    const graphicLayers = Array.isArray(d.graphicLayers) ? d.graphicLayers.map((l, idx) => normalizeGraphicLayer(l, idx)) : [];
    const alignmentVal = elements.stepAlignment.value || "left";
    const contentLayers = normalizeContentLayers(d.contentLayers, alignmentVal);

    return {
      ...existing,
      id,
      category: elements.stepCategory.value.trim(),
      title,
      description: elements.stepDescription.value.trim(),
      ...actionEditor.read(),

      mediaType: "image",
      preferredVariant: pref,
      desktopImage: deskImg,
      tabletImage: tabImg,
      mobileImage: mobImg,
      desktopBlob: deskBlob,
      tabletBlob: tabBlob,
      mobileBlob: mobBlob,
      mediaId: d.mediaId,
      desktopFit: desktop.fit,
      tabletFit: tablet.fit,
      mobileFit: mobile.fit,
      desktopCrop: { x: desktop.x, y: desktop.y, zoom: desktop.zoom, auto: desktop.auto },
      tabletCrop: { x: tablet.x, y: tablet.y, zoom: tablet.zoom, auto: tablet.auto },
      mobileCrop: { x: mobile.x, y: mobile.y, zoom: mobile.zoom, auto: mobile.auto },
      graphicLayers,
      contentLayers,
      cinematic: d.cinematic ?? null,
      videoBlob: d.videoBlob ?? null,
      videoName: d.videoName ?? "",

      alignment: alignmentVal,
      contentPosition: existing?.contentPosition ?? "center",
      visualTemplate: elements.stepVisualTemplate?.value || d.visualTemplate || "cinematic",
      animation: elements.stepAnimation.value,
      durationMs,
      focalPosition: desktop.x + "% " + desktop.y + "%",
      tabletFocalPosition: tablet.x + "% " + tablet.y + "%",
      mobileFocalPosition: mobile.x + "% " + mobile.y + "%",
      overlayOpacity,
      overlaySpread: d.overlaySpread ?? existing?.overlaySpread ?? 0.55,
      overlayDirection: elements.stepOverlayDir.value,
      photoMotion: elements.stepPhotoMotion.value,
      placeholderTheme: elements.stepTheme.value,
      order: parseInt(elements.stepOrder.value, 10) || 1,
    };
  }

  function updateWizardPreview({ compare = false } = {}) {
    const banner = collectWizardData();
    banner.active = true;
    const isEditorStep = state.wizard.currentStep === 5;

    try {
      if (elements.wizardPreviewIframe.contentWindow?.updatePreview) {
        elements.wizardPreviewIframe.contentWindow.updatePreview(banner, {
          interactiveLayers: isEditorStep,
          cleanView: isEditorStep ? Boolean(state.wizard.veCleanView) : true,
          showGrid: isEditorStep && Boolean(state.wizard.veShowGrid),
          showGuides: isEditorStep && Boolean(state.wizard.veShowGuides),
          snapEnabled: isEditorStep && state.wizard.veSnapEnabled !== false,
          selectedLayerId: isEditorStep ? state.wizard.selectedLayerId || null : null,
          transport: isEditorStep ? sceneStudio?.getTransport() : undefined,
          sceneVersion: ++scenePreviewVersion,
          compare,
        });
        setPreviewBanner(banner);
        scheduleMediaUrlCleanup();
        if (isEditorStep) layersPanel.syncInspectorGeometry();
      }
    } catch (e) {
      console.warn("No se pudo enviar vista previa:", e);
    }
  }

  function goToWizardStep(stepNumber) {
    if (stepNumber < 1 || stepNumber > 6) return;
    if (state.wizard.currentStep !== stepNumber) {
      sceneStudio?.suspend();
      sceneStudio?.reset();
    }
    state.wizard.currentStep = stepNumber;

    if (stepNumber !== 5 && elements.visualEditorCard?.classList.contains("is-fullscreen")) {
      elements.visualEditorCard.classList.remove("is-fullscreen");
      if (elements.veBtnFullscreen) elements.veBtnFullscreen.textContent = "Pantalla completa";
    }

    elements.stepIndicators.forEach((ind) => {
      const s = parseInt(ind.dataset.step, 10);
      ind.classList.toggle("is-active", s === stepNumber);
      ind.classList.toggle("is-completed", s < stepNumber);
    });

    elements.stepPanels.forEach((panel) => {
      const s = parseInt(panel.dataset.step, 10);
      const isTarget = s === stepNumber;
      panel.classList.toggle("is-active", isTarget);
      panel.hidden = !isTarget;
    });

    elements.btnWizardPrev.disabled = stepNumber === 1;
    elements.wizardNavFooter.hidden = stepNumber === 6;

    if (stepNumber === 5) {
      mountWizardStage(document.querySelector("#scene-studio").open ? document.querySelector("#scene-preview-dock") : elements.veCanvasMount);
      requestAnimationFrame(() => {
        resizeWizardPreviewStage();
        layersPanel.renderGraphicLayersEditor({ skipPreviewSync: true });
        updateWizardPreview();
      });
    } else if (stepNumber === 6) {
      mountWizardStage(elements.step6PreviewMount);
      requestAnimationFrame(() => {
        resizeWizardPreviewStage();
        updateWizardPreview();
      });
    }

    elements.wizardContainer.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function loadBannerIntoWizardDraft(banner) {
    uploadVersion++;
    imageBusy = false;
    framingEditor.reset(banner);
    actionEditor.reset(banner);
    const isArr = Array.isArray(banner.title);
    elements.stepCategory.value = banner.category || "";
    elements.stepTitle1.value = isArr ? banner.title[0] : banner.title || "";
    elements.stepTitle2.value = isArr ? banner.title[1] || "" : banner.titleAccent || "";
    elements.stepDescription.value = banner.description || "";

    elements.stepAlignment.value = banner.alignment || "left";
    elements.stepAnimation.value = banner.animation || "rise";

    const sec = banner.durationMs ? Math.round(banner.durationMs / 1000) : 10;
    elements.stepDuration.value = sec;
    elements.lblDuration.textContent = sec + " s";

    const op = banner.overlayOpacity !== undefined ? Math.round(banner.overlayOpacity * 100) : 65;
    elements.stepOverlayOpacity.value = op;
    elements.lblOverlayOp.textContent = op + "%";
    elements.stepOverlayDir.value = banner.overlayDirection || (banner.alignment === "right" ? "to left" : "to right");
    elements.stepPhotoMotion.value = banner.photoMotion || "zoom-in";
    elements.stepTheme.value = banner.placeholderTheme || "identity";
    elements.stepOrder.value = banner.order || 1;
    elements.stepId.value = banner.id;

    const tplKey = banner.visualTemplate || "custom";
    if (elements.stepVisualTemplate) {
      elements.stepVisualTemplate.value = VISUAL_TEMPLATES[tplKey] ? tplKey : "custom";
    }
    state.wizard.manualAppearance = tplKey === "custom";
    state.wizard.draft.overlaySpread = banner.overlaySpread ?? 0.55;

    const libItem = banner.mediaId ? state.mediaList.find((m) => m.id === banner.mediaId) : null;
    const srcItem = libItem || banner;
    state.wizard.draft.desktopImage = libItem?.desktopImage || banner.desktopImage || "";
    state.wizard.draft.tabletImage = libItem?.tabletImage || banner.tabletImage || "";
    state.wizard.draft.mobileImage = libItem?.mobileImage || banner.mobileImage || "";
    state.wizard.draft.desktopBlob = libItem?.desktopBlob || banner.desktopBlob || null;
    state.wizard.draft.tabletBlob = libItem?.tabletBlob || banner.tabletBlob || null;
    state.wizard.draft.mobileBlob = libItem?.mobileBlob || banner.mobileBlob || null;
    state.wizard.draft.svgBlob = libItem?.svgBlob || banner.svgBlob || null;
    state.wizard.draft.svgImage = libItem?.svgImage || banner.svgImage || "";
    state.wizard.draft.svgPublishable = Boolean((libItem?.svgPublishable ?? banner.svgPublishable) && state.wizard.draft.svgBlob);
    state.wizard.draft.isResponsivePackage = Boolean(srcItem?.isResponsivePackage || state.wizard.draft.tabletImage || state.wizard.draft.tabletBlob);
    state.wizard.draft.preferredVariant = banner.preferredVariant === "webp" ? "auto" : banner.preferredVariant || "auto";
    state.wizard.draft.mediaId = banner.mediaId || null;
    state.wizard.draft.displayName = libItem?.name || banner.id;

    const dims = srcItem?.dimensions || (srcItem?.desktopWidth ? `${srcItem.desktopWidth} × ${srcItem.desktopHeight} px` : "1672 × 941 px");
    const size = srcItem?.sizeText || (srcItem?.desktopSize ? `${(srcItem.desktopSize / 1024).toFixed(1)} KB` : "Optimizada");
    const tabDims = srcItem?.tabletWidth ? `${srcItem.tabletWidth} × ${srcItem.tabletHeight} px` : "";
    const tabSize = srcItem?.tabletSize ? `${(srcItem.tabletSize / 1024).toFixed(1)} KB` : "";
    const mobDims = srcItem?.mobileWidth ? `${srcItem.mobileWidth} × ${srcItem.mobileHeight} px` : "";
    const mobSize = srcItem?.mobileSize ? `${(srcItem.mobileSize / 1024).toFixed(1)} KB` : "";

    state.wizard.draft.deskInfoText = `${dims} · ${size}`;
    state.wizard.draft.tabInfoText =
      tabDims && tabSize
        ? `${tabDims} · ${tabSize}`
        : state.wizard.draft.tabletImage
          ? "Variante tablet (Tablet WebP)"
          : `Usa variante escritorio (${dims})`;
    state.wizard.draft.mobInfoText =
      mobDims && mobSize ? `${mobDims} · ${mobSize}` : state.wizard.draft.mobileImage ? "Variante móvil (Mobile WebP)" : "Usa la imagen principal";
    state.wizard.draft.svgInfoText = srcItem?.svgWidth
      ? `${srcItem.svgWidth} × ${srcItem.svgHeight} px · ${(srcItem.svgSize / 1024).toFixed(1)} KB`
      : "Variante SVG vectorial";
    state.wizard.draft.graphicLayers = Array.isArray(banner.graphicLayers)
      ? banner.graphicLayers.map((l, idx) => normalizeGraphicLayer(l, idx))
      : [];
    state.wizard.draft.contentLayers = normalizeContentLayers(banner.contentLayers, banner.alignment || "left");
    state.wizard.draft.cinematic = banner.cinematic ? normalizeScene(banner.cinematic) : null;
    state.wizard.draft.videoBlob = banner.videoBlob ?? null;
    state.wizard.draft.videoName = banner.videoName ?? "";
    state.wizard.draft.videoRevision = banner.videoBlob ? "stored" : null;
    sceneStudio?.reset();
    state.wizard.selectedLayerId = state.wizard.draft.graphicLayers[0]?.id || "titleLine1";
    layersPanel.resetHistorySnapshot();
    layersPanel.renderGraphicLayersEditor();

    if (state.wizard.draft.desktopImage || state.wizard.draft.mobileImage) {
      configureWizardVariantSelector(libItem || banner);
      refreshWizardVariantDisplay();
    } else {
      elements.imageProcessedPreview.hidden = true;
      if (elements.wizardVariantSelectorBox) elements.wizardVariantSelectorBox.hidden = true;
      elements.singleDropzone.hidden = false;
    }
  }

  function resetWizardState() {
    sceneStudio?.reset();
    uploadVersion++;
    imageBusy = false;
    state.wizard.isEditing = false;
    state.wizard.editingId = null;
    state.wizard.isDirty = false;
    state.wizard.currentStep = 1;

    elements.wizardModeBadge.textContent = "Nuevo banner";
    elements.wizardMainTitle.textContent = "Asistente de Creación de Banner";
    elements.tabWizardLabel.textContent = "Crear banner";

    document.getElementById("wizard-form").reset();
    framingEditor.reset();
    actionEditor.reset();

    elements.stepDuration.value = 10;
    elements.lblDuration.textContent = "10 s";
    elements.stepOverlayOpacity.value = 65;
    elements.lblOverlayOp.textContent = "65%";
    state.wizard.manualAppearance = false;
    if (elements.stepVisualTemplate) elements.stepVisualTemplate.value = "cinematic";
    if (elements.stepTemplateHint) elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.cinematic.description;

    elements.imageProcessedPreview.hidden = true;
    if (elements.wizardVariantSelectorBox) elements.wizardVariantSelectorBox.hidden = true;
    elements.singleDropzone.hidden = false;

    state.wizard.selectedLayerId = "titleLine1";
    state.wizard.veSnapEnabled = false;
    state.wizard.veShowGuides = false;
    state.wizard.veShowGrid = false;
    state.wizard.veCleanView = false;
    if (elements.veToggleSnap) elements.veToggleSnap.checked = false;
    if (elements.veToggleGuides) elements.veToggleGuides.checked = false;
    if (elements.veToggleGrid) elements.veToggleGrid.checked = false;
    if (elements.veToggleClean) elements.veToggleClean.checked = false;
    state.wizard.draft = {
      id: "",
      category: "",
      title1: "",
      title2: "",
      description: "",
      desktopImage: "",
      tabletImage: "",
      mobileImage: "",
      desktopBlob: null,
      tabletBlob: null,
      mobileBlob: null,
      mediaId: null,
      preferredVariant: "auto",
      graphicLayers: [],
      contentLayers: normalizeContentLayers(null, "left"),
      alignment: "left",
      visualTemplate: "cinematic",
      animation: "rise",
      durationSec: 10,
      overlayOpacity: 65,
      overlaySpread: 0.54,
      overlayDir: "to right",
      photoMotion: "zoom-in",
      theme: "identity",
      order: state.banners.length + 1,
    };

    layersPanel.resetHistorySnapshot();
    layersPanel.renderGraphicLayersEditor();
    elements.stepOrder.value = state.wizard.draft.order;
    goToWizardStep(1);
  }

  async function saveWizardBanner(publishActive) {
    if (bannerCommit || !validateStep(1) || !validateStep(2) || !validateStep(3)) return;

    const data = collectWizardData();
    data.active = Boolean(publishActive);

    bannerCommit = bannersStore.saveBanner(data, { createOnly: state.wizard.editingId !== data.id });
    try {
      await bannerCommit;
      state.wizard.isDirty = false;
      showToast(publishActive ? "¡Banner publicado con éxito en la portada!" : "Banner guardado como inactivo.", "success");
      resetWizardState();
      switchTab("banners");
    } catch (err) {
      showToast("Error al guardar banner: " + err.message, "error");
    } finally {
      bannerCommit = null;
    }
  }

  function openWizardToEdit(banner) {
    state.wizard.isEditing = true;
    state.wizard.editingId = banner.id;
    state.wizard.isDirty = false;

    elements.wizardModeBadge.textContent = "Editando banner";
    elements.wizardMainTitle.textContent = `Editar: ${Array.isArray(banner.title) ? banner.title.join(" ") : banner.title}`;
    elements.tabWizardLabel.textContent = "Editar banner";

    loadBannerIntoWizardDraft(banner);
    switchTab("wizard");
    goToWizardStep(1);
    scheduleMediaUrlCleanup();
  }

  function previewSingleBanner(banner) {
    state.wizard.isEditing = true;
    state.wizard.editingId = banner.id;
    loadBannerIntoWizardDraft(banner);
    elements.wizardModeBadge.textContent = "Visualizando banner";
    elements.tabWizardLabel.textContent = "Editar banner";
    switchTab("wizard");
    goToWizardStep(6);
  }

  function setupWizardInputs() {
    const markDirty = () => {
      state.wizard.isDirty = true;
      updateMotionCompatibilityHint();
    };
    framingEditor = setupFramingEditor(() => elements.stepAlignment.value, markDirty, handleDetectedImageAspect);
    actionEditor = setupActionEditor(markDirty);

    [elements.stepCategory, elements.stepTitle1, elements.stepTitle2, elements.stepDescription].forEach((inp) => {
      inp.addEventListener("input", markDirty);
    });

    elements.stepVisualTemplate?.addEventListener("change", (e) => {
      const newTpl = e.target.value;
      if (newTpl === "custom") {
        state.wizard.manualAppearance = true;
        if (elements.stepTemplateHint) elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.custom.description;
        return;
      }
      if (state.wizard.manualAppearance) {
        const ok = confirm(
          `Has personalizado parámetros manualmente. ¿Deseas aplicar la plantilla «${VISUAL_TEMPLATES[newTpl]?.label || newTpl}» y actualizar esos ajustes?`
        );
        if (!ok) {
          elements.stepVisualTemplate.value = "custom";
          return;
        }
      }
      applyVisualTemplate(newTpl);
      markDirty();
    });

    const markManualAppearance = () => {
      state.wizard.manualAppearance = true;
      state.wizard.draft.visualTemplate = "custom";
      if (elements.stepVisualTemplate) elements.stepVisualTemplate.value = "custom";
      if (elements.stepTemplateHint) elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.custom.description;
      markDirty();
    };

    elements.stepDuration.addEventListener("input", (e) => {
      elements.lblDuration.textContent = e.target.value + " s";
      markDirty();
    });
    elements.stepOverlayOpacity.addEventListener("input", (e) => {
      elements.lblOverlayOp.textContent = e.target.value + "%";
      markManualAppearance();
    });

    [elements.stepAnimation, elements.stepOverlayDir, elements.stepPhotoMotion].forEach((inp) => {
      inp.addEventListener("change", markManualAppearance);
    });

    [elements.stepAlignment, elements.stepTheme, elements.stepOrder, elements.stepId].forEach((inp) => {
      inp.addEventListener("input", markDirty);
    });

    elements.stepAlignment.addEventListener("input", () => {
      if (elements.stepAlignment.value === "right") elements.stepOverlayDir.value = "to left";
      else if (elements.stepAlignment.value === "left") elements.stepOverlayDir.value = "to right";
      framingEditor.refresh();
      updateMotionCompatibilityHint();
    });

    const frame = elements.wizardPreviewIframe.parentElement;
    const resizePreview = () => {
      const mode = elements.wizardPreviewStage.dataset.mode || "desktop";
      const viewport = PREVIEW_VIEWPORTS[mode] || PREVIEW_VIEWPORTS.desktop;
      const { width, height } = viewport;
      elements.wizardPreviewIframe.style.width = width + "px";
      elements.wizardPreviewIframe.style.height = height + "px";
      if (frame.clientWidth) {
        frame.style.setProperty("--preview-scale", String(frame.clientWidth / width));
        frame.style.setProperty("--preview-frame-height", (frame.clientWidth * height) / width + "px");
      }
    };
    resizeWizardPreviewStage = resizePreview;
    new ResizeObserver(resizePreview).observe(frame);

    const setWizardPreviewDeviceMode = (mode) => {
      elements.btnDeviceDesktop?.classList.toggle("is-selected", mode === "desktop");
      elements.btnDeviceTablet?.classList.toggle("is-selected", mode === "tablet");
      elements.btnDeviceMobile?.classList.toggle("is-selected", mode === "mobile");
      elements.veDeviceDesktop?.classList.toggle("is-selected", mode === "desktop");
      elements.veDeviceTablet?.classList.toggle("is-selected", mode === "tablet");
      elements.veDeviceMobile?.classList.toggle("is-selected", mode === "mobile");
      elements.wizardPreviewStage.dataset.mode = mode;
      resizePreview();
      if (elements.layerCtrlDevice) {
        elements.layerCtrlDevice.value = mode;
        layersPanel.renderGraphicLayersEditor();
      }
    };

    for (const [mode, button] of [
      ["desktop", elements.btnDeviceDesktop],
      ["tablet", elements.btnDeviceTablet],
      ["mobile", elements.btnDeviceMobile],
      ["desktop", elements.veDeviceDesktop],
      ["tablet", elements.veDeviceTablet],
      ["mobile", elements.veDeviceMobile],
    ]) {
      button?.addEventListener("click", () => setWizardPreviewDeviceMode(mode));
    }

    elements.btnTestAnim.addEventListener("click", () => {
      elements.wizardPreviewIframe.contentWindow?.replayAnimation?.();
    });

    layersPanel.setupGraphicLayersControls();
  }

  function setupWizardImageDropzone() {
    const dropzone = elements.singleDropzone;
    const input = elements.singleFileInput;

    dropzone.addEventListener("click", () => input.click());
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    ["dragleave", "dragend"].forEach((evt) => {
      dropzone.addEventListener(evt, () => dropzone.classList.remove("is-dragover"));
    });
    dropzone.addEventListener("drop", async (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      if (e.dataTransfer.files?.length) await processUploadedImage(e.dataTransfer.files[0]);
    });
    input.addEventListener("change", async () => {
      if (input.files?.length) await processUploadedImage(input.files[0]);
    });

    elements.btnRemoveSelectedImage.addEventListener("click", () => {
      uploadVersion++;
      imageBusy = false;
      state.wizard.draft.desktopImage = "";
      state.wizard.draft.tabletImage = "";
      state.wizard.draft.mobileImage = "";
      state.wizard.draft.desktopBlob = null;
      state.wizard.draft.tabletBlob = null;
      state.wizard.draft.mobileBlob = null;
      state.wizard.draft.svgBlob = null;
      state.wizard.draft.svgImage = "";
      state.wizard.draft.svgPublishable = false;
      state.wizard.draft.preferredVariant = "webp";
      state.wizard.draft.mediaId = null;
      elements.singleFileInput.value = "";
      elements.imageProcessedPreview.hidden = true;
      if (elements.wizardVariantSelectorBox) elements.wizardVariantSelectorBox.hidden = true;
      elements.singleDropzone.hidden = false;
      state.wizard.isDirty = true;
    });

    elements.stepMediaVariant?.addEventListener("change", () => {
      state.wizard.draft.preferredVariant = elements.stepMediaVariant.value;
      state.wizard.isDirty = true;
      refreshWizardVariantDisplay();
    });

    elements.btnOpenMediaModal.addEventListener("click", () => openMediaPickerModal("main"));
  }

  function setupWizard() {
    elements.stepIndicators.forEach((ind) => {
      ind.addEventListener("click", () => {
        const targetStep = parseInt(ind.dataset.step, 10);
        if (targetStep > state.wizard.currentStep && !validateStep(state.wizard.currentStep)) return;
        goToWizardStep(targetStep);
      });
    });

    elements.btnWizardNext.addEventListener("click", () => {
      if (validateStep(state.wizard.currentStep)) goToWizardStep(state.wizard.currentStep + 1);
    });
    elements.btnWizardPrev.addEventListener("click", () => goToWizardStep(state.wizard.currentStep - 1));
    elements.btnPrevToStep4.addEventListener("click", () => goToWizardStep(5));
    elements.btnDiscardWizard.addEventListener("click", () => {
      if (state.wizard.isDirty && !confirm("¿Deseas descartar los cambios del banner?")) return;
      resetWizardState();
      switchTab("banners");
    });

    elements.btnSaveInactive.addEventListener("click", () => saveWizardBanner(false));
    elements.btnSaveAndPublish.addEventListener("click", () => saveWizardBanner(true));

    setupWizardInputs();
    setupWizardImageDropzone();
  }

  function setupCinematicControls() {
    sceneStudio = setupSceneStudio(document.querySelector("#scene-studio"), {
      read() {
        const { draft, selectedLayerId } = state.wizard;
        const graphics = draft.graphicLayers || [];
        const content = [
          ["category", elements.stepCategory.value],
          ["titleLine1", elements.stepTitle1.value],
          ["titleLine2", elements.stepTitle2.value],
          ["description", elements.stepDescription.value],
        ]
          .filter(([, value]) => value.trim())
          .map(([id]) => id);
        const actions = actionEditor.read();
        if (actions.buttonText && actions.buttonDestination !== "none") content.push("primaryButton");
        if (actions.secondaryEnabled && actions.secondaryButton?.text && actions.secondaryButton.destination !== "none") {
          content.push("secondaryButton");
        }
        return {
          ...sceneHistoryState(),
          graphics,
          selection: selectedLayerId,
          device: elements.wizardPreviewStage.dataset.mode,
          duration: (Number(elements.stepDuration.value) || 10) * 1000,
          tracks: [
            { id: "background", name: "Fondo" },
            ...content.map((id) => ({ id, name: STRUCTURAL_LAYER_META[id].name })),
            ...graphics.map(({ id, name }) => ({ id, name })),
          ],
        };
      },
      control: (mode, time) => elements.wizardPreviewIframe.contentWindow?.controlScene?.(mode, time),
      refreshPreview: () => updateWizardPreview(),
      compare: () => updateWizardPreview({ compare: true }),
      device: (mode) => document.querySelector("#ve-device-" + mode).click(),
      dock(open) {
        if (state.wizard.currentStep !== 5) return;
        mountWizardStage(open ? document.querySelector("#scene-preview-dock") : elements.veCanvasMount);
        resizeWizardPreviewStage();
      },
      select(id) {
        if (id === "background") return;
        state.wizard.selectedLayerId = id;
        layersPanel.renderGraphicLayersEditor({ skipPreviewSync: true });
        try {
          elements.wizardPreviewIframe.contentWindow?.selectLayer?.(id);
        } catch {}
      },
      change(cinematic, video) {
        const draft = state.wizard.draft;
        draft.cinematic = cinematic;
        if (video !== undefined) {
          draft.videoBlob = video;
          draft.videoName = video?.name ?? "";
          draft.videoRevision = video ? crypto.randomUUID() : null;
        }
        state.wizard.isDirty = true;
        layersPanel.recordLayerHistorySnapshot();
        layersPanel.renderGraphicLayersEditor();
      },
      tint(id, tint) {
        const layer = state.wizard.draft.graphicLayers.find((item) => item.id === id);
        if (!layer || !/^#[0-9a-f]{6}$/i.test(tint)) return;
        layer.tint = tint;
        state.wizard.isDirty = true;
        layersPanel.recordLayerHistorySnapshot();
        layersPanel.renderGraphicLayersEditor();
      },
      addShape(kind, name) {
        const draft = state.wizard.draft;
        const layers = (draft.graphicLayers ??= []);
        const graphic = createGraphicLayer({ kind, name, alignment: elements.stepAlignment.value, existingLayers: layers });
        layers.push(graphic);
        state.wizard.selectedLayerId = graphic.id;
        state.wizard.isDirty = true;
        layersPanel.recordLayerHistorySnapshot();
        layersPanel.renderGraphicLayersEditor();
      },
    });
  }

  return {
    setupWizard,
    setupCinematicControls,
    goToWizardStep,
    validateStep,
    updateWizardPreview,
    openWizardToEdit,
    previewSingleBanner,
    resetWizardState,
    selectMediaForBanner,
    sceneHistoryState,
    getActionEditor,
    getSceneStudio,
    getBannerCommit,
    getScenePreviewVersion,
    resizePreviewStage: () => resizeWizardPreviewStage(),
  };
}
