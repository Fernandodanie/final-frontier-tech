/**
 * Panel Administrativo de Banners - Estudio tecnológico
 * Navegación por pestañas, asistente de seis pasos, tarjetas responsive y medios.
 */

import * as repo from "./banners.repository.js";
import { setupImageConverter } from "./image-converter.js";
import { downloadSvg, setupSvgPublication } from "./svg-publication.js";
import { setupFramingEditor } from "./framing-editor.js";
import { PREVIEW_VIEWPORTS, resolveCompatiblePhotoMotion } from "./photo-framing.js";
import { setupActionEditor } from "./action-editor.js";
import { bannerAction } from "./banner-actions.js";
import { normalizeScene } from "./scene-config.js";
import { setupSceneStudio } from "./scene-studio.js";
import {
  copyDesktopConfigToDevice,
  copyStructuralDesktopToDevice,
  createGraphicLayer,
  isStructuralLayerId,
  LayerHistoryManager,
  normalizeContentLayers,
  normalizeGraphicLayer,
  normalizeSingleStructuralLayer,
  resetStructuralLayer,
  resolveLayerForDevice,
  resolveStructuralLayerForDevice,
  STRUCTURAL_LAYER_IDS,
  STRUCTURAL_LAYER_META,
} from "./banner-layers.js";
import { decodeImage, encodeCanvas, imageCanvas, isSvg } from "./image-media.js";

const layerHistory = new LayerHistoryManager(50);
let previewBanner;
let pickerMedia = [];
let mediaCleanupTimer;
let resizeWizardPreviewStage = () => {};
let sceneStudio;
let scenePreviewVersion = 0;

const VISUAL_TEMPLATES = {
  cinematic: {
    id: "cinematic",
    label: "Cinematográfico",
    photoMotion: "zoom-in",
    animation: "rise",
    overlayOpacity: 65,
    overlaySpread: 0.54,
    durationSec: 10,
    autoLayout: "auto",
    description: "Acercamiento lento de cámara, entrada escalonada del texto y pantalla completa sin márgenes laterales.",
  },
  panoramic: {
    id: "panoramic",
    label: "Panorámico",
    photoMotion: "pan",
    animation: "rise",
    overlayOpacity: 64,
    overlaySpread: 0.54,
    durationSec: 10,
    autoLayout: "auto",
    description: "Movimiento horizontal suave a pantalla completa, ideal para paisajes y vistas amplias.",
  },
  institutional: {
    id: "institutional",
    label: "Institucional",
    photoMotion: "approach",
    animation: "rise",
    overlayOpacity: 68,
    overlaySpread: 0.55,
    durationSec: 10,
    autoLayout: "auto",
    description: "Movimiento discreto de aproximación y composición elegante con contraste institucional.",
  },
  poster: {
    id: "poster",
    label: "Cartel informativo",
    photoMotion: "approach",
    animation: "fade",
    overlayOpacity: 52,
    overlaySpread: 0.48,
    durationSec: 12,
    autoLayout: "separate",
    description: "Muestra la imagen o afiche completo sin recortes en composición separada del texto y máxima legibilidad.",
  },
  reveal: {
    id: "reveal",
    label: "Revelación",
    photoMotion: "zoom-out",
    animation: "rise",
    overlayOpacity: 65,
    overlaySpread: 0.55,
    durationSec: 10,
    autoLayout: "auto",
    description: "Alejamiento progresivo de cámara que descubre la escena completa.",
  },
  custom: {
    id: "custom",
    label: "Personalizado",
    description: "Configuración ajustada manualmente.",
  },
};

let uploadVersion = 0;
let imageBusy = false;
let bannerCommit = null;
let framingEditor;
let actionEditor;
let chooseSvgPublication;

// ===========================================================================
// ICONOS SVG (Reemplazan totalmente a los emojis funcionales)
// ===========================================================================
const ICONS = {
  eye: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  pencil: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>`,
  copy: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  trash: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>`,
  arrowUp: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`,
  arrowDown: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  check: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  plus: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
  image: `<svg class="admin-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
};

// ===========================================================================
// ESTADO GLOBAL DEL ADMINISTRADOR
// ===========================================================================
const state = {
  activeTab: "banners", // 'banners' | 'wizard' | 'media' | 'settings'
  banners: [],
  mediaList: [],
  settings: {},
  pendingDeleteBannerId: null,

  // Estado del Asistente (Wizard)
  wizard: {
    currentStep: 1,
    isEditing: false,
    editingId: null,
    isDirty: false,
    previewReady: false,
    veSnapEnabled: false,
    veShowGuides: false,
    veShowGrid: false,
    veCleanView: false,
    draft: {
      id: "",
      category: "",
      title1: "",
      title2: "",
      description: "",
      desktopImage: "",
      mobileImage: "",
      desktopBlob: null,
      mobileBlob: null,
      mediaId: null,
      alignment: "left",
      animation: "rise",
      durationSec: 10,
      overlayOpacity: 70,
      overlayDir: "to right",
      photoMotion: "zoom-in",
      theme: "identity",
      order: 1,
    },
  },
};

