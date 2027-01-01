import React, { useLayoutEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import drawing from "./train.svg?raw";
import sound from "./arrival.mp3";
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

export function Intro({ replay, close }) {
  const dialog = useRef(),
    scene = useRef(),
    track = useRef(),
    start = useRef();
  const [audible, setAudible] = useState(false);
  function playSound() {
    const audio = track.current;
    audio.currentTime = Math.min(
      duration,
      (performance.now() - start.current) / 1000,
    );
    audio
      .play()
      .then(() => setAudible(true))
      .catch(() => setAudible(false));
  }
  useLayoutEffect(() => {
    const modal = dialog.current,
      audio = track.current;
    if (!modal.showModal) {
      close();
      return;
    }
    modal.showModal();
    // Populate once so React updates never replace the animated SVG nodes.
    scene.current.innerHTML = drawing;
    const frame = createScene(scene.current.firstElementChild);
    start.current = performance.now();
    frame(0);
    if (replay) playSound();
    let request;
    const tick = (now) => {
      const elapsed = Math.max(0, (now - start.current) / 1000);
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
      audio.pause();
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
      <audio ref={track} src={sound} preload="auto" />
      <div className="arrivalActions">
        <button
          aria-label={audible ? "Mute intro" : "Play intro sound"}
          onClick={() => {
            if (audible) {
              track.current.pause();
              setAudible(false);
            } else playSound();
          }}
        >
          {audible ? <Volume2 /> : <VolumeX />}
        </button>
        <button onClick={close}>Skip intro</button>
      </div>
    </dialog>
  );
}
