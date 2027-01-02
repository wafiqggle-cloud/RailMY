import { useAppState } from "./appState.js";
import React, { useRef, useLayoutEffect, useState } from "react";
import { RotateCcw, RotateCw, Mountain, Compass } from "lucide-react";
import {
  landscape,
  drawFix,
  followFix,
  camera,
  zoomAt,
  resizeView,
  railway,
  hitTest,
  home,
  fitView,
  turnView,
} from "./terrain";
import { streetLayer, paintLabels } from "./streets.js";
import { preview, sampleZoom } from "./viewMotion.js";
import { journeyMap } from "./tripMap.js";
import { lines } from "./engine";

export default function Peninsula(props) {
  const { size, focus, journey, controls } = props;
  const canvas = useRef(),
    latest = useRef(props),
    view = useRef(),
    previous = useRef(),
    [tilt, change] = useState(true),
    [streets, setStreets] = useState("off");
  const { online } = useAppState();
  useLayoutEffect(() => {
    if (online) view.current?.retry();
  }, [online]);
  latest.current = props;
  const [w, h] = size;
  useLayoutEffect(() => {
    if (!w || !h) return;
    const el = canvas.current,
      ctx = el.getContext("2d");
    const pad = Math.round(Math.min(154, Math.max(76, Math.min(w, h) * 0.25)));
    const bw = w + 2 * pad,
      bh = h + 2 * pad;
    const ratio = Math.min(
      3,
      Math.sqrt(10000000 / (bw * bh)),
      window.devicePixelRatio || 1,
    );
    const land = document.createElement("canvas");
    land.width = Math.ceil(bw * ratio);
    land.height = Math.ceil(bh * ratio);
    el.width = Math.round(w * ratio);
    el.height = Math.round(h * ratio);
    const bg = land.getContext("2d");
    bg.scale(ratio, ratio);
    ctx.scale(ratio, ratio);
    const initial = { ...home, ...(w < 600 ? { angle: 12, tilt: 32 } : {}) };
    const restored = resizeView(previous.current, w, h, initial);
    let c = restored || { ...initial },
      frame,
      hits,
      hover,
      dirty = true,
      closed = false;
    change(!!c.tilt);
    let animationStart = 0,
      streetNames = [];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let backing,
      settle,
      animating,
      zoomMove,
      stale = true;
    // Keep the terrain slightly wider than the viewport for short drags.
    // On zoom completion render the original vectors again at native density.
    const detail = streetLayer(() => {
      stale = true;
      update();
    }, setStreets);
    function settleFrame() {
      clearTimeout(settle);
      animating = false;
      update();
    }
    function interact() {
      animating = true;
      clearTimeout(settle);
      settle = setTimeout(settleFrame, 95);
      update();
    }
    setStreets("off");
    function draw(t) {
      frame = 0;
      if (zoomMove) {
        c = sampleZoom(w, h, zoomMove, t);
        dirty = true;
        animating = c !== zoomMove.to;
        if (animating) update();
        else zoomMove = null;
      }
      let placement = preview(w, h, backing, c, pad);
      if (
        !placement ||
        (!animating &&
          dirty &&
          (stale ||
            placement.k !== 1 ||
            Math.abs(placement.x) > pad * 0.65 ||
            Math.abs(placement.y) > pad * 0.65))
      ) {
        const cam = camera(w, h, { ...c, x: c.x + pad, y: c.y + pad });
        streetNames = detail.draw(bg, bw, bh, cam, c, () =>
          landscape(bg, bw, bh, c, cam),
        );
        backing = { ...c };
        placement = { k: 1, x: 0, y: 0 };
        stale = false;
      }
      dirty = false;
      const { x, y, k } = placement;
      ctx.save();
      ctx.setTransform(
        k,
        0,
        0,
        k,
        Math.round((x - pad * k) * ratio),
        Math.round((y - pad * k) * ratio),
      );
      ctx.drawImage(land, 0, 0);
      ctx.restore();
      const animate =
        latest.current.journey &&
        t - animationStart < 1800 &&
        animationStart > 0;
      hits = railway(ctx, w, h, c, {
        ...latest.current,
        hover,
        phase: animate ? (t - animationStart) * 0.055 : 0,
      });
      if (streetNames.length)
        paintLabels(
          ctx,
          streetNames.map((n) => ({
            ...n,
            x: (n.x - pad) * k + x,
            y: (n.y - pad) * k + y,
          })),
          w,
          h,
          [
            ...hits.occupied,
            ...hits.stationHits.map(({ x, y }) => [x - 9, y - 9, x + 9, y + 9]),
          ],
        );
      const fix = latest.current.fix;
      if (fix) drawFix(ctx, w, h, c, fix);
      if (animate) update(false);
    }
    function update(rebuild = true) {
      if (closed) return;
      dirty = dirty || rebuild;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function scale(factor, x = w / 2, y = h / 2, smooth = true) {
      const from = { ...c };
      if (smooth && !reduced.matches) {
        const to = zoomAt(
          w,
          h,
          from,
          ((zoomMove?.to.k ?? c.k) * factor) / c.k,
          x,
          y,
        );
        clearTimeout(settle);
        zoomMove = { from, to, x, y, start: performance.now(), ms: 190 };
        update();
      } else {
        zoomMove = null;
        c = zoomAt(w, h, c, factor, x, y);
        interact();
      }
    }
    function stop() {
      zoomMove = null;
      animating = false;
      clearTimeout(settle);
    }
    function rotate(delta) {
      stop();
      c = turnView(w, h, c, c.angle + delta, c.tilt);
      update();
    }
    function fit() {
      stop();
      const { focus, journey } = latest.current;
      if (
        journey &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        animationStart = performance.now();
      const names = focus
        ? [focus]
        : journey
          ? journeyMap(journey, latest.current.from, latest.current.to).bounds
          : [];
      if (names.length) c = fitView(w, h, c, names, latest.current.insetMap);
      else c = { ...c, k: 1, x: 0, y: 0 };
      update();
    }
    controls.current = view.current = {
      scale,
      rotate,
      fit,
      follow(fix, zoomIn) {
        stop();
        c = followFix(w, h, c, fix, zoomIn);
        update();
      },
      refresh: () => update(false),
      retry: detail.retry,
      reset() {
        latest.current.onExplore?.();
        if (latest.current.journey) return fit();
        stop();
        c = { ...initial };
        change(true);
        update();
      },
      tilt() {
        stop();
        c = turnView(w, h, c, c.angle, c.tilt ? 0 : initial.tilt);
        change(!!c.tilt);
        update();
      },
    };
    const pointers = new Map();
    let drag = false,
      start,
      turn = false;
    function xy(e) {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    }
    function down(e) {
      if (animating || zoomMove) update();
      stop();
      const pos = xy(e);
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, pos);
      start = pos;
      drag = pointers.size > 1;
      turn = e.shiftKey || e.button === 2;
      hover = null;
    }
    function move(e) {
      const [x, y] = xy(e),
        prev = pointers.get(e.pointerId);
      if (!prev) {
        const hit = hitTest(hits, x, y);
        el.style.cursor = hit.station || hit.line ? "pointer" : "grab";
        el.title = hit.station || (hit.line ? lines[hit.line][1] : "");
        if (hover !== hit.station) {
          hover = hit.station;
          update(false);
        }
        return;
      }
      drag = drag || Math.hypot(start[0] - x, start[1] - y) > 4;
      pointers.set(e.pointerId, [x, y]);
      if (!drag) return;
      latest.current.onExplore?.();
      el.style.cursor = "grabbing";
      const dx = x - prev[0],
        dy = y - prev[1];
      if (pointers.size > 1) {
        const [a, b] = [...pointers.entries()].find(
          ([id]) => id !== e.pointerId,
        )[1];
        scale(
          Math.hypot(x - a, y - b) /
            Math.max(1, Math.hypot(prev[0] - a, prev[1] - b)),
          a,
          b,
          false,
        );
      } else if (turn) {
        c = turnView(
          w,
          h,
          c,
          c.angle + dx * 0.35,
          Math.max(0, Math.min(62, c.tilt + dy * 0.25)),
        );
        change(c.tilt > 0);
      } else {
        c.x += dx;
        c.y += dy;
      }
      interact();
    }
    function up(e) {
      if (!pointers.delete(e.pointerId)) return;
      if (drag && !pointers.size) settleFrame();
      if (!drag && e.type === "pointerup") {
        const hit = hitTest(hits, ...xy(e)),
          p = latest.current;
        if (hit.station) p.pick(hit.station);
        else if (!p.journey)
          p.onLine(p.line === hit.line ? "" : hit.line || "");
      }
      el.style.cursor = "grab";
    }
    function key(e) {
      if (e.key === "+" || e.key === "=") scale(1.4);
      else if (e.key === "-") scale(1 / 1.4);
      else if (e.key === "Home") controls.current.reset();
      else if (e.key.startsWith("Arrow")) {
        latest.current.onExplore?.();
        stop();
        c.x += e.key === "ArrowLeft" ? 48 : e.key === "ArrowRight" ? -48 : 0;
        c.y += e.key === "ArrowUp" ? 48 : e.key === "ArrowDown" ? -48 : 0;
        update();
      } else return;
      e.preventDefault();
    }
    const handlers = {
      pointerdown: down,
      pointermove: move,
      pointerup: up,
      pointercancel: up,
      pointerleave() {
        hover = null;
        update(false);
      },
      contextmenu: (e) => e.preventDefault(),
      wheel(e) {
        e.preventDefault();
        scale(
          Math.exp(-Math.max(-0.42, Math.min(0.42, e.deltaY * 0.002))),
          ...xy(e),
          false,
        );
      },
      dblclick(e) {
        scale(2, ...xy(e));
      },
      keydown: key,
    };
    for (const [event, fn] of Object.entries(handlers))
      el.addEventListener(event, fn, { passive: false });
    document.fonts?.ready.then(() => update(false));
    // Setting canvas dimensions clears the bitmap. Replace it in this
    // layout pass, never leave a transparent frame until the next RAF.
    if (!restored) fit();
    cancelAnimationFrame(frame);
    draw(performance.now());
    return () => {
      previous.current = { w, h, c };
      closed = true;
      stop();
      detail.dispose();
      cancelAnimationFrame(frame);
      for (const [event, fn] of Object.entries(handlers))
        el.removeEventListener(event, fn);
    };
  }, [w, h]);
  useLayoutEffect(() => {
    // A network filter changes the rail overlay only, even when it clears
    // an earlier station focus. Explicit station and journey searches still fit.
    if (
      !focus &&
      !journey &&
      (latest.current.routeGroup || latest.current.line)
    )
      return;
    view.current?.fit();
  }, [focus, journey]);
  useLayoutEffect(
    () => view.current?.refresh(),
    [props.hidden, props.highlight, props.from, props.to, props.fix],
  );
  return (
    <>
      <canvas
        className="canvas terrain"
        ref={canvas}
        tabIndex={0}
        aria-label={
          props.insetMap
            ? "Journey terrain map. Use arrow keys to pan, plus or minus to zoom, Home to fit the route."
            : "Peninsular Malaysia rail map. Use arrow keys to pan, plus or minus to zoom, Home to reset, or Find station to select a stop."
        }
      />
      <div className="orbit floating">
        <button
          title="Rotate left"
          aria-label="Rotate left"
          onClick={() => view.current?.rotate(-20)}
        >
          <RotateCcw />
        </button>
        <button
          aria-label="Toggle terrain tilt"
          aria-pressed={tilt}
          title="Toggle terrain tilt"
          onClick={() => view.current?.tilt()}
        >
          {tilt ? <Mountain /> : <Compass />}
          {tilt ? "3D" : "2D"}
        </button>
        <button
          title="Rotate right"
          aria-label="Rotate right"
          onClick={() => view.current?.rotate(20)}
        >
          <RotateCw />
        </button>
      </div>
      {streets === "off" ? (
        <span className="terrainCredit">
          Natural Earth · AWS Terrain Tiles · Approximate routes
        </span>
      ) : (
        <div className="terrainCredit streetCredit">
          <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>{" "}
          ·{" "}
          <a
            href="https://www.openmaptiles.org/"
            target="_blank"
            rel="noreferrer"
          >
            © OpenMapTiles
          </a>{" "}
          ·{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            © OpenStreetMap
          </a>
        </div>
      )}
      {!online && streets !== "off" && (
        <span className="streetStatus">Offline · Street detail limited</span>
      )}
      {online && streets === "loading" && (
        <span className="streetStatus" role="status">
          Loading streets…
        </span>
      )}
      {online && streets === "error" && (
        <button className="streetStatus" onClick={() => view.current?.retry()}>
          Street data unavailable · Retry
        </button>
      )}
    </>
  );
}