// ===========================================================================
// SELECTORES DOM
// ===========================================================================
const elements = {
  // Tabs
  tabButtons: document.querySelectorAll(".tab-button"),
  tabPanels: document.querySelectorAll(".tab-panel"),
  tabCountBanners: document.getElementById("tab-count-banners"),
  tabCountMedia: document.getElementById("tab-count-media"),
  tabWizardLabel: document.getElementById("tab-wizard-label"),

  // Mis Banners
  btnQuickCreate: document.getElementById("btn-quick-create"),
  metricTotal: document.getElementById("metric-total"),
  metricActive: document.getElementById("metric-active"),
  metricInactive: document.getElementById("metric-inactive"),
  bannersGrid: document.getElementById("banners-grid"),

  // Asistente (Wizard)
  wizardContainer: document.querySelector(".wizard-container"),
  wizardModeBadge: document.getElementById("wizard-mode-badge"),
  wizardMainTitle: document.getElementById("wizard-main-title"),
  btnDiscardWizard: document.getElementById("btn-discard-wizard"),
  stepIndicators: document.querySelectorAll(".step-indicator"),
  stepPanels: document.querySelectorAll(".wizard-step-panel"),
  btnWizardPrev: document.getElementById("btn-wizard-prev"),
  btnWizardNext: document.getElementById("btn-wizard-next"),
  wizardNavFooter: document.getElementById("wizard-nav-footer"),
  btnPrevToStep4: document.getElementById("btn-prev-to-step4"),
  btnSaveInactive: document.getElementById("btn-save-inactive"),
  btnSaveAndPublish: document.getElementById("btn-save-and-publish"),

  // Campos Paso 1
  stepCategory: document.getElementById("step-category"),
  stepTitle1: document.getElementById("step-title-1"),
  stepTitle2: document.getElementById("step-title-2"),
  stepDescription: document.getElementById("step-description"),

  // Campos Paso 2
  singleDropzone: document.getElementById("single-dropzone"),
  singleFileInput: document.getElementById("single-file-input"),
  btnOpenMediaModal: document.getElementById("btn-open-media-modal"),
  imageProcessedPreview: document.getElementById("image-processed-preview"),
  previewImgName: document.getElementById("preview-img-name"),
  previewImgDesktopThumb: document.getElementById("preview-img-desktop-thumb"),
  previewImgTabletThumb: document.getElementById("preview-img-tablet-thumb"),
  previewImgMobileThumb: document.getElementById("preview-img-mobile-thumb"),
  previewDesktopInfo: document.getElementById("preview-desktop-info"),
  previewTabletInfo: document.getElementById("preview-tablet-info"),
  previewMobileInfo: document.getElementById("preview-mobile-info"),
  btnRemoveSelectedImage: document.getElementById("btn-remove-selected-image"),
  wizardVariantSelectorBox: document.getElementById("wizard-variant-selector-box"),
  stepMediaVariant: document.getElementById("step-media-variant"),
  stepMediaVariantHint: document.getElementById("step-media-variant-hint"),
  // Campos Paso 4
  stepVisualTemplate: document.getElementById("step-visual-template"),
  stepTemplateHint: document.getElementById("step-template-hint"),
  stepAlignment: document.getElementById("step-alignment"),
  stepAnimation: document.getElementById("step-animation"),
  stepDuration: document.getElementById("step-duration"),
  lblDuration: document.getElementById("lbl-duration"),
  stepOverlayOpacity: document.getElementById("step-overlay-opacity"),
  lblOverlayOp: document.getElementById("lbl-overlay-op"),
  stepOverlayDir: document.getElementById("step-overlay-dir"),
  stepPhotoMotion: document.getElementById("step-photo-motion"),
  stepMotionCompatHint: document.getElementById("step-motion-compat-hint"),
  stepTheme: document.getElementById("step-theme"),
  stepOrder: document.getElementById("step-order"),
  stepId: document.getElementById("step-id"),

  // Campos Paso 5 (Vista previa)
  wizardPreviewStage: document.getElementById("wizard-preview-stage"),
  wizardPreviewIframe: document.getElementById("wizard-preview-iframe"),
  btnDeviceDesktop: document.getElementById("btn-device-desktop"),
  btnDeviceTablet: document.getElementById("btn-device-tablet"),
  btnDeviceMobile: document.getElementById("btn-device-mobile"),
  btnTestAnim: document.getElementById("btn-test-anim"),

  // Elementos gráficos adicionales y Editor Visual (FASE 7.4 / 7.5 / 7.6)
  layerFileInput: document.getElementById("layer-file-input"),
  btnAddLayerFromLibrary: document.getElementById("btn-add-layer-from-library"),
  step4LayersSummary: document.getElementById("step4-layers-summary"),
  step4LayersList: document.getElementById("step4-layers-list"),
  btnGoVisualEditor: document.getElementById("btn-go-visual-editor"),
  btnSkipToStep6: document.getElementById("btn-skip-to-step6"),
  visualEditorCard: document.getElementById("visual-editor-card"),
  veBtnFullscreen: document.getElementById("ve-btn-fullscreen"),
  veDeviceDesktop: document.getElementById("ve-device-desktop"),
  veDeviceTablet: document.getElementById("ve-device-tablet"),
  veDeviceMobile: document.getElementById("ve-device-mobile"),
  veBtnUndo: document.getElementById("ve-btn-undo"),
  veBtnRedo: document.getElementById("ve-btn-redo"),
  veToggleSnap: document.getElementById("ve-toggle-snap"),
  veToggleGuides: document.getElementById("ve-toggle-guides"),
  veToggleGrid: document.getElementById("ve-toggle-grid"),
  veToggleClean: document.getElementById("ve-toggle-clean"),
  veLayerFileInput: document.getElementById("ve-layer-file-input"),
  veBtnAddLibrary: document.getElementById("ve-btn-add-library"),
  veBtnResetAll: document.getElementById("ve-btn-reset-all"),
  veCanvasMount: document.getElementById("ve-canvas-mount"),
  step6PreviewMount: document.getElementById("step6-preview-mount"),
  veEmptyLayersNote: document.getElementById("ve-empty-layers-note"),
  veNoSelection: document.getElementById("ve-no-selection"),
  graphicLayersWarning: document.getElementById("graphic-layers-warning"),
  graphicLayersWorkspace: document.getElementById("graphic-layers-workspace"),
  structuralLayersList: document.getElementById("structural-layers-list"),
  graphicLayersList: document.getElementById("graphic-layers-list"),
  graphicLayerInspector: document.getElementById("graphic-layer-inspector"),
  layerInspectorThumb: document.getElementById("layer-inspector-thumb"),
  layerInspectorKind: document.getElementById("layer-inspector-kind"),
  layerCtrlName: document.getElementById("layer-ctrl-name"),
  layerCtrlDevice: document.getElementById("layer-ctrl-device"),
  layerDeviceOverrideBox: document.getElementById("layer-device-override-box"),
  layerCtrlDeviceOverride: document.getElementById("layer-ctrl-device-override"),
  btnLayerCopyToTablet: document.getElementById("btn-layer-copy-to-tablet"),
  btnLayerCopyToMobile: document.getElementById("btn-layer-copy-to-mobile"),
  layerCtrlX: document.getElementById("layer-ctrl-x"),
  lblLayerX: document.getElementById("lbl-layer-x"),
  layerCtrlY: document.getElementById("layer-ctrl-y"),
  lblLayerY: document.getElementById("lbl-layer-y"),
  layerCtrlWidth: document.getElementById("layer-ctrl-width"),
  lblLayerWidthTitle: document.getElementById("lbl-layer-width-title"),
  lblLayerWidth: document.getElementById("lbl-layer-width"),
  fieldLayerTextAlign: document.getElementById("field-layer-text-align"),
  lblLayerAlignTitle: document.getElementById("lbl-layer-align-title"),
  layerCtrlTextAlign: document.getElementById("layer-ctrl-text-align"),
  fieldLayerBtnGap: document.getElementById("field-layer-btn-gap"),
  layerCtrlBtnGap: document.getElementById("layer-ctrl-btn-gap"),
  lblLayerBtnGap: document.getElementById("lbl-layer-btn-gap"),
  layerCtrlOpacity: document.getElementById("layer-ctrl-opacity"),
  lblLayerOpacity: document.getElementById("lbl-layer-opacity"),
  btnLayerCenterH: document.getElementById("btn-layer-center-h"),
  btnLayerCenterV: document.getElementById("btn-layer-center-v"),
  btnLayerCenter: document.getElementById("btn-layer-center"),
  btnLayerUp: document.getElementById("btn-layer-up"),
  btnLayerDown: document.getElementById("btn-layer-down"),
  btnLayerToggleVis: document.getElementById("btn-layer-toggle-vis"),
  btnLayerReset: document.getElementById("btn-layer-reset"),
  btnLayerDuplicate: document.getElementById("btn-layer-duplicate"),
  btnLayerDelete: document.getElementById("btn-layer-delete"),

  // Biblioteca Multimedia
  mediaLibraryGrid: document.getElementById("media-library-grid"),
  mediaLibraryUploadInput: document.getElementById("media-library-upload-input"),

  // Configuración
  globalSettingsForm: document.getElementById("global-settings-form"),
  cfgAutoplay: document.getElementById("cfg-autoplay"),
  cfgInterval: document.getElementById("cfg-interval"),
  lblCfgInterval: document.getElementById("lbl-cfg-interval"),
  cfgFadeDuration: document.getElementById("cfg-fade-duration"),
  lblCfgFade: document.getElementById("lbl-cfg-fade"),
  cfgDefaultAnim: document.getElementById("cfg-default-anim"),
  cfgDefaultOverlay: document.getElementById("cfg-default-overlay"),
  lblCfgOverlay: document.getElementById("lbl-cfg-overlay"),

  // Modales
  modalMediaPicker: document.getElementById("modal-media-picker"),
  modalMediaGrid: document.getElementById("modal-media-grid"),
  btnCloseMediaModal: document.getElementById("btn-close-media-modal"),

  modalDeleteBanner: document.getElementById("modal-delete-banner"),
  deleteBannerNameLabel: document.getElementById("delete-banner-name-label"),
  btnCancelDelBanner: document.getElementById("btn-cancel-del-banner"),
  btnConfirmDelBanner: document.getElementById("btn-confirm-del-banner"),
  btnCloseDelModal: document.getElementById("btn-close-del-modal"),

  modalMediaInUse: document.getElementById("modal-media-in-use"),
  modalInuseMessage: document.getElementById("modal-inuse-message"),
  btnAckInuse: document.getElementById("btn-ack-inuse"),
  btnCloseInuseModal: document.getElementById("btn-close-inuse-modal"),

  toastContainer: document.getElementById("toast-container"),
};

// ===========================================================================
// INICIALIZACIÓN
// ===========================================================================
async function init() {
  await Promise.all([loadBanners(), loadMedia(), loadSettings()]);
  setupTabNavigation();
  setupWizard();
  setupCinematicControls();
  setupMediaLibrary();
  chooseSvgPublication = setupSvgPublication(repo.prepareLibraryImage);
  setupImageConverter(loadMedia, storeUploadedImage, async (storedItem) => {
    await loadMedia();
    const resolved = state.mediaList.find(m => m.id === storedItem.id) || repo.resolveBannerMedia(storedItem, storedItem);
    selectMediaForBanner(resolved);
  });
  setupSettings();
  setupModals();
  document.getElementById("btn-return-home").addEventListener("click", async event => {
    if (!bannerCommit) return;
    event.preventDefault();
    const url = event.currentTarget.href;
    try {
      await bannerCommit;
      location.assign(url);
    } catch {
      // El guardado informa el error y conserva el borrador.
    }
  });

  // Escuchar mensajes del iframe de preview (sincronización de vista previa y arrastre de elementos adicionales)
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== elements.wizardPreviewIframe.contentWindow) return;
    if (e.data?.type === "PREVIEW_READY") {
      state.wizard.previewReady = true;
      if (state.wizard.currentStep === 5 || state.wizard.currentStep === 6) {
        updateWizardPreview();
      }
    } else if (e.data?.type === "SCENE_TIME") {
      if (e.data.version === scenePreviewVersion && state.wizard.currentStep === 5) sceneStudio?.receive(e.data);
    } else if (e.data?.type === "LAYER_SELECTED") {
      state.wizard.selectedLayerId = e.data.layerId;
      renderGraphicLayersEditor({ skipPreviewSync: true });
    } else if (e.data?.type === "LAYER_GEOMETRY_READY") {
      if (state.wizard.currentStep === 5) syncInspectorGeometry();
    } else if (e.data?.type === "LAYER_UPDATED") {
      applyInteractiveLayerPatch(e.data.layerId, e.data.patch, e.data.device || "desktop", Boolean(e.data.committed));
    }
  });

  // Advertir antes de salir si hay cambios sin guardar en el asistente
  window.addEventListener("beforeunload", (e) => {
    if (state.wizard.isDirty && state.activeTab === "wizard") {
      e.preventDefault();
      e.returnValue = "";
    }
  });
}

