import React, { useLayoutEffect, useRef, useState } from "react";
import { reducedMotion } from "./motion.js";

// Keep outgoing content in place only for its exit. An interruption cancels
// the pending removal, so reopening never loses the current form or panel.
export function useRetained(value, duration = 180) {
  const [previous, retain] = useState(value);
  useLayoutEffect(() => {
    if (value === previous || (!value && !previous)) return;
    if (value || reducedMotion()) {
      retain(value);
      return;
    }
    const timer = setTimeout(() => retain(null), duration);
    return () => clearTimeout(timer);
  }, [value, previous, duration]);
  return value || previous;
}

export function Fold({ open, children }) {
  const visible = useRetained(open, 220);
  if (!visible) return null;
  return (
    <div className="motionFold" data-open={open} inert={!open}>
      <div>{children()}</div>
    </div>
  );
}

// Move only the yellow underline, keeping text and click targets stationary.
export function useTabMotion(tab) {
  const ref = useRef(null);
  const previous = useRef(null);
  useLayoutEffect(() => {
    const current = ref.current.querySelector('[aria-current="page"]');
    const last = previous.current;
    previous.current = current;
    if (!last || !current || last === current || reducedMotion()) return;
    const bar = current.querySelector(".tabLine");
    if (!bar?.animate || !current.offsetWidth) return;
    const delta = last.offsetLeft - current.offsetLeft;
    const scale = last.offsetWidth / current.offsetWidth;
    bar.animate(
      [
        { transform: `translateX(${delta}px) scaleX(${scale})` },
        { transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(.34,1.35,.64,1)" },
    );
  }, [tab]);
  return ref;
}

// Clip a contrasting copy of the labels to the moving background, so the
// text stays readable even when the selection passes over another mode.
export function useModeMotion(mode) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const group = ref.current;
    const pill = group.querySelector(".modePill");
    const buttons = [...group.querySelectorAll("button")];
    const update = () => {
      const active = group.querySelector(".on");
      if (!active?.offsetWidth) return;
      const left = active.offsetLeft;
      const top = active.offsetTop;
      const right = group.clientWidth - left - active.offsetWidth;
      const bottom = group.clientHeight - top - active.offsetHeight;
      const boxes = buttons.map((b) => ({
        left: b.offsetLeft + "px",
        top: b.offsetTop + "px",
        width: b.offsetWidth + "px",
        height: b.offsetHeight + "px",
        fontSize: getComputedStyle(b).fontSize,
      }));
      boxes.forEach((box, i) => Object.assign(pill.children[i].style, box));
      pill.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px round 8px)`;
      group.dataset.ready = "";
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(group);
    buttons.forEach((b) => observer.observe(b));
    return () => observer.disconnect();
  }, [mode]);
  return ref;
}
