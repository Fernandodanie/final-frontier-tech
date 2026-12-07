export function setupImageComparison(zoom, views, images) {
  const compare = views[0].closest(".image-converter__compare");
  const expected = new WeakMap();
  let image;
  let drag;
  let drawFrame;

  function place(view, x, y) {
    view.scrollLeft = x;
    view.scrollTop = y;
    expected.set(view, [view.scrollLeft, view.scrollTop]);
  }

  const position = (offset, visible, size) => size > visible ? (offset + visible / 2) / size : .5;

  function draw() {
    if (!image || !views[0].clientWidth) return;
    const [original, result] = views;
    const previous = images[0];
    const x = position(original.scrollLeft, original.clientWidth, previous.offsetWidth);
    const y = position(original.scrollTop, original.clientHeight, previous.offsetHeight);
    const fit = zoom.value === "fit";
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = fit ? Math.min(1, original.clientWidth / width, result.clientWidth / width,
      original.clientHeight / height, result.clientHeight / height) : Number(zoom.value);
    compare.toggleAttribute("data-zoomed", !fit);
    for (const item of images) {
      item.style.width = Math.floor(width * scale) + "px";
      item.style.height = Math.floor(height * scale) + "px";
    }
    for (const view of views) place(view, width * scale * x - view.clientWidth / 2, height * scale * y - view.clientHeight / 2);
  }

  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(drawFrame);
    drawFrame = requestAnimationFrame(draw);
  });
  const scrollRatio = (offset, space) => space ? offset / space : 0;
  for (const [index, view] of views.entries()) {
    const other = views[1 - index];
    resize.observe(view, { box: "border-box" });
    view.addEventListener("scroll", () => {
      const { scrollLeft, scrollTop } = view;
      const last = expected.get(view);
      if (last && last[0] === scrollLeft && last[1] === scrollTop) return;
      const x = scrollRatio(scrollLeft, view.scrollWidth - view.clientWidth);
      const y = scrollRatio(scrollTop, view.scrollHeight - view.clientHeight);
      place(other, x * (other.scrollWidth - other.clientWidth), y * (other.scrollHeight - other.clientHeight));
    }, { passive: true });
    view.addEventListener("pointerdown", event => {
      if (event.pointerType !== "mouse" || event.button !== 0 || zoom.value === "fit") return;
      view.focus({ preventScroll: true });
      view.setPointerCapture(event.pointerId);
      view.setAttribute("data-dragging", "");
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop };
      event.preventDefault();
    });
    view.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId) return;
      view.scrollLeft = drag.left + drag.x - event.clientX;
      view.scrollTop = drag.top + drag.y - event.clientY;
    });
    view.addEventListener("lostpointercapture", () => {
      drag = null;
      view.removeAttribute("data-dragging");
    });
  }

  zoom.addEventListener("change", draw);
  return {
    setSource(source) {
      image = source;
      zoom.disabled = !source;
      zoom.value = "fit";
      draw();
    },
    refresh: draw,
  };
}