// ===========================================================================
// 1. NAVEGACIÓN POR PESTAÑAS (TABS)
// ===========================================================================
function setupTabNavigation() {
  const tabs = [...elements.tabButtons];
  tabs.forEach((btn, index) => {
    btn.addEventListener("keydown", event => {
      const key = event.key;
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
      event.preventDefault();
      const next = key === "Home" ? 0 : key === "End" ? tabs.length - 1 :
        (index + (key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus();
    });
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.tab;
      if (targetTab === state.activeTab) return;

      // Si sale del asistente con cambios, solicitar confirmación
      if (state.activeTab === "wizard" && state.wizard.isDirty) {
        if (!confirm("Tienes cambios sin guardar en el asistente. ¿Deseas descartarlos y cambiar de pestaña?")) {
          return;
        }
        resetWizardState();
      }

      switchTab(targetTab);
    });
  });

  // Botón rápido "Nuevo banner" en Mis Banners
  elements.btnQuickCreate.addEventListener("click", () => {
    resetWizardState();
    switchTab("wizard");
  });

  const addCommercial = document.getElementById("btn-add-commercial");
  addCommercial.addEventListener("click", async () => {
    addCommercial.disabled = true;
    try {
      const added = await repo.addCommercialBanners();
      await loadBanners();
      showToast(added ? `Banners comerciales añadidos: ${added}` : "Los seis banners comerciales ya están en el estudio.");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      addCommercial.disabled = false;
    }
  });
}

function switchTab(tabName) {
  if (tabName !== "wizard") sceneStudio?.suspend();
  state.activeTab = tabName;

  // Actualizar botones
  elements.tabButtons.forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-selected", isActive ? "true" : "false");
    btn.tabIndex = isActive ? 0 : -1;
  });

  // Actualizar paneles
  elements.tabPanels.forEach((panel) => {
    const isTarget = panel.id === `panel-${tabName}`;
    panel.classList.toggle("is-active", isTarget);
    panel.hidden = !isTarget;
  });

  // Refrescar contenidos según la pestaña
  if (tabName === "banners") {
    loadBanners();
  } else if (tabName === "media") {
    loadMedia();
  } else if (tabName === "settings") {
    loadSettings();
  }
}

// ===========================================================================
// 2. MIS BANNERS (CUADRÍCULA RESPONSIVE DE TARJETAS)
// ===========================================================================
async function loadBanners() {
  state.banners = await repo.getAllBanners({ resolveMedia: true });
  scheduleMediaUrlCleanup();
  updateBannersStats();
  const focusedBanner = document.activeElement?.closest(".btn-delete-action")?.closest(".banner-card")?.dataset.id;
  renderBannersGrid();
  if (focusedBanner) focusDeleteAction(focusedBanner);
}

function updateBannersStats() {
  const total = state.banners.length;
  const active = state.banners.filter((b) => b.active).length;
  const inactive = total - active;

  elements.metricTotal.textContent = total;
  elements.metricActive.textContent = active;
  elements.metricInactive.textContent = inactive;
  elements.tabCountBanners.textContent = total;
}

