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
    scene = useRef();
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
    const startedAt = performance.now();
    frame(0);
    let request;
    const tick = (now) => {
      const elapsed = Math.max(0, (now - startedAt) / 1000);
      frame(Math.min(duration, elapsed));
      if (elapsed >= duration) {
        close();
        return;
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    const limit = setTimeout(close, 3200);
    return () => {
      clearTimeout(limit);
      cancelAnimationFrame(request);
      modal.close();
    };
  }, []);
  return (
    <dialog
      className="arrival"
      ref={dialog}
      aria-label="RailMY intro"
      onCancel={close}
    >
      <div className="arrivalArt" aria-hidden="true" ref={scene} />
      <div className="arrivalActions">
        <button onClick={close}>Skip intro</button>
      </div>
    </dialog>
  );
}
