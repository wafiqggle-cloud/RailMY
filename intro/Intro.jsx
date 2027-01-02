import React, { useLayoutEffect, useRef } from "react";
import drawing from "./train.svg?raw";
import { createScene, duration } from "./train.js";

export function autoIntro() {
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    location.search.includes("view=")
  )
    return false;
  try {
    if (sessionStorage.getItem("railmy-intro-v3")) return false;
    sessionStorage.setItem("railmy-intro-v3", "1");
  } catch {
    /* Ephemeral browser session */
  }
  return true;
}

export function Intro({ close }) {
  const dialog = useRef(),
    scene = useRef(),
    leave = useRef(close);
  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal.showModal) {
      close();
      return;
    }
    modal.showModal();
    // Populate once so React updates never replace the animated SVG nodes.
    scene.current.innerHTML = drawing;
    const frame = createScene(scene.current.firstElementChild);
    frame(0);
    let request, limit, startedAt, fade;
    // The SVG and the handoff share one clock. Never fade to an opaque
    // dialog backdrop or show the first frame again as React unmounts.
    leave.current = () => {
      if (modal.hasAttribute("data-leaving")) return;
      modal.dataset.leaving = "";
      cancelAnimationFrame(request);
      clearTimeout(limit);
      if (
        !modal.animate ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        close();
        return;
      }
      fade = modal.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 200,
        easing: "ease-in-out",
        fill: "forwards",
      });
      fade.onfinish = close;
      limit = setTimeout(close, 450);
    };
    const tick = (now) => {
      startedAt ??= now;
      const elapsed = (now - startedAt) / 1000;
      frame(Math.min(duration, elapsed));
      if (elapsed >= duration - 0.2) return leave.current();
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    limit = setTimeout(() => leave.current(), 3400);
    return () => {
      clearTimeout(limit);
      cancelAnimationFrame(request);
      if (fade) {
        fade.onfinish = null;
        fade.cancel();
      }
      modal.close();
    };
  }, []);
  return (
    <dialog
      className="arrival"
      ref={dialog}
      aria-label="RailMY intro"
      onCancel={(e) => {
        e.preventDefault();
        leave.current();
      }}
    >
      <div className="arrivalArt" aria-hidden="true" ref={scene} />
      <div className="arrivalActions">
        <button onClick={() => leave.current()}>Skip intro</button>
      </div>
    </dialog>
  );
}