function renderBannersGrid() {
  elements.bannersGrid.innerHTML = "";

  if (state.banners.length === 0) {
    elements.bannersGrid.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 3rem 1.5rem; text-align: center; color: var(--muted); background: var(--admin-surface-card); border-radius: 0.85rem; border: 1px dashed var(--admin-border-subtle);">
        <p style="margin: 0 0 1rem; font-size: 1rem; color: var(--warm);">No hay ningún banner registrado.</p>
        <button type="button" class="btn-primary" id="btn-empty-create">
          ${ICONS.plus}
          <span>Crear el primer banner</span>
        </button>
      </div>
    `;
    document.getElementById("btn-empty-create")?.addEventListener("click", () => {
      resetWizardState();
      switchTab("wizard");
    });
    return;
  }

  state.banners.forEach((banner, index) => {
    const card = document.createElement("article");
    card.className = `banner-card ${banner.active ? "" : "is-inactive"}`;
    card.dataset.id = banner.id;

    const titleText = Array.isArray(banner.title) ? banner.title[0] : (banner.title || "Sin título");
    const titleAccent = Array.isArray(banner.title) ? banner.title[1] : (banner.titleAccent || "");
    const thumbUrl = banner.desktopImage || banner.mobileImage || "";
    const durationSec = banner.durationMs ? Math.round(banner.durationMs / 1000) : 10;
    const primary = bannerAction(banner);
    const secondary = bannerAction(banner, true);

    card.innerHTML = `
      <div class="banner-card__media">
        ${thumbUrl
          ? `<img src="${escapeHtml(thumbUrl)}" alt="" class="banner-card__img" loading="lazy">`
          : `<div style="width:100%;height:100%;background:linear-gradient(135deg,var(--navy),var(--burgundy));display:flex;align-items:center;justify-content:center;color:var(--warm);font-weight:700;">STUDIO</div>`}
        <div class="banner-card__media-overlay"></div>
        <span class="banner-card__order-badge">#${banner.order || (index + 1)}</span>
        <span class="banner-card__status-pill ${banner.active ? "banner-card__status-pill--active" : "banner-card__status-pill--inactive"}">
          ${banner.active ? "● Activo" : "○ Inactivo"}
        </span>
        <span class="banner-card__duration-badge">${durationSec} s</span>
      </div>

      <div class="banner-card__body">
        <span class="banner-card__category">${escapeHtml(banner.category || "General")}</span>
        <h3 class="banner-card__title">
          ${escapeHtml(titleText)} ${titleAccent ? `<em>${escapeHtml(titleAccent)}</em>` : ""}
        </h3>
        <p class="banner-card__desc">${escapeHtml(banner.description || "")}</p>
        <div class="banner-card__action-tags">
          <span class="action-tag">${primary.text && primary.destination !== "none" ? escapeHtml(primary.text) : "Sin botón principal"}</span>
          ${banner.secondaryEnabled !== false && secondary.text && secondary.destination !== "none"
            ? `<span class="action-tag">${escapeHtml(secondary.text)}</span>` : ""}
        </div>
      </div>

      <div class="banner-card__footer">
        <div class="card-order-controls">
          <button type="button" class="card-order-btn btn-order-up" aria-label="Subir orden" ${index === 0 ? "disabled" : ""}>
            ${ICONS.arrowUp}
          </button>
          <button type="button" class="card-order-btn btn-order-down" aria-label="Bajar orden" ${index === state.banners.length - 1 ? "disabled" : ""}>
            ${ICONS.arrowDown}
          </button>
        </div>

        <label class="switch-control" title="${banner.active ? 'Desactivar banner' : 'Activar banner'}">
          <input type="checkbox" class="toggle-active-input" aria-label="Publicar banner en portada" ${banner.active ? "checked" : ""}>
          <span class="switch-track"><span class="switch-thumb"></span></span>
        </label>

        <div class="card-action-buttons">
          <button type="button" class="card-action-btn btn-preview-action" aria-label="Visualizar banner" title="Visualizar banner en vista previa">
            ${ICONS.eye}
          </button>
          <button type="button" class="card-action-btn btn-edit-action" aria-label="Editar banner" title="Editar banner">
            ${ICONS.pencil}
          </button>
          <button type="button" class="card-action-btn btn-duplicate-action" aria-label="Duplicar banner" title="Duplicar banner">
            ${ICONS.copy}
          </button>
          <button type="button" class="card-action-btn card-action-btn--delete btn-delete-action" aria-label="Eliminar banner" title="Eliminar banner">
            ${ICONS.trash}
          </button>
        </div>
      </div>
    `;

    // Eventos
    card.querySelector(".btn-order-up").addEventListener("click", () => reorderItem(index, -1));
    card.querySelector(".btn-order-down").addEventListener("click", () => reorderItem(index, 1));
    card.querySelector(".toggle-active-input").addEventListener("change", (e) => toggleActive(banner.id, e.target.checked));
    card.querySelector(".btn-preview-action").addEventListener("click", () => previewSingleBanner(banner));
    card.querySelector(".btn-edit-action").addEventListener("click", () => openWizardToEdit(banner));
    card.querySelector(".btn-duplicate-action").addEventListener("click", () => duplicateItem(banner.id));
    card.querySelector(".btn-delete-action").addEventListener("click", () => promptDeleteBanner(banner));

    elements.bannersGrid.appendChild(card);
  });
}

async function reorderItem(currentIndex, delta) {
  const targetIndex = currentIndex + delta;
  if (targetIndex < 0 || targetIndex >= state.banners.length) return;

  const ids = state.banners.map((b) => b.id);
  const [movedId] = ids.splice(currentIndex, 1);
  ids.splice(targetIndex, 0, movedId);

  await repo.reorderBanners(ids);
  await loadBanners();
  showToast("Orden de banners actualizado");
}

async function toggleActive(bannerId, newStatus) {
  await repo.toggleBannerActive(bannerId, newStatus);
  await loadBanners();
  showToast(newStatus ? "Banner activado en la portada" : "Banner desactivado");
}

async function duplicateItem(bannerId) {
  try {
    const copy = await repo.duplicateBanner(bannerId);
    await loadBanners();
    showToast(`Banner duplicado como «${copy.id}» (Inactivo)`, "success");
  } catch (err) {
    showToast("Error al duplicar: " + err.message, "error");
  }
}

function promptDeleteBanner(banner) {
  state.pendingDeleteBannerId = banner.id;
  const name = Array.isArray(banner.title) ? banner.title.join(" ") : (banner.title || banner.id);
  elements.deleteBannerNameLabel.textContent = `«${name}»`;
  elements.modalDeleteBanner.showModal();
}

function focusDeleteAction(id) {
  const card = [...elements.bannersGrid.querySelectorAll(".banner-card")].find(item => item.dataset.id === id);
  (card?.querySelector(".btn-delete-action") ?? elements.btnQuickCreate).focus({ preventScroll: true });
}

function previewSingleBanner(banner) {
  // Cargar en el asistente en el paso 6 (Revisión y publicación limpia)
  state.wizard.isEditing = true;
  state.wizard.editingId = banner.id;
  loadBannerIntoWizardDraft(banner);
  elements.wizardModeBadge.textContent = "Visualizando banner";
  elements.tabWizardLabel.textContent = "Editar banner";
  switchTab("wizard");
  goToWizardStep(6);
}

// ===========================================================================
// 3. ASISTENTE DE CREACIÓN Y EDICIÓN (6 PASOS)
// ===========================================================================
function setupWizard() {
  // Navegación por botones de pasos (Stepper)
  elements.stepIndicators.forEach((ind) => {
    ind.addEventListener("click", () => {
      const targetStep = parseInt(ind.dataset.step, 10);
      // Solo permite avanzar si los pasos previos son válidos
      if (targetStep > state.wizard.currentStep) {
        if (!validateStep(state.wizard.currentStep)) return;
      }
      goToWizardStep(targetStep);
    });
  });

  // Botón Siguiente
  elements.btnWizardNext.addEventListener("click", () => {
    if (validateStep(state.wizard.currentStep)) {
      goToWizardStep(state.wizard.currentStep + 1);
    }
  });

  // Botón Anterior
  elements.btnWizardPrev.addEventListener("click", () => {
    goToWizardStep(state.wizard.currentStep - 1);
  });

  // Botón Volver al Editor Visual (Paso 5) desde Revisión (Paso 6)
  elements.btnPrevToStep4.addEventListener("click", () => {
    goToWizardStep(5);
  });

  // Botón Descartar cambios
  elements.btnDiscardWizard.addEventListener("click", () => {
    if (state.wizard.isDirty) {
      if (!confirm("¿Deseas descartar los cambios del banner?")) return;
    }
    resetWizardState();
    switchTab("banners");
  });

  // Botones de publicación en la revisión final
  elements.btnSaveInactive.addEventListener("click", () => saveWizardBanner(false));
  elements.btnSaveAndPublish.addEventListener("click", () => saveWizardBanner(true));

  // Configuración de Sliders y Campos Reactivos
  setupWizardInputs();

  // Zona de Carga de Imagen (Paso 2)
  setupWizardImageDropzone();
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
    if (elements.stepTemplateHint) {
      elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.custom.description;
    }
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
  // Si estamos editando un banner existente que ya fue cargado, o si el usuario hizo cambios manuales, respetar sus ajustes
  if (state.wizard.isEditing || state.wizard.manualAppearance) return;

  const isVerticalOrSquare = aspect <= 1.15;
  const targetTemplate = isVerticalOrSquare ? "poster" : "cinematic";
  if (state.wizard.draft.lastAutoTemplate === targetTemplate) return;
  state.wizard.draft.lastAutoTemplate = targetTemplate;

  applyVisualTemplate(targetTemplate, { fromAutoDetection: true });
}

function setupWizardInputs() {
  const markDirty = () => {
    state.wizard.isDirty = true;
    updateMotionCompatibilityHint();
  };
  framingEditor = setupFramingEditor(() => elements.stepAlignment.value, markDirty, handleDetectedImageAspect);
  actionEditor = setupActionEditor(markDirty);

  // Paso 1
  [elements.stepCategory, elements.stepTitle1, elements.stepTitle2, elements.stepDescription].forEach((inp) => {
    inp.addEventListener("input", markDirty);
  });

  // Selector de Plantillas Visuales en Paso 4
  elements.stepVisualTemplate?.addEventListener("change", (e) => {
    const newTpl = e.target.value;
    if (newTpl === "custom") {
      state.wizard.manualAppearance = true;
      if (elements.stepTemplateHint) {
        elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.custom.description;
      }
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

  // Paso 4: Apariencia (marcar como personalizado cuando se modifica manualmente)
  const markManualAppearance = () => {
    state.wizard.manualAppearance = true;
    state.wizard.draft.visualTemplate = "custom";
    if (elements.stepVisualTemplate) elements.stepVisualTemplate.value = "custom";
    if (elements.stepTemplateHint) {
      elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.custom.description;
    }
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
    if (elements.stepAlignment.value === "right") {
      elements.stepOverlayDir.value = "to left";
    } else if (elements.stepAlignment.value === "left") {
      elements.stepOverlayDir.value = "to right";
    }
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
      frame.style.setProperty("--preview-frame-height", (frame.clientWidth * height / width) + "px");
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
      renderGraphicLayersEditor();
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
    if (elements.wizardPreviewIframe.contentWindow?.replayAnimation) {
      elements.wizardPreviewIframe.contentWindow.replayAnimation();
    }
  });

  setupGraphicLayersControls();
}

function goToWizardStep(stepNumber) {
  if (stepNumber < 1 || stepNumber > 6) return;
  if (state.wizard.currentStep !== stepNumber) {
    sceneStudio?.suspend();
    sceneStudio?.reset();
  }
  state.wizard.currentStep = stepNumber;

  // Si salimos del paso 5 y estaba en pantalla completa, restaurar vista normal
  if (stepNumber !== 5 && elements.visualEditorCard?.classList.contains("is-fullscreen")) {
    elements.visualEditorCard.classList.remove("is-fullscreen");
    if (elements.veBtnFullscreen) elements.veBtnFullscreen.textContent = "Pantalla completa";
  }

  // Actualizar indicadores del stepper
  elements.stepIndicators.forEach((ind) => {
    const s = parseInt(ind.dataset.step, 10);
    ind.classList.toggle("is-active", s === stepNumber);
    ind.classList.toggle("is-completed", s < stepNumber);
  });

  // Mostrar panel correspondiente
  elements.stepPanels.forEach((panel) => {
    const s = parseInt(panel.dataset.step, 10);
    const isTarget = s === stepNumber;
    panel.classList.toggle("is-active", isTarget);
    panel.hidden = !isTarget;
  });

  // Ajustar visibilidad de botones de navegación inferior
  elements.btnWizardPrev.disabled = stepNumber === 1;
  elements.wizardNavFooter.hidden = stepNumber === 6; // El paso 6 tiene sus propios botones de publicación

  // Montar el escenario de vista previa compartido según el paso (Paso 5: Editor Visual / Paso 6: Revisión Limpia)
  if (stepNumber === 5) {
    mountWizardStage(document.querySelector("#scene-studio").open ? document.querySelector("#scene-preview-dock") : elements.veCanvasMount);
    requestAnimationFrame(() => {
      resizeWizardPreviewStage();
      renderGraphicLayersEditor({skipPreviewSync:true});
      updateWizardPreview();
    });
  } else if (stepNumber === 6) {
    mountWizardStage(elements.step6PreviewMount);
    requestAnimationFrame(() => {
      resizeWizardPreviewStage();
      updateWizardPreview();
    });
  }

  // Desplazar hacia arriba del asistente
  elements.wizardContainer.scrollIntoView({ behavior: "smooth", block: "start" });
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

// ---------------------------------------------------------------------------
// 4. OPTIMIZACIÓN EN EL NAVEGADOR Y GESTIÓN DE IMAGEN EN PASO 2
// ---------------------------------------------------------------------------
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
    if (e.dataTransfer.files?.length) {
      await processUploadedImage(e.dataTransfer.files[0]);
    }
  });

  input.addEventListener("change", async () => {
    if (input.files?.length) {
      await processUploadedImage(input.files[0]);
    }
  });

  // Botón cambiar imagen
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

  // Botón selector de biblioteca
  elements.btnOpenMediaModal.addEventListener("click", openMediaPickerModal);
}

async function processUploadedImage(file) {
  const current = ++uploadVersion;
  imageBusy = true;
  state.wizard.isDirty = true;
  try {
    const stored = await storeUploadedImage(file);
    if (current !== uploadVersion) return;
    if (!stored) {
      elements.singleFileInput.value = "";
      return;
    }
    const item = repo.resolveBannerMedia(stored);
    assignWizardImage(item);
    showToast(item.complexityWarning ? "SVG guardado. Su complejidad puede ralentizar la portada." : "Imagen guardada en la biblioteca.", "success");
    await loadMedia();
  } catch (err) {
    if (current === uploadVersion) showToast("Error al procesar la imagen: " + err.message, "error");
  } finally {
    if (current === uploadVersion) imageBusy = false;
  }
}

async function storeUploadedImage(file) {
  let image;
  try {
    image = await repo.prepareLibraryImage(file);
  } catch (error) {
    if (error.code !== "svg-publication") throw error;
    image = await chooseSvgPublication(file, error.svg);
  }
  if (!image) return null;
  const suffix = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
  return repo.saveMediaItem({ ...image, id: `media-${Date.now().toString(36)}-${suffix}`, createdAt: Date.now() });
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
  if (elements.previewTabletInfo) {
    elements.previewTabletInfo.textContent = tabInfo;
  }
  elements.previewMobileInfo.textContent = mobInfo;

  elements.singleDropzone.hidden = true;
  elements.imageProcessedPreview.hidden = false;
  framingEditor.refresh();
}

// ---------------------------------------------------------------------------
// 5. VISTA PREVIA Y GUARDADO FINAL
// ---------------------------------------------------------------------------
function collectWizardData() {
  const t1 = elements.stepTitle1.value.trim();
  const t2 = elements.stepTitle2.value.trim();
  const title = t2 ? [t1, t2] : t1;

  // Generar ID limpio si no se proporcionó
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

  const existing = state.banners.find(banner => state.wizard.editingId === banner.id);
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

  const graphicLayers = Array.isArray(d.graphicLayers)
    ? d.graphicLayers.map((l, idx) => normalizeGraphicLayer(l, idx))
    : [];
  const alignmentVal = elements.stepAlignment.value || "left";
  const contentLayers = normalizeContentLayers(d.contentLayers, alignmentVal);

  return {
    ...existing,
    id: id,
    category: elements.stepCategory.value.trim(),
    title: title,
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
    durationMs: durationMs,
    focalPosition: desktop.x + "% " + desktop.y + "%",
    tabletFocalPosition: tablet.x + "% " + tablet.y + "%",
    mobileFocalPosition: mobile.x + "% " + mobile.y + "%",
    overlayOpacity: overlayOpacity,
    overlaySpread: d.overlaySpread ?? existing?.overlaySpread ?? 0.55,
    overlayDirection: elements.stepOverlayDir.value,
    photoMotion: elements.stepPhotoMotion.value,
    placeholderTheme: elements.stepTheme.value,
    order: parseInt(elements.stepOrder.value, 10) || 1,
  };
}

function previewLayerGeometry(id) {
  try { return elements.wizardPreviewIframe.contentWindow?.getLayerGeometry?.(id) || null; }
  catch { return null; }
}
function syncInspectorGeometry() {
  const g = previewLayerGeometry(state.wizard.selectedLayerId);
  if (!g) return;
  for (const [key, input, label] of [['x', elements.layerCtrlX, elements.lblLayerX], ['y', elements.layerCtrlY, elements.lblLayerY], ['widthPct', elements.layerCtrlWidth, elements.lblLayerWidth]]) {
    if (document.activeElement !== input) input.value = g[key];
    label.textContent = `${g[key]}%`;
  }
  if (g.textAlign && elements.layerCtrlTextAlign) elements.layerCtrlTextAlign.value=g.textAlign;
  syncCompositionWarnings();
}

function syncCompositionWarnings() {
  if (state.wizard.currentStep !== 5 || !elements.graphicLayersWarning) return;
  try {
    const warnings=elements.wizardPreviewIframe.contentWindow?.getCompositionWarnings?.();
    if(!warnings)return;
    elements.graphicLayersWarning.hidden=warnings.length===0;
    elements.graphicLayersWarning.textContent=warnings.length?'Advertencia de composición: '+warnings.join(' '):'';
  }catch{}
}
function selectPreviewLayer(id) {
  try{elements.wizardPreviewIframe.contentWindow?.selectLayer?.(id)}catch{}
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
        selectedLayerId: isEditorStep ? (state.wizard.selectedLayerId || null) : null,
        transport: isEditorStep ? sceneStudio?.getTransport() : undefined,
        sceneVersion: ++scenePreviewVersion,
        compare,
      });
      previewBanner = banner;
      scheduleMediaUrlCleanup();
      if (isEditorStep) syncInspectorGeometry();
    }
  } catch (e) {
    console.warn("No se pudo enviar vista previa:", e);
  }
}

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
      ].filter(([, value]) => value.trim()).map(([id]) => id);
      const actions = actionEditor.read();
      if (actions.buttonText && actions.buttonDestination !== "none") content.push("primaryButton");
      if (actions.secondaryEnabled && actions.secondaryButton?.text && actions.secondaryButton.destination !== "none") content.push("secondaryButton");
      return {
        ...sceneHistoryState(), graphics, selection: selectedLayerId,
        device: elements.wizardPreviewStage.dataset.mode,
        duration: (Number(elements.stepDuration.value) || 10) * 1000,
        tracks: [
          { id: "background", name: "Fondo" },
          ...content.map(id => ({ id, name: STRUCTURAL_LAYER_META[id].name })),
          ...graphics.map(({ id, name }) => ({ id, name })),
        ],
      };
    },
    control: (mode, time) => elements.wizardPreviewIframe.contentWindow?.controlScene?.(mode, time),
    refreshPreview: () => updateWizardPreview(),
    compare: () => updateWizardPreview({ compare: true }),
    device: mode => document.querySelector("#ve-device-" + mode).click(),
    dock(open) {
      if (state.wizard.currentStep !== 5) return;
      mountWizardStage(open ? document.querySelector("#scene-preview-dock") : elements.veCanvasMount);
      resizeWizardPreviewStage();
    },
    select(id) {
      if (id === "background") return;
      state.wizard.selectedLayerId = id;
      selectPreviewLayer(id);
      renderGraphicLayersEditor({ skipPreviewSync: true });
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
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    },
    tint(id, tint) {
      const layer = state.wizard.draft.graphicLayers.find(item => item.id === id);
      if (!layer || !/^#[0-9a-f]{6}$/i.test(tint)) return;
      layer.tint = tint;
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    },
    addShape(kind, name) {
      const draft = state.wizard.draft;
      const layers = draft.graphicLayers ??= [];
      const graphic = createGraphicLayer({ kind, name, alignment: elements.stepAlignment.value, existingLayers: layers });
      layers.push(graphic);
      state.wizard.selectedLayerId = graphic.id;
      state.wizard.isDirty = true;
      recordLayerHistorySnapshot();
      renderGraphicLayersEditor();
    },
  });
}

async function saveWizardBanner(publishActive) {
  if (bannerCommit || !validateStep(1) || !validateStep(2) || !validateStep(3)) return;

  const data = collectWizardData();
  data.active = Boolean(publishActive);

  bannerCommit = repo.saveBanner(data, { createOnly: state.wizard.editingId !== data.id });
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

function loadBannerIntoWizardDraft(banner) {
  uploadVersion++;
  imageBusy = false;
  framingEditor.reset(banner);
  actionEditor.reset(banner);
  const isArr = Array.isArray(banner.title);
  elements.stepCategory.value = banner.category || "";
  elements.stepTitle1.value = isArr ? banner.title[0] : (banner.title || "");
  elements.stepTitle2.value = isArr ? (banner.title[1] || "") : (banner.titleAccent || "");
  elements.stepDescription.value = banner.description || "";

  // Apariencia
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

  // Imagen
  const libItem = banner.mediaId ? state.mediaList.find(m => m.id === banner.mediaId) : null;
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
  state.wizard.draft.preferredVariant = banner.preferredVariant === "webp" ? "auto" : (banner.preferredVariant || "auto");
  state.wizard.draft.mediaId = banner.mediaId || null;
  state.wizard.draft.displayName = libItem?.name || banner.id;

  const dims = srcItem?.dimensions || (srcItem?.desktopWidth ? `${srcItem.desktopWidth} × ${srcItem.desktopHeight} px` : "1672 × 941 px");
  const size = srcItem?.sizeText || (srcItem?.desktopSize ? `${(srcItem.desktopSize / 1024).toFixed(1)} KB` : "Optimizada");
  const tabDims = srcItem?.tabletWidth ? `${srcItem.tabletWidth} × ${srcItem.tabletHeight} px` : "";
  const tabSize = srcItem?.tabletSize ? `${(srcItem.tabletSize / 1024).toFixed(1)} KB` : "";
  const mobDims = srcItem?.mobileWidth ? `${srcItem.mobileWidth} × ${srcItem.mobileHeight} px` : "";
  const mobSize = srcItem?.mobileSize ? `${(srcItem.mobileSize / 1024).toFixed(1)} KB` : "";

  state.wizard.draft.deskInfoText = `${dims} · ${size}`;
  state.wizard.draft.tabInfoText = tabDims && tabSize
    ? `${tabDims} · ${tabSize}`
    : (state.wizard.draft.tabletImage ? "Variante tablet (Tablet WebP)" : `Usa variante escritorio (${dims})`);
  state.wizard.draft.mobInfoText = mobDims && mobSize
    ? `${mobDims} · ${mobSize}`
    : (state.wizard.draft.mobileImage ? "Variante móvil (Mobile WebP)" : "Usa la imagen principal");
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
  layerHistory.reset(
    state.wizard.draft.graphicLayers,
    state.wizard.selectedLayerId,
    state.wizard.draft.contentLayers,
    sceneHistoryState()
  );
  renderGraphicLayersEditor();

  if (state.wizard.draft.desktopImage || state.wizard.draft.mobileImage) {
    configureWizardVariantSelector(libItem || banner);
    refreshWizardVariantDisplay();
  } else {
    elements.imageProcessedPreview.hidden = true;
    if (elements.wizardVariantSelectorBox) elements.wizardVariantSelectorBox.hidden = true;
    elements.singleDropzone.hidden = false;
  }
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

  const pref = state.wizard.draft.preferredVariant === "webp" ? "auto" : (state.wizard.draft.preferredVariant || "auto");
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
  const pref = d.preferredVariant === "webp" ? "auto" : (d.preferredVariant || "auto");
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
        : (d.desktopImage || d.tabletImage || d.mobileImage);
  const tabUrl = useSvg
    ? d.svgImage
    : pref === "desktop" && d.desktopImage
      ? d.desktopImage
      : pref === "mobile" && d.mobileImage
        ? d.mobileImage
        : (d.tabletImage || d.desktopImage || d.mobileImage);
  const mobUrl = useSvg
    ? d.svgImage
    : pref === "desktop" && d.desktopImage
      ? d.desktopImage
      : pref === "tablet" && d.tabletImage
        ? d.tabletImage
        : (d.mobileImage || d.tabletImage || d.desktopImage);

  const deskInfo = useSvg
    ? (d.svgInfoText || "Variante SVG vectorial")
    : (d.deskInfoText || "Escritorio asignado");
  const tabInfo = useSvg
    ? "Escalable vectorial (SVG)"
    : pref === "desktop"
      ? (d.deskInfoText || "Forzada variante escritorio")
      : pref === "mobile"
        ? (d.mobInfoText || "Forzada variante móvil")
        : (d.tabInfoText || (d.tabletImage ? "Variante tablet (Tablet WebP)" : "Usa variante escritorio"));
  const mobInfo = useSvg
    ? "Escalable vectorial (SVG)"
    : pref === "desktop"
      ? (d.deskInfoText || "Forzada variante escritorio")
      : pref === "tablet"
        ? (d.tabInfoText || "Forzada variante tablet")
        : (d.mobInfoText || (d.mobileImage ? "Variante móvil (Mobile WebP)" : "Usa la imagen principal"));

  displayWizardImagePreview(d.displayName || "imagen.webp", deskUrl, tabUrl, mobUrl, deskInfo, tabInfo, mobInfo);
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
  if (elements.stepTemplateHint) {
    elements.stepTemplateHint.textContent = VISUAL_TEMPLATES.cinematic.description;
  }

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
    order: (state.banners.length + 1),
  };

  layerHistory.reset(
    state.wizard.draft.graphicLayers,
    state.wizard.selectedLayerId,
    state.wizard.draft.contentLayers,
    sceneHistoryState()
  );
  renderGraphicLayersEditor();
  elements.stepOrder.value = state.wizard.draft.order;
  goToWizardStep(1);
}

// ===========================================================================
// 6. BIBLIOTECA MULTIMEDIA
// ===========================================================================
async function loadMedia() {
  state.mediaList = await repo.getMediaList();
  elements.tabCountMedia.textContent = state.mediaList.length;
  renderMediaLibraryGrid();
  scheduleMediaUrlCleanup();
}

function scheduleMediaUrlCleanup() {
  if (mediaCleanupTimer !== undefined) return;
  mediaCleanupTimer = setTimeout(() => {
    mediaCleanupTimer = undefined;
    const inUse = new Set();
    const keep = url => { if (typeof url === "string" && url.startsWith("blob:")) inUse.add(url); };
    const records = [
      ...state.banners, ...state.mediaList, ...pickerMedia, state.wizard.draft, previewBanner,
      ...layerHistory.undoStack, ...layerHistory.redoStack,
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
    repo.revokeUnusedMediaUrls(inUse);
  }, 0);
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
        ${!item.isBuiltin ? `
          <button type="button" class="card-action-btn card-action-btn--delete btn-del-media" title="Eliminar de la biblioteca">
            ${ICONS.trash}
          </button>
        ` : `<span></span>`}
      </div>
    `;

    card.querySelector(".btn-use-media").addEventListener("click", () => {
      selectMediaForBanner(item);
    });
    card.querySelector(".btn-download-svg-original")?.addEventListener("click", () =>
      downloadSvg(item.originalSvg, item.originalSvgName));

    const delBtn = card.querySelector(".btn-del-media");
    if (delBtn) {
      delBtn.addEventListener("click", () => handleDeleteMedia(item));
    }

    elements.mediaLibraryGrid.appendChild(card);
  });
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
  state.wizard.draft.tabInfoText = tabDims && tabSize
    ? `${tabDims} · ${tabSize}`
    : (item.tabletImage ? "Variante tablet" : `Usa variante escritorio (${dims})`);
  state.wizard.draft.mobInfoText = mobDims && mobSize
    ? `${mobDims} · ${mobSize}`
    : (item.mobileImage ? "Variante móvil" : "Usa la imagen principal");
  state.wizard.draft.svgInfoText = item.svgWidth
    ? `${item.svgWidth} × ${item.svgHeight} px · ${(item.svgSize / 1024).toFixed(1)} KB`
    : "Variante SVG vectorial";

  configureWizardVariantSelector(item);
  refreshWizardVariantDisplay();
}

