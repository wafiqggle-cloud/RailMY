import test from "node:test";
import assert from "node:assert/strict";
import { watchJourneyGps } from "./journeyGps.js";
import {
  camera,
  drawFix,
  fitView,
  followFix,
  home,
  stations3D,
} from "./terrain.js";
import { S, plan, UTP } from "./engine.js";
import { journeyMap } from "./tripMap.js";

test("Journey GPS uses the actual terrain projection in 3D and 2D and recentres without losing zoom", () => {
  const w = 309,
    h = 295;
  for (const tilt of [0, 32, 60]) {
    let c = { ...home, tilt, angle: 42 };
    for (const name of ["Kota Bharu", "Bentong", "KL Sentral"]) {
      const fix = { coords: S[name].xy, accuracy: 80 };
      let dot, ring;
      const ctx = {
        beginPath() {},
        save() {},
        restore() {},
        fill() {},
        arc(x, y) {
          dot = [x, y];
        },
        ellipse(x, y, rx, ry) {
          ring = [x, y, rx, ry];
        },
      };
      drawFix(ctx, w, h, c, fix);
      assert.deepEqual(dot, camera(w, h, c).project(stations3D[name]));
      const before = c.k;
      c = followFix(w, h, c, fix, name === "Kota Bharu");
      if (name !== "Kota Bharu") assert.equal(c.k, before);
      drawFix(ctx, w, h, c, fix);
      assert.ok(
        Math.abs(dot[0] - w / 2) < 1e-6 && Math.abs(dot[1] - h / 2) < 1e-6,
      );
      assert.deepEqual(ring.slice(0, 2), dot);
      assert.ok(ring[2] >= ring[3] && ring[3] > 0);
    }
  }
});

test("Journey map leaves room for compact controls and keeps the selected rail journey in view", () => {
  for (const [from, to] of [
    ["Kota Bharu", UTP],
    ["KL Sentral", "KLIA T1"],
  ]) {
    const journey = plan(from, to, "2027-01-02", "06:00")[0];
    const { bounds } = journeyMap(journey, from, to);
    for (const [w, h] of [
      [254, 245],
      [317, 380],
      [415, 420],
    ]) {
      const c = fitView(w, h, { ...home, tilt: 32, angle: 12 }, bounds, true);
      const { project } = camera(w, h, c);
      for (const n of bounds.filter((x) => stations3D[x])) {
        const [x, y] = project(stations3D[n]);
        assert.ok(
          x >= 9 && x <= w - 9 && y >= 58 && y <= h - 25,
          [n, x, y, w, h].join(" "),
        );
      }
    }
  }
});

test("GPS expires, pauses while hidden, and ignores late readings after close or permission denial", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 100000 });
  const events = new EventTarget(),
    watches = [],
    cleared = [],
    fixes = [],
    messages = [];
  const geo = {
    watchPosition(success, error) {
      return watches.push({ success, error }) - 1;
    },
    clearWatch(id) {
      cleared.push(id);
    },
  };
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: geo,
  });
  globalThis.document = events;
  t.after(() => {
    delete navigator.geolocation;
    delete globalThis.document;
  });
  const close = watchJourneyGps(
    (f) => fixes.push(f),
    (m) => messages.push(m),
  );
  const reading = () => ({
    timestamp: Date.now(),
    coords: { latitude: 3.14, longitude: 101.68, accuracy: 23 },
  });
  watches[0].success(reading());
  assert.deepEqual(fixes.at(-1).coords, [3.14, 101.68]);
  t.mock.timers.tick(30000);
  assert.equal(fixes.at(-1), null);
  assert.match(messages.at(-1), /stale/);
  events.hidden = true;
  events.dispatchEvent(new Event("visibilitychange"));
  watches[0].success(reading());
  assert.equal(fixes.at(-1), null);
  events.hidden = false;
  events.dispatchEvent(new Event("visibilitychange"));
  watches[1].success(reading());
  assert.equal(fixes.at(-1).accuracy, 23);
  watches[1].error({ code: 1 });
  assert.equal(fixes.at(-1), null);
  assert.match(messages.at(-1), /denied/);
  watches[1].success(reading());
  assert.equal(fixes.at(-1), null);
  close();
  watches[1].success(reading());
  assert.equal(fixes.at(-1), null);
  assert.deepEqual(cleared, [0, 1]);
});
