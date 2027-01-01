// One delegated handler also covers buttons added by search results and dialogs.
// Direct manipulation gets a short press, then a longer, non-bouncing release.
const landing = "cubic-bezier(.16,1,.3,1)";
const running = new WeakMap();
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
  const control = event.target.closest("button, [role=button]");
  if (
    !control ||
    control.disabled ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  if (control.matches(".node,.nationalStop")) {
    play(control.querySelector("circle"), [{ scale: 1.35 }, { scale: 1 }], 250);
    return;
  }
  if (!control.matches("button")) return;
  const item = control.matches(
    ".card,.boardRow,.fields button:not(.swap),.panel>button,.options button",
  );
  play(
    control,
    [
      {
        scale: item
          ? 0.985
          : control.matches(".square,.swap,.orbit button")
            ? 0.91
            : 0.96,
      },
      { scale: 1 },
    ],
    item ? 200 : 245,
  );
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
