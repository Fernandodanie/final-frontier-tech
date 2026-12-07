import { paintPhotoFrame, readPhotoFraming } from "./photo-framing.js";

export function setupFramingEditor(getAlignment, onChange, onAspectChange) {
  const template = document.querySelector("#photo-framing-template");
  let tabletTouched = false;
  let syncingTabletFromDesktop = false;

  const devices = Object.fromEntries(
    ["desktop", "tablet", "mobile"].map(device => {
      const frame = document.querySelector('.image-edit-frame[data-device="' + device + '"]');
      const image = frame.querySelector("img");
      const controls = template.content.firstElementChild.cloneNode(true);
      const field = key => controls.querySelector('[data-framing="' + key + '"]');
      const fit = field("fit");
      const x = field("x");
      const y = field("y");
      const zoom = field("zoom");
      const layout = field("layout");
      const margin = field("margin");
      const ambient = field("ambient");
      fit.id = "step-fit-" + device;
      let initial;
      let drag;
      document.querySelector('[data-framing-controls="' + device + '"]').append(controls);

      const state = () => ({
        fit: fit.value,
        x: x.valueAsNumber,
        y: y.valueAsNumber,
        zoom: zoom.valueAsNumber / 100,
        auto: { layout: layout.value, margin: margin.valueAsNumber, ambient: ambient.valueAsNumber },
      });

      const applyState = crop => {
        fit.value = crop.fit;
        writePosition(crop);
        zoom.value = Math.round(crop.zoom * 100);
        layout.value = crop.auto.layout;
        margin.value = crop.auto.margin;
        ambient.value = crop.auto.ambient;
        draw();
      };

      const isCoverLike = () =>
        fit.value === "cover" || (fit.value === "auto" && frame.hasAttribute("data-auto-cover"));
      const pan = () => fit.value === "custom" || isCoverLike();

      const draw = () => {
        const crop = state();
        if (device === "mobile" && crop.fit === "auto" && frame.hasAttribute("data-separated")) {
          const aspect = image.naturalWidth ? image.naturalWidth / image.naturalHeight : 16 / 9;
          frame.style.aspectRatio = String(390 / Math.min(489.52, Math.max(202.56, 390 / aspect)));
        } else {
          frame.style.removeProperty("aspect-ratio");
        }
        paintPhotoFrame(frame, image, crop, device, getAlignment());
        image.style.objectPosition = isCoverLike() ? crop.x + "% " + crop.y + "%" : "";
        field("auto-panel").hidden = crop.fit !== "auto";
        field("separate-options").hidden = !frame.hasAttribute("data-separated");
        frame.toggleAttribute("data-pan", pan());
        field("pan").hidden = !pan();
        field("zoom-field").hidden = fit.value !== "custom";
        for (const [key, value] of [
          ["x", crop.x],
          ["y", crop.y],
          ["zoom", zoom.value],
          ["margin", margin.value],
          ["ambient", ambient.value],
        ]) {
          controls.querySelector('[data-framing-output="' + key + '"]').value = value + "%";
        }
      };

      const writePosition = crop => {
        x.value = crop.x;
        y.value = crop.y;
      };
      const reset = banner => {
        if (device === "tablet") {
          tabletTouched = Boolean(banner?.tabletCrop || banner?.tabletFit || banner?.tabletFocalPosition);
        }
        initial = readPhotoFraming(banner, device);
        applyState(initial);
      };
      const setAutoLayout = newLayout => {
        fit.value = "auto";
        layout.value = newLayout;
        draw();
      };
      const change = () => {
        if (device === "tablet" && !syncingTabletFromDesktop) {
          tabletTouched = true;
        }
        draw();
        if (device === "desktop" && !tabletTouched && devices?.tablet) {
          syncingTabletFromDesktop = true;
          devices.tablet.applyState(state());
          syncingTabletFromDesktop = false;
        }
        onChange();
      };
      for (const input of [x, y, zoom, margin, ambient]) input.addEventListener("input", change);
      for (const select of [fit, layout]) select.addEventListener("change", change);
      field("center").addEventListener("click", () => {
        writePosition({ x: 50, y: 45 });
        change();
      });
      field("reset").addEventListener("click", () => {
        if (device === "tablet") {
          tabletTouched = false;
          if (devices?.desktop) {
            syncingTabletFromDesktop = true;
            applyState(devices.desktop.state());
            syncingTabletFromDesktop = false;
            onChange();
            return;
          }
        }
        writePosition(initial);
        zoom.value = initial.zoom * 100;
        change();
      });

      frame.addEventListener("pointerdown", event => {
        if (!pan() || !event.isPrimary || event.button !== 0 || !image.naturalWidth) return;
        const bounds = frame.getBoundingClientRect();
        const crop = state();
        const scale =
          Math.max(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight) *
          (crop.fit === "custom" ? crop.zoom : 1);
        drag = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          crop,
          overflowX: image.naturalWidth * scale - bounds.width,
          overflowY: image.naturalHeight * scale - bounds.height,
        };
        frame.setPointerCapture(event.pointerId);
      });
      frame.addEventListener("pointermove", event => {
        if (drag?.id !== event.pointerId) return;
        if (drag.overflowX > 0.5)
          x.value = Math.round(drag.crop.x - ((event.clientX - drag.x) * 100) / drag.overflowX);
        if (drag.overflowY > 0.5)
          y.value = Math.round(drag.crop.y - ((event.clientY - drag.y) * 100) / drag.overflowY);
        change();
      });
      frame.addEventListener("lostpointercapture", () => {
        drag = null;
      });
      image.addEventListener("load", () => {
        draw();
        if (device === "desktop" && image.naturalWidth && image.naturalHeight && typeof onAspectChange === "function") {
          onAspectChange(image.naturalWidth / image.naturalHeight, image.naturalWidth, image.naturalHeight);
        }
      });
      const resize = new ResizeObserver(draw);
      resize.observe(frame);
      reset();
      return [device, { state, applyState, reset, draw, setAutoLayout }];
    })
  );

  return {
    read: () => ({
      desktop: devices.desktop.state(),
      tablet: devices.tablet.state(),
      mobile: devices.mobile.state(),
    }),
    reset: banner => Object.values(devices).forEach(device => device.reset(banner)),
    refresh: () => Object.values(devices).forEach(device => device.draw()),
    setAutoLayout: layout => Object.values(devices).forEach(device => device.setAutoLayout(layout)),
  };
}
