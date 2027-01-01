import { test } from "node:test";
import assert from "node:assert/strict";
import {
  camera,
  zoomAt,
  home,
  fitView,
  turnView,
  stations3D,
  resizeView,
} from "./terrain.js";
import { coverage, tileBounds, streetLayer, source } from "./streets.js";
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " ≠ " + b);
const w = 740,
  h = 510;
const centre = fitView(w, h, home, ["KL Sentral"]);

test("street zoom keeps the location under a wheel or pinch gesture fixed", () => {
  for (const angle of [-10, 0, 90, 180]) {
    const c = turnView(w, h, centre, angle, 57);
    for (const [x, y] of [
      [125, 101],
      [360, 200],
      [500, 360],
    ]) {
      const point = camera(w, h, c).unproject(x, y);
      const zoom = zoomAt(w, h, c, 1.7, x, y);
      const [a, b] = camera(w, h, zoom).project(point);
      near(a, x);
      near(b, y);
    }
  }
});
test("zooming at a station preserves its position as terrain levels out", () => {
  const station = stations3D["KL Sentral"];
  const [x, y] = camera(w, h, home).project(station);
  const zoom = zoomAt(w, h, home, 100, x, y);
  const [a, b] = camera(w, h, zoom).project(station);
  near(a, x);
  near(b, y);
});
test("close views use z14 street geometry and cover all rotated viewport corners", () => {
  for (const angle of [-10, 37, 100]) {
    const c = turnView(w, h, centre, angle, 50);
    const cam = camera(w, h, c);
    const tiles = coverage(w, h, cam);
    assert.ok(tiles.find((t) => t.key === "14/12819/8049"));
    assert.ok(tiles.every((t) => t.z === 14));
    for (const [x, y] of [
      [0, 0],
      [w, 0],
      [0, h],
      [w, h],
      [w / 2, h / 2],
    ]) {
      const [i, j] = cam.unproject(x, y);
      assert.ok(
        tiles
          .map(tileBounds)
          .some(([a, b, c, d]) => i >= a && i <= c && j >= b && j <= d),
      );
    }
  }
});
test("street detail survives resize and station focus offers equivalent scale on mobile", () => {
  const c = resizeView({ w, h, c: centre }, 366, 460, home);
  const mobile = camera(366, 460, c);
  const [x, y] = mobile.project(stations3D["KL Sentral"]);
  near(x, 183);
  near(y, 230);
  near(mobile.u, camera(w, h, centre).u);
  near(mobile.u, camera(366, 460, fitView(366, 460, home, ["KL Sentral"])).u);
});
test("street requests use the published tile template, cache visible tiles and support retry", async (t) => {
  let requests = [],
    status;
  const layer = streetLayer(
    () => {},
    (value) => (status = value),
  );
  t.after(() => layer.dispose());
  t.mock.method(globalThis, "fetch", async (url) => {
    requests.push(url);
    if (requests.length === 1) return new Response(null, { status: 503 });
    if (url === source)
      return Response.json({ tiles: [source + "/test/{z}/{x}/{y}.pbf"] });
    return new Response(new Uint8Array());
  });
  const ctx = {
    save() {},
    restore() {},
    transform() {},
    beginPath() {},
    rect() {},
    clip() {},
    fillRect() {},
  };
  const render = (c) => layer.draw(ctx, w, h, camera(w, h, c), c);
  render(home);
  assert.equal(requests.length, 0);
  render(centre);
  const pause = () => new Promise((resolve) => setTimeout(resolve, 240));
  await pause();
  assert.equal(status, "error");
  layer.retry();
  render(centre);
  await pause();
  assert.equal(status, "ready");
  assert.ok(requests.includes(source + "/test/14/12819/8049.pbf"));
  const count = requests.length;
  render(centre);
  render(home);
  render(centre);
  await pause();
  assert.equal(requests.length, count);
});
