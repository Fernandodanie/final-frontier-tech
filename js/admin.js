/**
 * Panel Administrativo de Banners - Estudio tecnológico (punto de entrada y composición).
 * Delega cada dominio en los controladores de `js/admin/`.
 */

import { collectAdminElements, createAdminState } from "./admin/admin-state.js";
import { createBannersListView } from "./admin/banners-list-view.js";
import { createLayersEditorPanel } from "./admin/layers-editor-panel.js";
import { createMediaLibraryView } from "./admin/media-library-view.js";
import { createSettingsView } from "./admin/settings-view.js";
import { createToastNotifier } from "./admin/ui-feedback.js";
import { createWizardController } from "./admin/wizard-controller.js";
import { setupImageConverter } from "./image-converter.js";
import { prepareLibraryImage } from "./media/image-optimizer.js";
import * as bannersStore from "./repositories/banners-store.js";
import * as mediaStore from "./repositories/media-store.js";
import * as settingsStore from "./repositories/settings-store.js";
import { revokeUnusedMediaUrls } from "./storage/object-url-registry.js";
import { setupSvgPublication } from "./svg-publication.js";

export async function initAdmin() {
  const state = createAdminState();
  const elements = collectAdminElements(document);
  const showToast = createToastNotifier(elements.toastContainer);

  let previewBanner;
  let mediaCleanupTimer;
  let chooseSvgPublication;

  let bannersView;
  let mediaView;
  let settingsView;
  let layersPanel;
  let wizardController;

  function scheduleMediaUrlCleanup() {
    if (mediaCleanupTimer !== undefined) return;
    mediaCleanupTimer = setTimeout(() => {
      mediaCleanupTimer = undefined;
      const inUse = new Set();
      const keep = (url) => {
        if (typeof url === "string" && url.startsWith("blob:")) inUse.add(url);
      };
      const history = layersPanel.getHistoryManager();
      const records = [
        ...state.banners,
        ...state.mediaList,
        ...mediaView.getPickerMedia(),
        state.wizard.draft,
        previewBanner,
        ...history.undoStack,
        ...history.redoStack,
      ];
      for (const record of records) {
        if (!record) continue;
        for (const field of ["desktopImage", "tabletImage", "mobileImage", "svgImage", "videoUrl"]) keep(record[field]);
        for (const layer of record.graphicLayers ?? []) keep(layer.src);
      }
      for (const doc of [document, elements.wizardPreviewIframe.contentDocument]) {
        for (const node of doc?.querySelectorAll("[src], [srcset]") ?? []) {
          keep(node.currentSrc);
          keep(node.getAttribute("src"));
          for (const part of (node.getAttribute("srcset") ?? "").split(/[\s,]+/)) keep(part);
        }
      }
      revokeUnusedMediaUrls(inUse);
    }, 0);
  }

  function switchTab(tabName) {
    if (tabName !== "wizard") wizardController.getSceneStudio()?.suspend();
    state.activeTab = tabName;

    elements.tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
      btn.tabIndex = isActive ? 0 : -1;
    });

    elements.tabPanels.forEach((panel) => {
      const isTarget = panel.id === `panel-${tabName}`;
      panel.classList.toggle("is-active", isTarget);
      panel.hidden = !isTarget;
    });

    if (tabName === "banners") bannersView.loadBanners();
    else if (tabName === "media") mediaView.loadMedia();
    else if (tabName === "settings") settingsView.loadSettings();
  }

  mediaView = createMediaLibraryView({
    state,
    elements,
    mediaStore,
    prepareLibraryImage,
    getChooseSvgPublication: () => chooseSvgPublication,
    showToast,
    scheduleMediaUrlCleanup,
    onSelectMediaForBanner: (item) => wizardController.selectMediaForBanner(item),
    onAddGraphicLayer: (item) => layersPanel.addGraphicLayerFromMediaItem(item),
  });

  layersPanel = createLayersEditorPanel({
    state,
    elements,
    mediaStore,
    bannersStore,
    storeUploadedImage: mediaView.storeUploadedImage,
    loadMedia: mediaView.loadMedia,
    openMediaPickerModal: mediaView.openMediaPickerModal,
    showToast,
    scheduleMediaUrlCleanup,
    getActionEditor: () => wizardController.getActionEditor(),
    getSceneStudio: () => wizardController.getSceneStudio(),
    getSceneHistoryState: () => wizardController.sceneHistoryState(),
    updateWizardPreview: (opts) => wizardController.updateWizardPreview(opts),
    resizeWizardPreviewStage: () => wizardController.resizePreviewStage(),
    goToWizardStep: (step) => wizardController.goToWizardStep(step),
    validateStep: (step) => wizardController.validateStep(step),
  });

  wizardController = createWizardController({
    state,
    elements,
    bannersStore,
    getStoreUploadedImage: () => mediaView.storeUploadedImage,
    loadMedia: mediaView.loadMedia,
    openMediaPickerModal: mediaView.openMediaPickerModal,
    switchTab,
    showToast,
    scheduleMediaUrlCleanup,
    setPreviewBanner: (banner) => { previewBanner = banner; },
    layersPanel,
  });

  bannersView = createBannersListView({
    state,
    elements,
    bannersStore,
    showToast,
    scheduleMediaUrlCleanup,
    onCreateNew: () => {
      wizardController.resetWizardState();
      switchTab("wizard");
    },
    onEditBanner: (banner) => wizardController.openWizardToEdit(banner),
    onPreviewBanner: (banner) => wizardController.previewSingleBanner(banner),
  });

  settingsView = createSettingsView({ state, elements, settingsStore, showToast });

  function setupTabNavigation() {
    const tabs = [...elements.tabButtons];
    tabs.forEach((btn, index) => {
      btn.addEventListener("keydown", (event) => {
        const key = event.key;
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
        event.preventDefault();
        const next =
          key === "Home" ? 0 : key === "End" ? tabs.length - 1 : (index + (key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus();
      });
      btn.addEventListener("click", () => {
        const targetTab = btn.dataset.tab;
        if (targetTab === state.activeTab) return;
        if (state.activeTab === "wizard" && state.wizard.isDirty) {
          if (!confirm("Tienes cambios sin guardar en el asistente. ¿Deseas descartarlos y cambiar de pestaña?")) return;
          wizardController.resetWizardState();
        }
        switchTab(targetTab);
      });
    });

    elements.btnQuickCreate.addEventListener("click", () => {
      wizardController.resetWizardState();
      switchTab("wizard");
    });

    const addCommercial = document.getElementById("btn-add-commercial");
    addCommercial.addEventListener("click", async () => {
      addCommercial.disabled = true;
      try {
        const added = await bannersStore.addCommercialBanners();
        await bannersView.loadBanners();
        showToast(added ? `Banners comerciales añadidos: ${added}` : "Los seis banners comerciales ya están en el estudio.");
      } catch (error) {
        showToast(error.message, "error");
      } finally {
        addCommercial.disabled = false;
      }
    });
  }

  function setupModals() {
    elements.btnCloseMediaModal.addEventListener("click", () => elements.modalMediaPicker.close());
    elements.modalMediaPicker.addEventListener("close", () => {
      if (elements.modalMediaPicker.open) return;
      mediaView.clearPickerMedia();
      elements.modalMediaGrid.replaceChildren();
      scheduleMediaUrlCleanup();
    });
    elements.btnCancelDelBanner.addEventListener("click", () => elements.modalDeleteBanner.close());
    elements.btnCloseDelModal.addEventListener("click", () => elements.modalDeleteBanner.close());
    elements.modalDeleteBanner.addEventListener("close", () => {
      if (elements.modalDeleteBanner.open) return;
      const id = state.pendingDeleteBannerId;
      state.pendingDeleteBannerId = null;
      if (id && document.activeElement === document.body) bannersView.focusDeleteAction(id);
    });
    elements.btnAckInuse.addEventListener("click", () => elements.modalMediaInUse.close());
    elements.btnCloseInuseModal.addEventListener("click", () => elements.modalMediaInUse.close());
    elements.btnConfirmDelBanner.addEventListener("click", async () => {
      if (!state.pendingDeleteBannerId) return;
      const id = state.pendingDeleteBannerId;
      state.pendingDeleteBannerId = null;
      elements.modalDeleteBanner.close();

      try {
        await bannersStore.deleteBanner(id);
        await bannersView.loadBanners();
        if (document.activeElement === document.body) elements.btnQuickCreate.focus();
        showToast("Banner eliminado permanentemente.", "success");
      } catch (err) {
        showToast("Error al eliminar: " + err.message, "error");
      }
    });
  }

  await Promise.all([bannersView.loadBanners(), mediaView.loadMedia(), settingsView.loadSettings()]);
  setupTabNavigation();
  wizardController.setupWizard();
  wizardController.setupCinematicControls();
  mediaView.setupMediaLibrary();
  chooseSvgPublication = setupSvgPublication(prepareLibraryImage);
  setupImageConverter(mediaView.loadMedia, mediaView.storeUploadedImage, async (storedItem) => {
    await mediaView.loadMedia();
    const resolved = state.mediaList.find((m) => m.id === storedItem.id) || bannersStore.resolveBannerMedia(storedItem, storedItem);
    wizardController.selectMediaForBanner(resolved);
  });
  settingsView.setupSettings();
  setupModals();

  document.getElementById("btn-return-home").addEventListener("click", async (event) => {
    const commit = wizardController.getBannerCommit();
    if (!commit) return;
    event.preventDefault();
    const url = event.currentTarget.href;
    try {
      await commit;
      location.assign(url);
    } catch {
      // El guardado informa el error y conserva el borrador.
    }
  });

  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== elements.wizardPreviewIframe.contentWindow) return;
    if (e.data?.type === "PREVIEW_READY") {
      state.wizard.previewReady = true;
      if (state.wizard.currentStep === 5 || state.wizard.currentStep === 6) {
        wizardController.updateWizardPreview();
      }
    } else if (e.data?.type === "SCENE_TIME") {
      if (e.data.version === wizardController.getScenePreviewVersion() && state.wizard.currentStep === 5) {
        wizardController.getSceneStudio()?.receive(e.data);
      }
    } else if (e.data?.type === "LAYER_SELECTED") {
      state.wizard.selectedLayerId = e.data.layerId;
      layersPanel.renderGraphicLayersEditor({ skipPreviewSync: true });
    } else if (e.data?.type === "LAYER_GEOMETRY_READY") {
      if (state.wizard.currentStep === 5) layersPanel.syncInspectorGeometry();
    } else if (e.data?.type === "LAYER_UPDATED") {
      layersPanel.applyInteractiveLayerPatch(e.data.layerId, e.data.patch, e.data.device || "desktop", Boolean(e.data.committed));
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (state.wizard.isDirty && state.activeTab === "wizard") {
      e.preventDefault();
      e.returnValue = "";
    }
  });
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", initAdmin);
}