function selectMediaForBanner(item) {
  uploadVersion++;
  imageBusy = false;
  assignWizardImage(item);
  // Cerrar modal si estaba abierto
  elements.modalMediaPicker.close();

  // Llevar al asistente en el paso 2
  switchTab("wizard");
  goToWizardStep(2);
  showToast(`Fotografía «${item.name}» asignada al banner`, "success");
}

async function handleDeleteMedia(item) {
  try {
    await repo.deleteMediaItem(item.id);
    await loadMedia();
    showToast("Imagen eliminada de la biblioteca", "success");
  } catch (err) {
    elements.modalInuseMessage.textContent = err.message;
    elements.modalMediaInUse.showModal();
  }
}

function setupMediaLibrary() {
  elements.mediaLibraryUploadInput.addEventListener("change", async (e) => {
    if (e.target.files?.length) {
      try {
        showToast("Optimizando y subiendo imagen...", "info");
        const item = await storeUploadedImage(e.target.files[0]);
        if (!item) return;
        await loadMedia();
        showToast(item.complexityWarning ? "SVG guardado. Su complejidad puede ralentizar la portada." : "Imagen agregada a la biblioteca.", "success");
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
        addGraphicLayerFromMediaItem(item);
        elements.modalMediaPicker.close();
      } else {
        selectMediaForBanner(item);
      }
    });

    elements.modalMediaGrid.appendChild(card);
  });

  elements.modalMediaPicker.showModal();
}

