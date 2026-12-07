import { ACTION_DESTINATIONS } from "./banners.data.js";

const recognized = Object.keys(ACTION_DESTINATIONS).filter(key => key !== "none");
const aliases = {"#contacto":"contacto", "#soluciones":"soluciones", "#infraestructura":"infraestructura", "#proceso":"proceso"};

export function validateActionUrl(input, base = document.baseURI) {
  if (typeof input !== "string" || /[\u0000-\u001f\u007f-\u009f]/u.test(input)) return null;
  const value = input.trim();
  if (!value || /[\s\\<>"`]/u.test(value) || value.startsWith("//") ||
      /%(?![\da-f]{2})|%(?:0[\da-f]|1[\da-f]|7f|5c)/i.test(value)) return null;
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(value);
  if (hasScheme && !/^https?:\/\/[^/]/i.test(value)) return null;
  try {
    const url = new URL(value, base);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        (!hasScheme && url.origin !== new URL(base).origin)) return null;
    return { value, href: url.href };
  } catch {
    return null;
  }
}

export function bannerAction(banner, secondary = false) {
  const stored = secondary ? {
    ...banner.secondaryButton,
    destination: banner.secondaryButton?.destination ?? banner.secondaryButton?.buttonDestination,
  } : {
    destination: banner.buttonDestination,
    text: banner.buttonText,
    url: banner.buttonUrl,
    style: banner.buttonStyle,
    upcoming: banner.buttonUpcoming,
    locked: banner.buttonLocked,
    target: banner.buttonTarget,
    message: banner.buttonMessage,
  };
  const text = typeof stored.text === "string" ? stored.text : "";
  const destination = recognized.includes(stored.destination) || ["none", "custom"].includes(stored.destination)
    ? stored.destination : (text ? (Object.hasOwn(aliases, stored.url) ? aliases[stored.url] : "legacy") : "none");
  const institution = Object.hasOwn(ACTION_DESTINATIONS, destination) ? ACTION_DESTINATIONS[destination] : null;
  const custom = destination === "custom" ? validateActionUrl(stored.url) : null;
  const upcoming = institution ? institution.upcoming : Boolean(stored.upcoming || stored.locked);
  return {
    destination, text,
    url: institution?.url ?? (custom?.value ?? (stored.url || "")),
    href: custom?.href ?? (institution?.url ? validateActionUrl(institution.url)?.href : undefined),
    upcoming, locked: institution ? institution.locked : upcoming,
    target: stored.target === "_blank" ? "_blank" : "_self",
    message: stored.message,
    style: stored.style ?? (secondary ? "outline" : "solid"),
    primary: !secondary,
  };
}

export function validateCustomActions(banner) {
  for (const secondary of [false, true]) {
    const action = bannerAction(banner, secondary);
    if (action.destination !== "custom") continue;
    if (!action.url && secondary && banner.secondaryEnabled === false) continue;
    if (!action.href) throw new Error("Ingresa una ruta interna válida o un enlace HTTP o HTTPS.");
  }
}
