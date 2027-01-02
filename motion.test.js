import test from "node:test";
import assert from "node:assert/strict";
import {
  onControlClick,
  onControlDown,
  dismissDialog,
  magnetOffset,
} from "./motion.js";
import {
  home,
  camera,
  fitView,
  zoomAt,
  stations3D,
  railway,
} from "./terrain.js";
import { preview, sampleZoom } from "./viewMotion.js";
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6);
const context = {
  beginPath() {},
  moveTo() {},
  lineTo() {},
  arc() {},
  setLineDash() {},
  stroke() {},
  fill() {},
  measureText(text) {
    return { width: text.length * 6 };
  },
  strokeText() {},
  fillText() {},
};

for (const [viewportWidth, viewportHeight, w, h] of [
  [1024, 660, 635, 474],
  [1280, 720, 871, 536],
  [1366, 768, 920, 552],
  [1440, 900, 974, 667],
]) {
  test(
    "Laptop " +
      viewportWidth +
      "×" +
      viewportHeight +
      " keeps the map aligned during a drag and zoom",
    () => {
      const padding = Math.min(154, Math.round(h * 0.25));
      const start = fitView(w, h, home, ["KL Sentral"]);
      const dragged = { ...start, x: start.x + 57, y: start.y + 23 };
      const anchor = stations3D["KL Sentral"];
      const [x, y] = camera(w, h, start).project(anchor);
      const [a, b] = camera(w, h, dragged).project(anchor);
      const offset = preview(w, h, start, dragged, padding);
      close(x + offset.x, a);
      close(y + offset.y, b);
      const cam = camera(w, h, {
        ...start,
        x: start.x + padding,
        y: start.y + padding,
      });
      const [p, q] = cam.project(anchor);
      close(p - padding, x);
      close(q - padding, y);
      const to = zoomAt(w, h, start, 1.35, x, y);
      const move = { from: start, to, x, y, start: 0, ms: 190 };
      let last = start.k;
      for (const t of [0, 16, 58, 131, 187, 191]) {
        const c = sampleZoom(w, h, move, t);
        const [i, j] = camera(w, h, c).project(anchor);
        close(i, x);
        close(j, y);
        assert.ok(c.k >= last && c.k <= to.k);
        last = c.k;
      }
      assert.equal(sampleZoom(w, h, move, 200), to);
      const hits = railway(context, w, h, home);
      for (const name of ["Kota Bharu", "KL Sentral", "JB Sentral"])
        assert.ok(
          hits.labels.some((l) => l.n === name),
          name,
        );
    },
  );
}
test("larger moves and tilt invalidate the buffered terrain", () => {
  for (const change of [
    { x: 101 },
    { y: -130 },
    { angle: 24 },
    { k: 1.9 },
    { tilt: 0 },
  ]) {
    assert.equal(preview(800, 500, home, { ...home, ...change }, 100), null);
  }
});
test("motion works for new buttons, cancels on repeat and respects reduced motion", (t) => {
  const original = globalThis.window;
  t.after(() => {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  let reduced = false;
  globalThis.window = { matchMedia: () => ({ matches: reduced }) };
  const calls = [];
  const animate = (frames, options) => {
    const result = {
      frames,
      options,
      cancel() {
        this.cancelled = true;
      },
    };
    calls.push(result);
    return result;
  };
  const icon = { animate };
  const control = {
    matches: (s) => s === "button" || s.includes(".primary"),
    querySelector: () => icon,
    animate,
  };
  const event = { target: { closest: () => control } };
  onControlClick(event);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].frames.at(-1).scale, 1);
  assert.equal(calls[0].options.duration, 450);
  assert.equal(calls[0].frames[1].offset, 0.55);
  assert(calls[0].frames[1].scale > 1);
  onControlClick(event);
  assert.ok(calls[0].cancelled && calls[1].cancelled);
  reduced = true;
  onControlClick(event);
  assert.equal(calls.length, 4);
  reduced = false;
  control.disabled = true;
  onControlClick(event);
  assert.equal(calls.length, 4);
});

test("a held press releases once, a quick tap gets feedback, and another press cancels it", (t) => {
  const original = globalThis.window;
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  t.after(() => {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  let plays = 0,
    cancels = 0;
  const control = {
    matches: (s) => s === "button",
    querySelector: () => null,
    animate() {
      plays++;
      return {
        cancel() {
          cancels++;
        },
      };
    },
  };
  const event = {
    target: { closest: () => control },
    isPrimary: true,
    detail: 1,
  };
  onControlDown({ ...event, timeStamp: 0 });
  onControlClick({ ...event, timeStamp: 140 });
  assert.equal(plays, 0);
  onControlDown({ ...event, timeStamp: 200 });
  onControlClick({ ...event, timeStamp: 220 });
  assert.equal(plays, 1);
  onControlDown({ ...event, timeStamp: 235 });
  assert.equal(cancels, 1);
});

test("repeated dismissal never double closes a dialog or closes a replacement", (t) => {
  const original = globalThis.window;
  let reduce = false;
  globalThis.window = { matchMedia: () => ({ matches: reduce }) };
  t.after(() => {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  let count = 0;
  const animations = [];
  const dialog = {
    open: true,
    isConnected: true,
    classList: { contains: () => false },
    dataset: {},
    animate() {
      const a = {};
      animations.push(a);
      return a;
    },
  };
  const close = () => {
    count++;
    dialog.open = false;
  };
  dismissDialog(dialog, close);
  dismissDialog(dialog, close);
  assert.equal(animations.length, 1);
  animations[0].onfinish();
  assert.equal(count, 1);
  dialog.open = true;
  dismissDialog(dialog, close);
  dialog.isConnected = false;
  animations[1].oncancel();
  assert.equal(count, 1);
  dialog.isConnected = true;
  reduce = true;
  dismissDialog(dialog, close);
  assert.equal(count, 2);
  assert.equal(animations.length, 2);
});

test("FiqStudio magnetic travel stays within 6px for controls and 3px for bento cards", () => {
  const rect = { left: 20, top: 100, width: 100, height: 40 };
  assert.deepEqual(magnetOffset(rect, 70, 120), [0, -1.5]);
  close(magnetOffset(rect, 20, 100)[0], -6);
  close(magnetOffset(rect, 120, 140)[1], 2.7);
  const large = { ...rect, width: 260 };
  assert.deepEqual(magnetOffset(large, 150, 120), [0, -2]);
  close(magnetOffset(large, 280, 100)[0], 3);
  close(magnetOffset(large, 999, 900)[0], 3);
});
