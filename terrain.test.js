import { turnView } from "./terrain.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  stations3D,
  home,
  camera,
  fitView,
  hitTest,
  railway,
} from "./terrain.js";
import { lines, S, UTP, plan } from "./engine.js";
import { tracks, extra, legPath } from "./locations.js";

// Record the geometry sent to the canvas without requiring a browser or a font.
const ctx = {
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
test("every station is on a mapped route and every service has drawable segments", () => {
  const hits = railway(ctx, 960, 700, home);
  assert.deepEqual(
    new Set(hits.lineHits.map((x) => x.l)),
    new Set(Object.keys(lines)),
  );
  const names = new Set([...Object.values(tracks), ...extra].flat());
  assert.deepEqual(names, new Set(Object.keys(S)));
  for (let n of names) assert.ok(stations3D[n].every(Number.isFinite), n);
  for (const { l, xy } of hits.lineHits) {
    assert.ok(xy.length >= 2, l);
    assert.ok(xy.flat().every(Number.isFinite), l);
  }
});
test("terrain height, tilt and yaw independently affect the map", () => {
  const { project } = camera(900, 700, home);
  const xy = project([100, 200, 0]);
  assert.ok(project([100, 200, 30])[1] < xy[1]);
  const top = camera(900, 700, { ...home, tilt: 0 }).project;
  assert.deepEqual(top([100, 200, 0]), top([100, 200, 30]));
  assert.notDeepEqual(
    camera(900, 700, { ...home, angle: 25 }).project([100, 200, 0]),
    xy,
  );
});
test("all stations can be centered for selection even in a dense city", () => {
  for (const [n, v] of Object.entries(stations3D)) {
    const c = fitView(366, 466, home, [n]);
    const [x, y] = camera(366, 466, c).project(v);
    assert.ok(Math.abs(x - 183) < 0.001 && Math.abs(y - 233) < 0.001, n);
  }
  const focus = "Pasar Seni";
  const hits = railway(ctx, 366, 466, fitView(366, 466, home, [focus]), {
    focus,
  });
  assert.equal(hitTest(hits, 183, 233).station, focus);
});
test("mobile labels, route hit targets and operator visibility", () => {
  const c = { ...home, angle: 12, tilt: 32 };
  const hits = railway(ctx, 366, 466, c);
  for (const n of ["KL Sentral", "Padang Besar", "JB Sentral", "Kota Bharu"]) {
    const label = hits.labels.find((v) => v.n === n);
    assert.ok(label, n);
    assert.equal(hitTest(hits, label.a + 5, label.b).station, n);
  }
  const hidden = railway(ctx, 366, 466, c, { hidden: ["EC"] });
  assert.ok(!hidden.lineHits.some((v) => v.l === "EC"));
  assert.ok(!hidden.stationHits.some((v) => v.n === "Kota Bharu"));
  const line = hits.lineHits.find((v) => v.l === "EC");
  const [a, b] = line.xy;
  assert.equal(
    hitTest(
      { lineHits: hits.lineHits, stationHits: [], labels: [] },
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
    ).line,
    "EC",
  );
});
test("Gombak marks the change from solid to dashed ECRL, and Skypark stays dashed", () => {
  const { lineHits } = railway(ctx, 960, 700, home);
  const [first, second] = lineHits.filter((x) => x.l === "EC");
  assert.ok(!first.dashed && second.dashed);
  assert.deepEqual(first.xy.at(-1), second.xy[0]);
  assert.deepEqual(
    second.xy[0],
    camera(960, 700, home).project(stations3D["Terminal Bersepadu Gombak"]),
  );
  assert.ok(lineHits.find((x) => x.l === "SK").dashed);
});
test("a multi-operator journey fits the peninsula and has arrival labels", () => {
  const journey = plan("Kota Bharu", UTP, "2027-01-02", "06:00").find(
    (j) =>
      j.path.some((p) => p.l === "ETS") && j.path.some((p) => p.l === "EC"),
  );
  assert.ok(journey);
  const names = journey.path.flatMap((p) => legPath(p));
  for (const [w, h] of [
    [366, 466],
    [960, 570],
  ]) {
    const c = fitView(w, h, home, names);
    const { project } = camera(w, h, c);
    for (let n of names) {
      const [x, y] = project(stations3D[n]);
      assert.ok(x > 0 && x < w && y > 0 && y < h, n);
    }
    const hits = railway(ctx, w, h, c, {
      journey,
      highlight: journey.path.map((p) => p.l),
    });
    assert.ok(hits.labels.some((l) => /\d\d:\d\d/.test(l.text)));
  }
});
test("turning an enlarged map preserves its centre", () => {
  const [w, h] = [860, 520];
  const c = { ...home, k: 32, x: -1800, y: 2600 };
  const turned = turnView(w, h, c, 35, 45);
  const restored = turnView(w, h, turned, home.angle, home.tilt);
  assert.ok(Math.abs(c.x - restored.x) < 1e-6);
  assert.ok(Math.abs(c.y - restored.y) < 1e-6);
  assert.equal(turned.k, c.k);
});
