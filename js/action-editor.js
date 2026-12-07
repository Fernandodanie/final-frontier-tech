import { ACTION_DESTINATIONS } from "./banners.data.js";
import { bannerAction, validateActionUrl } from "./banner-actions.js";

export function setupActionEditor(onChange) {
  const template = document.querySelector("#banner-action-template");
  const enable = document.querySelector("#step-enable-secondary");
  const warning = document.querySelector("#action-duplicate-warning");
  const secondarySlot = document.querySelector('[data-action-slot="secondary"]');
  const choices = { ...ACTION_DESTINATIONS, custom: { label: "Destino personalizado", defaultText: "",
    description: "Admite rutas internas y enlaces HTTP o HTTPS." } };
  const editors = {};

  function refresh() {
    secondarySlot.hidden = !enable.checked;
    const primary = editors.primary.read();
    const secondary = editors.secondary.read();
    const first = primary.url && validateActionUrl(primary.url);
    const second = secondary.url && validateActionUrl(secondary.url);
    warning.hidden = !(enable.checked && first && second && first.href === second.href);
  }

  for (const name of ["primary", "secondary"]) {
    const controls = template.content.firstElementChild.cloneNode(true);
    const field = key => controls.querySelector('[data-action="' + key + '"]');
    const destination = field("destination");
    const text = field("text");
    const url = field("url");
    const availability = field("availability");
    const target = field("target");
    const custom = field("custom");
    const details = field("details");
    const status = field("status");
    const hint = field("hint");
    let previous;
    for (const [key, option] of Object.entries(choices)) destination.add(new Option(option.label, key));
    destination.id = name === "primary" ? "step-btn-destination" : "step-secondary-destination";
    text.id = name === "primary" ? "step-btn-text" : "step-secondary-text";
    url.id = name === "primary" ? "step-btn-url" : "step-secondary-url";
    document.querySelector('[data-action-slot="' + name + '"]').append(controls);

    function read() {
      const value = destination.value;
      if (value === "legacy") return { ...previous, text: text.value.trim() };
      const option = choices[value];
      const upcoming = value === "custom" ? availability.value === "upcoming" : Boolean(option.upcoming);
      return {
        destination: value, text: value === "none" ? "" : text.value.trim(),
        url: value === "custom" ? url.value : (option.url || ""), upcoming,
        locked: upcoming, target: value === "custom" ? target.value : "_self",
        message: previous?.destination === value ? previous.message : undefined,
        style: previous?.style ?? (name === "primary" ? "solid" : "outline"),
      };
    }

    function draw() {
      const action = read();
      details.hidden = action.destination === "none";
      custom.hidden = action.destination !== "custom";
      hint.textContent = choices[action.destination]?.description ?? "Acción existente que conserva su comportamiento simulado.";
      status.className = "action-pill-status action-pill-status--" + (action.locked ? "locked" : "available");
      status.textContent = action.locked ? "Próximamente · Bloqueado" : "Disponible";
      url.removeAttribute("aria-invalid");
    }

    function reset(banner) {
      previous = bannerAction(banner ?? {}, name === "secondary");
      destination.querySelector('option[value="legacy"]')?.remove();
      if (previous.destination === "legacy") destination.add(new Option("Acción existente (simulada)", "legacy"));
      destination.value = previous.destination;
      text.value = previous.text;
      url.value = previous.destination === "custom" ? previous.url : "";
      availability.value = previous.upcoming ? "upcoming" : "available";
      target.value = previous.target;
      draw();
    }

    destination.addEventListener("change", () => {
      text.value = destination.value === previous?.destination ? previous.text : choices[destination.value].defaultText;
    });
    controls.addEventListener("input", () => { draw(); refresh(); onChange(); });
    controls.addEventListener("change", () => { draw(); refresh(); onChange(); });
    editors[name] = {
      reset,
      read,
      validate() {
        const action = read();
        if (action.destination === "none") return;
        if (!action.text) {
          text.focus();
          return "Ingresa el texto visible del botón.";
        }
        if (action.destination === "custom" && !validateActionUrl(action.url)) {
          url.setAttribute("aria-invalid", "true");
          url.focus();
          return "Ingresa una ruta interna válida o un enlace HTTP o HTTPS.";
        }
      },
    };
  }
  enable.addEventListener("change", () => { refresh(); onChange(); });

  function reset(banner) {
    editors.primary.reset(banner);
    editors.secondary.reset(banner);
    enable.checked = banner?.secondaryEnabled ?? Boolean(banner?.secondaryButton?.text);
    refresh();
  }
  reset();

  return {
    reset,
    validate: () => editors.primary.validate() || (enable.checked && editors.secondary.validate()),
    read() {
      const primary = editors.primary.read();
      const secondary = editors.secondary.read();
      for (const action of [primary, secondary]) {
        if (action.destination === "custom") action.url = validateActionUrl(action.url)?.value ?? "";
        if (action.destination === "legacy") {
          delete action.destination;
          delete action.href;
        }
      }
      return {
        buttonDestination: primary.destination,
        buttonText: primary.text,
        buttonUrl: primary.url,
        buttonStyle: primary.style,
        buttonUpcoming: primary.upcoming,
        buttonLocked: primary.locked,
        buttonTarget: primary.target,
        buttonMessage: primary.message,
        secondaryEnabled: enable.checked,
        secondaryButton: secondary.destination === "none" ? null : secondary,
      };
    },
  };
}
