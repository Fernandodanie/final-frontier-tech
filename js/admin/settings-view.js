/**
 * Controlador de la pestaña de Configuración Global del carrusel.
 */
export function createSettingsView({ state, elements, settingsStore, showToast }) {
  async function loadSettings() {
    state.settings = await settingsStore.getSettings();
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
        await settingsStore.saveSettings(newSettings);
        state.settings = newSettings;
        showToast("Configuración global guardada correctamente", "success");
      } catch (err) {
        showToast("Error al guardar configuración: " + err.message, "error");
      }
    });
  }

  return { loadSettings, setupSettings };
}
