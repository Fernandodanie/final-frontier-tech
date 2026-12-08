/**
 * Fachada de compatibilidad para el repositorio de Banners, Medios, Equipo y Optimización.
 * Delega cada responsabilidad en su módulo dedicado bajo `storage/`, `repositories/` y `media/`.
 */

export {
  ACTION_DESTINATIONS,
  addCommercialBanners,
  deleteBanner,
  duplicateBanner,
  getActiveBanners,
  getAllBanners,
  getBannerById,
  reorderBanners,
  resetToDefaultBanners,
  resolveBannerMedia,
  saveBanner,
  toggleBannerActive,
} from "./repositories/banners-store.js";

export {
  defaultSettings,
  getSettings,
  getTeam,
  getTeamPresentation,
  saveSettings,
  saveTeamMember,
  saveTeamPhoto,
} from "./repositories/settings-store.js";

export {
  builtinMediaList,
  checkMediaUsage,
  deleteMediaItem,
  getMediaList,
  saveMediaItem,
} from "./repositories/media-store.js";

export {
  optimizeImageInBrowser,
  prepareLibraryImage,
} from "./media/image-optimizer.js";

export {
  revokeAllMediaUrls,
  revokeUnusedMediaUrls,
} from "./storage/object-url-registry.js";
