import { el } from "./dom";
import { uiPreferences } from "./preferences";

interface ResizeOptions {
  initial: number;
  defaultWidth: number;
  clamp(width: number): number;
  /** Which way the handle moves when the pane grows. */
  direction: 1 | -1;
  apply(width: number): void;
  save(width: number): void;
}

/** Paint the guide or update the live width at most once per frame. */
export function bindPaneResize(handle: HTMLElement, app: HTMLElement, options: ResizeOptions): void {
  let width = options.clamp(options.initial);
  options.apply(width);
  const commit = (next: number): void => {
    width = options.clamp(next);
    options.apply(width);
    options.save(width);
  };

  let dragging = false;
  handle.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || dragging) return;
    ev.preventDefault();
    handle.setPointerCapture(ev.pointerId);
    dragging = true;
    let guide: HTMLElement | undefined;
    if (uiPreferences().resizeGuide) {
      const rect = handle.getBoundingClientRect();
      guide = el("div", { class: "pane-resize-guide", "aria-hidden": "true" });
      guide.style.left = `${rect.left + rect.width / 2}px`;
      guide.style.top = `${rect.top}px`;
      guide.style.height = `${rect.height}px`;
      app.append(guide);
    }
    app.classList.add("resizing");

    let pending = width;
    let painted = width;
    let frame = 0;
    const widthAt = (x: number): number => options.clamp(width + (x - ev.clientX) * options.direction);
    const move = (next: PointerEvent): void => {
      if (next.pointerId !== ev.pointerId) return;
      pending = widthAt(next.clientX);
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (pending === painted) return;
        painted = pending;
        if (guide === undefined) options.apply(painted);
        else guide.style.transform = `translateX(${(painted - width) * options.direction}px)`;
      });
    };
    const finish = (end: PointerEvent): void => {
      if (end.pointerId !== ev.pointerId) return;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", finish);
      handle.removeEventListener("lostpointercapture", finish);
      if (frame !== 0) cancelAnimationFrame(frame);
      guide?.remove();
      app.classList.remove("resizing");
      dragging = false;
      if (end.type === "pointerup") commit(widthAt(end.clientX));
      else if (guide === undefined && painted !== width) options.apply(width);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("lostpointercapture", finish);
  });

  handle.addEventListener("dblclick", () => commit(options.defaultWidth));
  handle.addEventListener("keydown", (ev) => {
    const step = ev.key === "ArrowLeft" ? -16 : ev.key === "ArrowRight" ? 16 : 0;
    if (step === 0 || dragging) return;
    ev.preventDefault();
    commit(width + step * options.direction);
  });
}
