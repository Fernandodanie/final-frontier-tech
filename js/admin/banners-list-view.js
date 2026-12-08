import { bannerAction } from "../banner-actions.js";
import { ICONS, escapeHtml } from "./ui-feedback.js";

/**
 * Controlador de la grilla de "Mis Banners" (lectura, estadísticas, reordenamiento y acciones CRUD).
 */
export function createBannersListView({
  state,
  elements,
  bannersStore,
  showToast,
  scheduleMediaUrlCleanup,
  onCreateNew,
  onEditBanner,
  onPreviewBanner,
}) {
  function focusDeleteAction(id) {
    const card = [...elements.bannersGrid.querySelectorAll(".banner-card")].find((item) => item.dataset.id === id);
    (card?.querySelector(".btn-delete-action") ?? elements.btnQuickCreate).focus({ preventScroll: true });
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

  async function reorderItem(currentIndex, delta) {
    const targetIndex = currentIndex + delta;
    if (targetIndex < 0 || targetIndex >= state.banners.length) return;

    const ids = state.banners.map((b) => b.id);
    const [movedId] = ids.splice(currentIndex, 1);
    ids.splice(targetIndex, 0, movedId);

    await bannersStore.reorderBanners(ids);
    await loadBanners();
    showToast("Orden de banners actualizado");
  }

  async function toggleActive(bannerId, newStatus) {
    await bannersStore.toggleBannerActive(bannerId, newStatus);
    await loadBanners();
    showToast(newStatus ? "Banner activado en la portada" : "Banner desactivado");
  }

  async function duplicateItem(bannerId) {
    try {
      const copy = await bannersStore.duplicateBanner(bannerId);
      await loadBanners();
      showToast(`Banner duplicado como «${copy.id}» (Inactivo)`, "success");
    } catch (err) {
      showToast("Error al duplicar: " + err.message, "error");
    }
  }

  function promptDeleteBanner(banner) {
    state.pendingDeleteBannerId = banner.id;
    const name = Array.isArray(banner.title) ? banner.title.join(" ") : banner.title || banner.id;
    elements.deleteBannerNameLabel.textContent = `«${name}»`;
    elements.modalDeleteBanner.showModal();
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
      document.getElementById("btn-empty-create")?.addEventListener("click", () => onCreateNew());
      return;
    }

    state.banners.forEach((banner, index) => {
      const card = document.createElement("article");
      card.className = `banner-card ${banner.active ? "" : "is-inactive"}`;
      card.dataset.id = banner.id;

      const titleText = Array.isArray(banner.title) ? banner.title[0] : banner.title || "Sin título";
      const titleAccent = Array.isArray(banner.title) ? banner.title[1] : banner.titleAccent || "";
      const thumbUrl = banner.desktopImage || banner.mobileImage || "";
      const durationSec = banner.durationMs ? Math.round(banner.durationMs / 1000) : 10;
      const primary = bannerAction(banner);
      const secondary = bannerAction(banner, true);

      card.innerHTML = `
      <div class="banner-card__media">
        ${
          thumbUrl
            ? `<img src="${escapeHtml(thumbUrl)}" alt="" class="banner-card__img" loading="lazy">`
            : `<div style="width:100%;height:100%;background:linear-gradient(135deg,var(--navy),var(--burgundy));display:flex;align-items:center;justify-content:center;color:var(--warm);font-weight:700;">STUDIO</div>`
        }
        <div class="banner-card__media-overlay"></div>
        <span class="banner-card__order-badge">#${banner.order || index + 1}</span>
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
          ${
            banner.secondaryEnabled !== false && secondary.text && secondary.destination !== "none"
              ? `<span class="action-tag">${escapeHtml(secondary.text)}</span>`
              : ""
          }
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

        <label class="switch-control" title="${banner.active ? "Desactivar banner" : "Activar banner"}">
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

      card.querySelector(".btn-order-up").addEventListener("click", () => reorderItem(index, -1));
      card.querySelector(".btn-order-down").addEventListener("click", () => reorderItem(index, 1));
      card.querySelector(".toggle-active-input").addEventListener("change", (e) => toggleActive(banner.id, e.target.checked));
      card.querySelector(".btn-preview-action").addEventListener("click", () => onPreviewBanner(banner));
      card.querySelector(".btn-edit-action").addEventListener("click", () => onEditBanner(banner));
      card.querySelector(".btn-duplicate-action").addEventListener("click", () => duplicateItem(banner.id));
      card.querySelector(".btn-delete-action").addEventListener("click", () => promptDeleteBanner(banner));

      elements.bannersGrid.appendChild(card);
    });
  }

  async function loadBanners() {
    state.banners = await bannersStore.getAllBanners({ resolveMedia: true });
    scheduleMediaUrlCleanup();
    updateBannersStats();
    const focusedBanner = document.activeElement?.closest(".btn-delete-action")?.closest(".banner-card")?.dataset.id;
    renderBannersGrid();
    if (focusedBanner) focusDeleteAction(focusedBanner);
  }

  return { loadBanners, focusDeleteAction };
}
