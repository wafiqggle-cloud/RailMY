// FiqStudio dashboard (public/motion.js): spring, magnetic hover and impact.
// Use separate scale and translate channels so map transforms remain intact.
const controls = "button, summary, a[href], [role=button]";
const spring = "cubic-bezier(.34,1.56,.64,1)";
const clamp = (n) => Math.max(-1, Math.min(1, n));
export function magnetOffset(rect, x, y) {
  const big = rect.width > 220 || rect.height > 120;
  const reach = big ? 3 : 6;
  return [
    reach * clamp(((x - rect.left) * 2) / rect.width - 1),
    reach * 0.7 * clamp(((y - rect.top) * 2) / rect.height - 1) -
      (big ? 2 : 1.5),
  ];
}

function target(e) {
  const button = e.target.closest?.(controls);
  if (
    !button ||
    button.disabled ||
    button.getAttribute?.("aria-disabled") === "true" ||
    button.closest?.("[inert],[data-no-motion]")
  )
    return null;
  return button;
}

// The wave has its own clip; it must not clip the focus ring or sliding tab.
function impact(el, e) {
  if (
    !el.ownerDocument ||
    !(el instanceof HTMLElement) ||
    el.matches(".card,.ticketStop")
  )
    return;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const wave = document.createElement("rail-wave");
  wave.setAttribute("aria-hidden", "true");
  wave.className = "tapWave";
  if (getComputedStyle(el).position === "static") el.dataset.waveHost = "";
  wave.style.setProperty(
    "--tap-x",
    ((e.clientX - rect.left) * 100) / rect.width + "%",
  );
  wave.style.setProperty(
    "--tap-y",
    ((e.clientY - rect.top) * 100) / rect.height + "%",
  );
  wave.style.setProperty(
    "--tap-size",
    Math.max(rect.width, rect.height) * 2.2 + "px",
  );
  el.querySelector(":scope > .tapWave")?.remove();
  el.append(wave);
  setTimeout(() => wave.remove(), 750);
}

export function bindMotion(root) {
  let focused = null,
    frame = 0,
    point = null;
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  function reset() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!focused) return;
    focused.removeAttribute("data-magnet");
    focused.style.removeProperty("--pull-x");
    focused.style.removeProperty("--pull-y");
    focused = null;
  }
  function paint() {
    frame = 0;
    if (!focused?.isConnected || preference.matches) return reset();
    const rect = focused.getBoundingClientRect();
    if (!rect.width || !rect.height) return reset();
    const [x, y] = magnetOffset(rect, point.clientX, point.clientY);
    focused.style.setProperty("--pull-x", x.toFixed(1) + "px");
    focused.style.setProperty("--pull-y", y.toFixed(1) + "px");
    focused.dataset.magnet = "";
  }
  function move(e) {
    if (
      e.pointerType === "touch" ||
      !e.isPrimary ||
      e.buttons ||
      preference.matches
    )
      return;
    const el = target(e);
    if (el !== focused) reset();
    if (!(el instanceof HTMLElement)) return;
    focused = el;
    point = e;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function leave(e) {
    if (focused && !focused.contains(e.relatedTarget)) reset();
  }
  function down(e) {
    if (e.pointerType === "touch") reset();
    onControlDown(e);
  }
  const events = new AbortController();
  const options = { capture: true, passive: true, signal: events.signal };
  root.addEventListener("pointermove", move, options);
  root.addEventListener("pointerout", leave, options);
  root.addEventListener("pointercancel", reset, options);
  root.addEventListener("pointerdown", down, options);
  root.addEventListener("click", onControlClick, options);
  window.addEventListener("blur", reset, options);
  preference.addEventListener("change", reset, options);
  return () => {
    reset();
    events.abort();
  };
}

