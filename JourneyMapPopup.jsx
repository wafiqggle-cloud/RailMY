import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LocateFixed, Scan, Plus, Minus, Navigation } from "lucide-react";
import Peninsula from "./Peninsula.jsx";
import { watchJourneyGps } from "./journeyGps.js";

export function JourneyTerrain({
  journey,
  from,
  to,
  fix,
  status,
  toggleGps,
  enabled,
}) {
  const container = useRef(null);
  const controls = useRef(null);
  const [size, setSize] = useState([0, 0]);
  const [station, pick] = useState("");
  const [follow, setFollow] = useState(true);
  const following = useRef(false);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(
      ([
        {
          contentRect: { width, height },
        },
      ]) => {
        setSize([Math.round(width), Math.round(height)]);
      },
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (follow && fix && size[0] && size[1]) {
      controls.current?.follow(fix, !following.current);
      following.current = true;
    } else following.current = false;
  }, [fix, follow, size]);

  return (
    <section className="journeyPopup">
      <div ref={container} className="journeyPopupMap">
        <Peninsula
          insetMap
          {...{ journey, from, to, size, controls, fix, pick }}
          onExplore={() => setFollow(false)}
        />
        <div className="journeyZoom floating">
          <button
            aria-label="Zoom in"
            onClick={() => controls.current?.scale(1.6)}
          >
            <Plus />
          </button>
          <button
            aria-label="Zoom out"
            onClick={() => controls.current?.scale(1 / 1.6)}
          >
            <Minus />
          </button>
        </div>
      </div>
      {station && <strong>{station}</strong>}
      <div className="journeyPopupActions">
        {toggleGps && (
          <button
            className="minor"
            aria-pressed={enabled}
            onClick={() => {
              if (enabled) controls.current?.reset();
              else setFollow(true);
              toggleGps();
            }}
          >
            <Navigation />
            {enabled ? "Stop GPS" : "Show my GPS"}
          </button>
        )}
        {fix && (
          <button
            className="minor"
            aria-pressed={follow}
            onClick={() => setFollow(!follow)}
          >
            <LocateFixed />
            {follow ? "Following" : "Follow me"}
          </button>
        )}
        <button
          className="minor"
          onClick={() => {
            pick("");
            controls.current?.reset();
          }}
        >
          <Scan />
          Fit route
        </button>
      </div>
      {(status || fix) && (
        <p role="status">
          {fix
            ? "GPS · " +
              new Date(fix.at).toLocaleTimeString("en-GB", {
                timeZone: "Asia/Kuala_Lumpur",
              }) +
              " MYT · ±" +
              Math.round(fix.accuracy) +
              " m"
            : status}
        </p>
      )}
      <small>
        Routes are approximate. Your GPS stays on this device. The map provider
        can see which area you view online.
      </small>
    </section>
  );
}

export default function JourneyMapPopup({ journey, from, to }) {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState("");
  const [fix, setFix] = useState(null);
  useEffect(() => {
    if (enabled) return watchJourneyGps(setFix, setStatus);
  }, [enabled]);
  return (
    <>
      <strong>
        {from} → {to}
      </strong>
      <JourneyTerrain
        {...{ journey, from, to, fix, enabled, status }}
        toggleGps={() => {
          setFix(null);
          setStatus(enabled ? "GPS off" : "Waiting for GPS…");
          setEnabled(!enabled);
        }}
      />
    </>
  );
}
