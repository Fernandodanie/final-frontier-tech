import { getActiveBanners } from "./repositories/banners-store.js";
import { getSettings } from "./repositories/settings-store.js";
import { Carousel } from "./carousel.js";
import { banners as commercialBanners, demonstrationBanners } from "./banners.data.js";
import { landingMotionQuality } from "./motion-quality.js";

async function init() {
  const mode = new URLSearchParams(location.search).get("cinematic");
  const preset = mode === "demo" ? demonstrationBanners : mode === "comercial" ? commercialBanners : null;
  const [activeBanners, settings] = preset ? [preset, {}] : await Promise.all([
    getActiveBanners(),
    getSettings(),
  ]);
  const root = document.querySelector("#portada");
  const backdrops = document.querySelector("#portada-fondos");

  if (root && backdrops) {
    new Carousel(root, activeBanners, {
      autoplay: settings.autoplay ?? true,
      intervalMs: settings.intervalMs ?? 10000,
      fadeDurationMs: settings.fadeDurationMs ?? 1080,
      backdrops,
      motionQuality: landingMotionQuality(),
    });
  }
}

init().catch(error => {
  console.error("No se pudo recuperar el carrusel:", error);
  const status = document.querySelector("[data-media-status]");
  if (!status) return;
  status.textContent = "No se pudo abrir el almacenamiento local del carrusel.";
  status.hidden = false;
});