const landing = "cubic-bezier(.16,1,.3,1)";
const running = new WeakMap();
const presses = new WeakMap();
export const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A native dialog stays in the top layer through its short exit. Only explicit
// dismissals wait for this; choosing an item always takes effect immediately.
export function dismissDialog(dialog, close) {
  if (!dialog?.open || dialog.dataset.closing) return;
  if (reducedMotion() || !dialog.animate) return close();
  // A quick dismissal can interrupt the entrance. Continue from its
  // visible pose instead of jumping briefly to the fully open state.
  const start = dialog.ownerDocument?.defaultView.getComputedStyle(dialog);
  dialog.dataset.closing = "true";
  const mobile =
    dialog.classList.contains("dialog") &&
    window.matchMedia("(max-width: 780px)").matches;
  const end = mobile ? "translateY(28px)" : "translateY(6px) scale(.986)";
  const exit = dialog.animate(
    [
      { opacity: start?.opacity ?? 1, transform: start?.transform ?? "none" },
      { opacity: 0, transform: end },
    ],
    { duration: 145, easing: "cubic-bezier(.35,0,.7,.45)", fill: "forwards" },
  );
  function done() {
    exit.onfinish = exit.oncancel = null;
    const release = () => {
      delete dialog.dataset.closing;
      exit.cancel?.();
    };
    if (dialog.isConnected && dialog.open) close();
    // React may commit the close after this frame. Hold the exit until
    // the native dialog actually closes, then reset for Rapid KL reuse.
    if (dialog.isConnected && dialog.open)
      dialog.addEventListener("close", release, { once: true });
    else release();
  }
  exit.onfinish = exit.oncancel = done;
}

export function onControlDown(event) {
  const el = target(event);
  if (!el || !event.isPrimary || event.button > 0 || reducedMotion()) return;
  running.get(el)?.cancel();
  presses.set(el, event.timeStamp);
  impact(el, event);
}
function play(el, frames, duration, easing = landing) {
  if (!el?.animate) return;
  running.get(el)?.cancel();
  const animation = el.animate(frames, { duration, easing });
  running.set(el, animation);
  animation.onfinish = () => {
    if (running.get(el) === animation) running.delete(el);
  };
}

export function onControlClick(event) {
  const control = target(event);
  if (!control || reducedMotion()) return;
  if (control.matches(".node,.nationalStop")) {
    play(control.querySelector("circle"), [{ scale: 1.35 }, { scale: 1 }], 250);
    return;
  }
  if (
    !control.matches("button") &&
    !control.matches("summary, a[href], [role=button]")
  )
    return;
  // Long rows and bento tiles have a smaller travel to keep text legible.
  const tile = control.matches(
    "summary,.card,.boardRow,.fields button:not(.swap),.panel>button,.options button,.railTiles button,.fleetOptions button,.profileItem,.saved button:first-child",
  );
  const frames = [
    { scale: tile ? 0.985 : 0.92, offset: 0, easing: spring },
    { scale: tile ? 1.012 : 1.05, offset: 0.55, easing: spring },
    { scale: 1 },
  ];
  const started = presses.get(control);
  presses.delete(control);
  // CSS handles a sustained press and its release. A fast tap needs its
  // own first frame even if the pointer was already up at paint time.
  if (!event.detail || started === undefined || event.timeStamp - started < 100)
    play(control, frames, 450, "linear");
  const icon = control.querySelector("svg:not(.stock)");
  if (control.matches(".swap")) {
    play(icon, [{ rotate: "-180deg" }, { rotate: "0deg" }], 360);
    const values = control.parentElement.querySelectorAll(".filled");
    if (values.length === 2)
      values.forEach((el, i) =>
        play(
          el,
          [
            { translate: "0 " + (i ? -8 : 8) + "px", opacity: 0.35 },
            { translate: "0 0", opacity: 1 },
          ],
          260,
        ),
      );
  } else if (control.matches(".orbit button")) {
    const angle =
      control.title === "Rotate left"
        ? 55
        : control.title === "Rotate right"
          ? -55
          : 0;
    if (angle) play(icon, [{ rotate: angle + "deg" }, { rotate: "0deg" }], 320);
  } else if (
    control.matches("[title='Save trip'],[title='Remove saved trip']")
  ) {
    play(icon, [{ translate: "0 -4px" }, { translate: "0 0" }], 300);
  } else if (control.matches(".primary,.layer,.info")) {
    play(icon, [{ scale: 0.74 }, { scale: 1 }], 285);
  }
}