// ===========================================================================
// 6.5. ELEMENTOS GRÁFICOS Y CAPAS ESTRUCTURALES EN EL EDITOR VISUAL (FASE 7.4 / 7.5 / 7.6)
// ===========================================================================
function ensureDraftContentLayers() {
  const alignment = elements.stepAlignment?.value || "left";
  state.wizard.draft.contentLayers = normalizeContentLayers(state.wizard.draft.contentLayers, alignment);
  return state.wizard.draft.contentLayers;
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
    sceneHistoryState()
  );
  updateUndoRedoButtons();
  scheduleMediaUrlCleanup();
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
  return repo.saveMediaItem({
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
  const selId = state.wizard.selectedLayerId;
  const contentMap = ensureDraftContentLayers();
  if (selId && isStructuralLayerId(selId)) {
    return { isStructural: true, layer: contentMap[selId] };
  }
  const list = state.wizard.draft.graphicLayers || [];
  const graphic = list.find(l => l.id === selId) || list[0] || null;
  if (graphic) {
    return { isStructural: false, layer: graphic };
  }
  return { isStructural: true, layer: contentMap.titleLine1 };
}

function getSelectedGraphicLayer() {
  const desc = getSelectedLayerDescriptor();
  return desc.isStructural ? null : desc.layer;
}

function deleteGraphicLayerById(layerId, { askConfirm = true } = {}) {
  if (isStructuralLayerId(layerId)) return;
  const list = state.wizard.draft.graphicLayers || [];
  const target = list.find(l => l.id === layerId);
  if (!target) return;
  if (askConfirm && !confirm(`¿Deseas eliminar el elemento adicional «${target.name}» del banner?`)) return;

  state.wizard.draft.graphicLayers = list.filter(l => l.id !== layerId);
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
  const sel = list.find(l => l.id === layerId);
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
  const fromIdx = list.findIndex(l => l.id === draggedId);
  const toIdx = list.findIndex(l => l.id === targetId);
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
  const alignment = elements.stepAlignment.value || 'left';
  const specific = device === 'tablet' || device === 'mobile';
  if (isStructuralLayerId(layerId)) {
    const contentMap=ensureDraftContentLayers(), idx=STRUCTURAL_LAYER_IDS.indexOf(layerId);
    const layer=normalizeSingleStructuralLayer(layerId,contentMap[layerId],alignment,idx);
    const g=previewLayerGeometry(layerId) || resolveStructuralLayerForDevice(layer,alignment,device,idx);
    let dest=layer;
    if(specific){
      if(!layer.deviceOverrides[device].enabled) layer.deviceOverrides[device]={...layer.deviceOverrides[device],...g,enabled:true,sizeCustomized:false,alignmentCustomized:false};
      dest=layer.deviceOverrides[device];
    } else if(!layer.customized){ Object.assign(layer,g,{customized:true,sizeCustomized:false,alignmentCustomized:false}); }
    Object.assign(dest,patch);
    if(patch.widthPct!==undefined)dest.sizeCustomized=true;
    if(patch.textAlign!==undefined)dest.alignmentCustomized=true;
    if(patch.buttonGapRem!==undefined){
      contentMap.primaryButton.buttonGapRem=patch.buttonGapRem;
      if(specific)contentMap.primaryButton.deviceOverrides[device].buttonGapRem=patch.buttonGapRem;
    }
    contentMap[layerId]=normalizeSingleStructuralLayer(layerId,layer,alignment,idx);
  } else {
    const list=state.wizard.draft.graphicLayers||[],idx=list.findIndex(l=>l.id===layerId);
    if(idx===-1)return;
    const layer=normalizeGraphicLayer(list[idx],idx);
    if(specific){
      if(!layer.deviceOverrides[device].enabled)layer.deviceOverrides[device]={...layer.deviceOverrides[device],...resolveLayerForDevice(layer,device),enabled:true};
      Object.assign(layer.deviceOverrides[device],patch);
    }else Object.assign(layer,patch);
    list[idx]=normalizeGraphicLayer(layer,idx);
  }
  state.wizard.selectedLayerId=layerId;
  state.wizard.isDirty=true;
  if(committed){recordLayerHistorySnapshot();renderGraphicLayersEditor();}
  else if(fromCanvas){syncInspectorGeometry();}
  else{renderGraphicLayersEditor();}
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

  const actions = actionEditor.read();
  const configured = STRUCTURAL_LAYER_IDS.filter(id=>{
    if(id==='titleLine2')return Boolean(elements.stepTitle2.value.trim());
    if(id==='primaryButton')return Boolean(actions.buttonText && actions.buttonDestination!=='none');
    if(id==='secondaryButton')return Boolean(actions.secondaryEnabled && actions.secondaryButton?.text && actions.secondaryButton?.destination!=='none');
    return true;
  });
  const validSelection =
    configured.includes(state.wizard.selectedLayerId) ||
    layers.some(l => l.id === state.wizard.selectedLayerId);
  if (!validSelection) {
    state.wizard.selectedLayerId = layers[0]?.id || "titleLine1";
  }

  // 1. Renderizar lista de Capas Estructurales (Texto y Botones)
  if (structuralListEl) {
    structuralListEl.innerHTML = "";
    STRUCTURAL_LAYER_IDS.forEach((sId, idx) => {
      if(!configured.includes(sId))return;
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
          <button type="button" class="ve-layer-row__btn btn-row-vis" title="${sLayer.visible ? "Ocultar capa" : "Mostrar capa"}">
            ${sLayer.visible ? "👁" : "🚫"}
          </button>
          <button type="button" class="ve-layer-row__btn btn-row-reset" title="Restaurar posición original">↺</button>
        </div>
      `;

      row.addEventListener("click", (e) => {
        if (e.target.closest(".ve-layer-row__actions")) return;
        state.wizard.selectedLayerId = sId;
        selectPreviewLayer(sId);
        renderGraphicLayersEditor({skipPreviewSync:true});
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

  // 2. Renderizar lista de Elementos Gráficos Adicionales (Logos, escudos, imágenes)
  listEl.innerHTML = "";
  if (emptyNote) emptyNote.hidden = layers.length > 0;
  const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex);
  let draggedLayerId = null;

  for (const layer of sorted) {
    const isSelected = layer.id === state.wizard.selectedLayerId;
    const row = document.createElement("div");
    row.className =
      "ve-layer-row ve-layer-row--graphic" +
      (isSelected ? " is-selected" : "") +
      (!layer.visible ? " is-hidden-layer" : "");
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
        <button type="button" class="ve-layer-row__btn btn-row-vis" title="${layer.visible ? "Ocultar capa" : "Mostrar capa"}">
          ${layer.visible ? "👁" : "🚫"}
        </button>
        <button type="button" class="ve-layer-row__btn btn-row-dup" title="Duplicar capa">⧉</button>
        <button type="button" class="ve-layer-row__btn ve-layer-row__btn--danger btn-row-del" title="Eliminar capa">✕</button>
      </div>
    `;

    row.addEventListener("click", (e) => {
      if (e.target.closest(".ve-layer-row__actions")) return;
      state.wizard.selectedLayerId = layer.id;
      selectPreviewLayer(layer.id);
      renderGraphicLayersEditor({skipPreviewSync:true});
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
      listEl.querySelectorAll(".ve-layer-row").forEach(r => r.classList.remove("is-drag-target"));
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

  // 3. poblar el Panel Derecho (Inspector de Propiedades) según el tipo de capa seleccionada
  const { isStructural, layer: selected } = getSelectedLayerDescriptor();
  if (!selected) {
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

  if (isStructural) {
    const sIdx = STRUCTURAL_LAYER_IDS.indexOf(selected.id);
    const meta = STRUCTURAL_LAYER_META[selected.id] || STRUCTURAL_LAYER_META.category;
    const effective = resolveStructuralLayerForDevice(selected, alignment, editDevice, sIdx);

    if (elements.layerInspectorThumb) {
      elements.layerInspectorThumb.hidden = true;
      elements.layerInspectorThumb.removeAttribute("src");
    }
    if (elements.layerInspectorKind) {
      elements.layerInspectorKind.textContent =
        meta.kind === "button" ? "Capa estructural · Botón" : "Capa estructural · Texto";
    }
    elements.layerCtrlName.value = meta.name;
    elements.layerCtrlName.readOnly = true;

    elements.layerCtrlWidth.min = "3";
    elements.layerCtrlWidth.max = "98";
    if (elements.lblLayerWidthTitle) {
      elements.lblLayerWidthTitle.textContent =
        meta.kind === "button" ? "Ancho relativo del botón" : "Ancho relativo del bloque";
    }

    elements.layerCtrlX.value = effective.x;
    elements.lblLayerX.textContent = `${effective.x}%`;
    elements.layerCtrlY.value = effective.y;
    elements.lblLayerY.textContent = `${effective.y}%`;
    elements.layerCtrlWidth.value = effective.widthPct;
    elements.lblLayerWidth.textContent = `${effective.widthPct}%`;
    elements.layerCtrlOpacity.value = selected.opacity ?? 100;
    elements.lblLayerOpacity.textContent = `${selected.opacity ?? 100}%`;

    if (elements.fieldLayerTextAlign) {
      elements.fieldLayerTextAlign.hidden = false;
      if (elements.lblLayerAlignTitle) {
        elements.lblLayerAlignTitle.textContent =
          meta.kind === "button" ? "Alineación del botón" : "Alineación del texto";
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
    const effective = resolveLayerForDevice(selected, editDevice);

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

    elements.layerCtrlX.value = effective.x;
    elements.lblLayerX.textContent = `${effective.x}%`;
    elements.layerCtrlY.value = effective.y;
    elements.lblLayerY.textContent = `${effective.y}%`;
    elements.layerCtrlWidth.value = effective.widthPct;
    elements.lblLayerWidth.textContent = `${effective.widthPct}%`;
    elements.layerCtrlOpacity.value = selected.opacity;
    elements.lblLayerOpacity.textContent = `${selected.opacity}%`;

    if (elements.fieldLayerTextAlign) elements.fieldLayerTextAlign.hidden = true;
    if (elements.fieldLayerBtnGap) elements.fieldLayerBtnGap.hidden = true;
    if (elements.btnLayerDuplicate) elements.btnLayerDuplicate.hidden = false;
    if (elements.btnLayerDelete) elements.btnLayerDelete.hidden = false;
  }

  if (elements.btnLayerToggleVis) {
    elements.btnLayerToggleVis.textContent = selected.visible ? "Ocultar" : "Mostrar";
  }

  if (warningEl && state.wizard.currentStep !== 5) warningEl.hidden = true;
  if (state.wizard.currentStep === 5) sceneStudio?.refresh();

  if (!skipPreviewSync && (state.wizard.currentStep === 5 || state.wizard.currentStep === 6)) {
    updateWizardPreview();
  } else if (state.wizard.currentStep === 5) { syncInspectorGeometry(); }
}

function setupGraphicLayersControls() {
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const stored = await storeGraphicElementFile(file);
      if (!stored) return;
      await loadMedia();
      const resolvedItem = state.mediaList.find(m => m.id === stored.id) || repo.resolveBannerMedia(stored, stored);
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

  // Barra superior del Editor Visual: Deshacer / Rehacer
  const performUndo = () => {
    const snap = layerHistory.undo();
    if (!snap) return;
    state.wizard.draft.graphicLayers = snap.graphicLayers || snap;
    if (snap.contentLayers) {
      state.wizard.draft.contentLayers = snap.contentLayers;
    }
    if (snap.scene) Object.assign(state.wizard.draft, snap.scene);
    if (
      snap.selectedLayerId &&
      (isStructuralLayerId(snap.selectedLayerId) ||
        state.wizard.draft.graphicLayers.some(l => l.id === snap.selectedLayerId))
    ) {
      state.wizard.selectedLayerId = snap.selectedLayerId;
    }
    state.wizard.isDirty = true;
    renderGraphicLayersEditor();
  };

  const performRedo = () => {
    const snap = layerHistory.redo();
    if (!snap) return;
    state.wizard.draft.graphicLayers = snap.graphicLayers || snap;
    if (snap.contentLayers) {
      state.wizard.draft.contentLayers = snap.contentLayers;
    }
    if (snap.scene) Object.assign(state.wizard.draft, snap.scene);
    if (
      snap.selectedLayerId &&
      (isStructuralLayerId(snap.selectedLayerId) ||
        state.wizard.draft.graphicLayers.some(l => l.id === snap.selectedLayerId))
    ) {
      state.wizard.selectedLayerId = snap.selectedLayerId;
    }
    state.wizard.isDirty = true;
    renderGraphicLayersEditor();
  };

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

  // Interruptores de herramientas del Editor Visual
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
    if (!confirm("¿Deseas restablecer la posición, tamaño y opacidad de todas las capas (textos, botones y elementos adicionales) a sus valores iniciales?")) {
      return;
    }
    const alignment = elements.stepAlignment.value || "left";
    state.wizard.draft.contentLayers = normalizeContentLayers(null, alignment);
    const layers = state.wizard.draft.graphicLayers || [];
    state.wizard.draft.graphicLayers = layers.map((layer, idx) => {
      const fresh = createGraphicLayer({
        ...layer,
        alignment,
        existingCount: idx,
      });
      return normalizeGraphicLayer({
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
      }, idx);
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
    elements.veDeviceDesktop?.classList.toggle("is-selected", mode === "desktop");
    elements.veDeviceTablet?.classList.toggle("is-selected", mode === "tablet");
    elements.veDeviceMobile?.classList.toggle("is-selected", mode === "mobile");
    elements.btnDeviceDesktop?.classList.toggle("is-selected", mode === "desktop");
    elements.btnDeviceTablet?.classList.toggle("is-selected", mode === "tablet");
    elements.btnDeviceMobile?.classList.toggle("is-selected", mode === "mobile");
    elements.wizardPreviewStage.dataset.mode = mode;
    resizeWizardPreviewStage();
    renderGraphicLayersEditor();
  });

  elements.layerCtrlDeviceOverride?.addEventListener("change", (e) => {
    const { isStructural, layer: sel } = getSelectedLayerDescriptor();
    const dev = elements.layerCtrlDevice?.value;
    if (!sel || (dev !== "tablet" && dev !== "mobile")) return;
    if (e.target.checked && isStructural) {
      const current=previewLayerGeometry(sel.id);
      if(current) Object.assign(sel.deviceOverrides[dev],current,{sizeCustomized:false,alignmentCustomized:false});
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
      if(!sel.customized){
        contentMap[sel.id].deviceOverrides[targetDevice].enabled=false;
      }else{
        contentMap[sel.id] = copyStructuralDesktopToDevice(sel, alignment, targetDevice);
      }

    } else {
      const idx = state.wizard.draft.graphicLayers.findIndex(l => l.id === sel.id);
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
    const {layer:sel}=getSelectedLayerDescriptor(); if(!sel)return;
    const dev=elements.layerCtrlDevice?.value||'desktop', input=event.target;
    if(input===elements.layerCtrlOpacity){
      sel.opacity=input.valueAsNumber;state.wizard.isDirty=true;
      if(commitHistory)recordLayerHistorySnapshot();renderGraphicLayersEditor();return;
    }
    const fields=new Map([[elements.layerCtrlX,'x'],[elements.layerCtrlY,'y'],[elements.layerCtrlWidth,'widthPct'],[elements.layerCtrlBtnGap,'buttonGapRem'],[elements.layerCtrlTextAlign,'textAlign']]);
    const field=fields.get(input); if(!field)return;
    applyInteractiveLayerPatch(sel.id,{[field]:field==='textAlign'?input.value:input.valueAsNumber},dev,commitHistory,false);
  };
  [elements.layerCtrlX,elements.layerCtrlY,elements.layerCtrlWidth,elements.layerCtrlOpacity,elements.layerCtrlBtnGap].forEach(inp=>{
    inp?.addEventListener('input',e=>onGeomInput(e,false));
    inp?.addEventListener('change',e=>onGeomInput(e,true));
  });
  elements.layerCtrlTextAlign?.addEventListener('change',e=>onGeomInput(e,true));

  elements.btnLayerCenterH?.addEventListener("click", () => {
    const { layer: sel } = getSelectedLayerDescriptor();
    if (!sel) return;
    const dev = elements.layerCtrlDevice?.value || "desktop";
    applyInteractiveLayerPatch(sel.id, { x: 50 }, dev, true);
  });

  elements.btnLayerCenterV?.addEventListener("click", () => {
    const { layer: sel } = getSelectedLayerDescriptor();
    if (!sel) return;
    const dev = elements.layerCtrlDevice?.value || "desktop";
    applyInteractiveLayerPatch(sel.id, { y: 50 }, dev, true);
  });

  elements.btnLayerCenter?.addEventListener("click", () => {
    const { layer: sel } = getSelectedLayerDescriptor();
    if (!sel) return;
    const dev = elements.layerCtrlDevice?.value || "desktop";
    applyInteractiveLayerPatch(sel.id, { x: 50, y: 50 }, dev, true);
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
    const idx = list.findIndex(l => l.id === sel.id);
    if (idx === -1) return;
    const fresh = createGraphicLayer({
      ...sel,
      alignment,
      existingCount: idx,
    });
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
    const { isStructural, layer: sel } = getSelectedLayerDescriptor();
    if (!sel) return;
    sel.zIndex = Math.min(50, (sel.zIndex || 1) + 1);
    state.wizard.isDirty = true;
    recordLayerHistorySnapshot();
    renderGraphicLayersEditor();
  });

  elements.btnLayerDown?.addEventListener("click", () => {
    const { isStructural, layer: sel } = getSelectedLayerDescriptor();
    if (!sel) return;
    sel.zIndex = Math.max(1, (sel.zIndex || 1) - 1);
    state.wizard.isDirty = true;
    recordLayerHistorySnapshot();
    renderGraphicLayersEditor();
  });

  elements.btnLayerToggleVis?.addEventListener("click", () => {
    const { isStructural, layer: sel } = getSelectedLayerDescriptor();
    if (!sel) return;
    sel.visible = !sel.visible;
    state.wizard.isDirty = true;
    recordLayerHistorySnapshot();
    renderGraphicLayersEditor();
  });

  elements.btnLayerDuplicate?.addEventListener("click", () => {
    const sel = getSelectedGraphicLayer();
    if (!sel) return;
    duplicateGraphicLayerById(sel.id);
  });

  elements.btnLayerDelete?.addEventListener("click", () => {
    const sel = getSelectedGraphicLayer();
    if (!sel) return;
    deleteGraphicLayerById(sel.id, { askConfirm: true });
  });
}

// ===========================================================================
// 7. CONFIGURACIÓN GENERAL
// ===========================================================================
async function loadSettings() {
  state.settings = await repo.getSettings();
  elements.cfgAutoplay.checked = Boolean(state.settings.autoplay);

  const intSec = Math.round((state.settings.intervalMs || 10000) / 1000);
  elements.cfgInterval.value = intSec;
  elements.lblCfgInterval.textContent = intSec + " s";

  elements.cfgFadeDuration.value = state.settings.fadeDurationMs || 1080;
  elements.lblCfgFade.textContent = (state.settings.fadeDurationMs || 1080) + " ms";

  elements.cfgDefaultAnim.value = state.settings.defaultAnimation || "rise";

  const op = Math.round((state.settings.defaultOverlayOpacity || 0.7) * 100);
  elements.cfgDefaultOverlay.value = op;
  elements.lblCfgOverlay.textContent = op + "%";
}

function setupSettings() {
  elements.cfgInterval.addEventListener("input", (e) => {
    elements.lblCfgInterval.textContent = e.target.value + " s";
  });
  elements.cfgFadeDuration.addEventListener("input", (e) => {
    elements.lblCfgFade.textContent = e.target.value + " ms";
  });
  elements.cfgDefaultOverlay.addEventListener("input", (e) => {
    elements.lblCfgOverlay.textContent = e.target.value + "%";
  });

  elements.globalSettingsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const newSettings = {
      autoplay: elements.cfgAutoplay.checked,
      intervalMs: parseInt(elements.cfgInterval.value, 10) * 1000,
      fadeDurationMs: parseInt(elements.cfgFadeDuration.value, 10),
      defaultAnimation: elements.cfgDefaultAnim.value,
      defaultOverlayOpacity: parseInt(elements.cfgDefaultOverlay.value, 10) / 100,
    };

    try {
      await repo.saveSettings(newSettings);
      state.settings = newSettings;
      showToast("Configuración global guardada correctamente", "success");
    } catch (err) {
      showToast("Error al guardar configuración: " + err.message, "error");
    }
  });
}

// ===========================================================================
// 8. MODALES ACCESIBLES
// ===========================================================================
function setupModals() {
  elements.btnCloseMediaModal.addEventListener("click", () => elements.modalMediaPicker.close());
  elements.modalMediaPicker.addEventListener("close", () => {
    if (elements.modalMediaPicker.open) return;
    pickerMedia = [];
    elements.modalMediaGrid.replaceChildren();
    scheduleMediaUrlCleanup();
  });
  elements.btnCancelDelBanner.addEventListener("click", () => elements.modalDeleteBanner.close());
  elements.btnCloseDelModal.addEventListener("click", () => elements.modalDeleteBanner.close());
  elements.modalDeleteBanner.addEventListener("close", () => {
    if (elements.modalDeleteBanner.open) return;
    const id = state.pendingDeleteBannerId;
    state.pendingDeleteBannerId = null;
    if (id && document.activeElement === document.body) focusDeleteAction(id);
  });
  elements.btnAckInuse.addEventListener("click", () => elements.modalMediaInUse.close());
  elements.btnCloseInuseModal.addEventListener("click", () => elements.modalMediaInUse.close());
  elements.btnConfirmDelBanner.addEventListener("click", async () => {
    if (!state.pendingDeleteBannerId) return;
    const id = state.pendingDeleteBannerId;
    state.pendingDeleteBannerId = null;
    elements.modalDeleteBanner.close();

    try {
      await repo.deleteBanner(id);
      await loadBanners();
      if (document.activeElement === document.body) elements.btnQuickCreate.focus();
      showToast("Banner eliminado permanentemente.", "success");
    } catch (err) {
      showToast("Error al eliminar: " + err.message, "error");
    }
  });

}

// ===========================================================================
// UTILIDADES AUXILIARES
// ===========================================================================
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type === "success" ? "toast--success" : type === "error" ? "toast--error" : ""}`;

  const icon = type === "success" ? ICONS.check : type === "error" ? ICONS.trash : ICONS.eye;
  toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;

  elements.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Inicializar cuando el DOM esté listo
document.addEventListener("DOMContentLoaded", init);
