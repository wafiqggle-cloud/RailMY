// One delegated handler also covers buttons added by search results and dialogs.
// Direct manipulation gets a short press, then a longer, non-bouncing release.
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
  dialog.dataset.closing = "true";
  const mobile =
    dialog.classList.contains("dialog") &&
    window.matchMedia("(max-width: 780px)").matches;
  const end = mobile ? "translateY(28px)" : "translateY(6px) scale(.986)";
  const exit = dialog.animate(
    [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: end },
    ],
    { duration: 145, easing: "cubic-bezier(.35,0,.7,.45)" },
  );
  function done() {
    delete dialog.dataset.closing;
    if (dialog.isConnected && dialog.open) close();
  }
  exit.onfinish = exit.oncancel = done;
}

export function onControlDown(event) {
  const el = event.target.closest("button, [role=button], summary, a[href]");
  if (el && event.isPrimary) {
    running.get(el)?.cancel();
    presses.set(el, event.timeStamp);
  }
}
function play(el, frames, duration) {
  if (!el?.animate) return;
  running.get(el)?.cancel();
  const animation = el.animate(frames, { duration, easing: landing });
  running.set(el, animation);
  animation.onfinish = () => {
    if (running.get(el) === animation) running.delete(el);
  };
}

export function onControlClick(event) {
  const control = event.target.closest(
    "button, [role=button], summary, a[href]",
  );
  if (!control || control.disabled || reducedMotion()) return;
  if (control.matches(".node,.nationalStop")) {
    play(control.querySelector("circle"), [{ scale: 1.35 }, { scale: 1 }], 250);
    return;
  }
  if (
    !control.matches("button") &&
    !control.matches("summary, a[href], [role=button]")
  )
    return;
  const item = control.matches(
    "summary,.card,.boardRow,.fields button:not(.swap),.panel>button,.options button,.railTiles button,.profileItem,.primary,.saved button:first-child",
  );
  const pressed = item
    ? 0.985
    : control.matches(".square,.swap,.orbit button")
      ? 0.92
      : 0.96;
  const frames = [{ scale: pressed }, { scale: 1 }];
  // No :active frame is painted for keyboard and very short taps.
  if (event.detail === 0) frames.unshift({ scale: 1 });
  const started = presses.get(control);
  presses.delete(control);
  // A held press already has a CSS release. Only supplement fast taps.
  if (!event.detail || started === undefined || event.timeStamp - started < 75)
    play(control, frames, item ? 200 : 230);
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
