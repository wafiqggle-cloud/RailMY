import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, T, UTP } from "./engine.js";
import { expressStops, journeyMap, mainStop } from "./tripMap.js";
import { railway, camera, home, fitView, stations3D } from "./terrain.js";

const date = "2027-01-02";
const express = (from, to) =>
  plan(from, to, date, "06:00", [], "Any", "Express");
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
function draw(journey, from, to) {
  const trip = journeyMap(journey, from, to);
  const w = 900,
    h = 540,
    c = fitView(w, h, home, trip.bounds);
  const hits = railway(ctx, w, h, c, {
    journey,
    from,
    to,
    highlight: journey.path.map((p) => p.l),
  });
  return { hits, trip, project: camera(w, h, c).project };
}
test("the four published ECRL Express trains call only at Express stops", () => {
  const trains = T.filter((t) => t.l === "EC" && t.kind === "Express");
  assert.deepEqual(trains.map((t) => t.id).sort(), [
    "ME31",
    "ME32",
    "ME37",
    "ME38",
  ]);
  assert.equal(expressStops.size, 4);
  for (const t of trains)
    assert.deepEqual(new Set(t.calls.map((c) => c[0])), expressStops);
  assert.equal(express("Pasir Puteh", "KotaSAS").length, 0);
  const transit = plan(
    "Pasir Puteh",
    "KotaSAS",
    date,
    "06:00",
    [],
    "Any",
    "Transit",
  );
  assert.ok(transit.length);
  assert.ok(transit.every((j) => j.path[0].kind === "Transit"));
  assert.equal(mainStop("Pasir Puteh"), false);
  assert.ok(
    express("Kota Bharu", "KotaSAS").every((j) => j.path[0].kind === "Express"),
  );
});
test("the map clips an Express segment in both directions and never marks skipped stops", () => {
  for (const [from, to, visible] of [
    ["Kota Bharu", "KotaSAS", ["Kota Bharu", "Kuala Terengganu", "KotaSAS"]],
    [
      "Terminal Bersepadu Gombak",
      "Kuala Terengganu",
      ["Terminal Bersepadu Gombak", "KotaSAS", "Kuala Terengganu"],
    ],
  ]) {
    const j = express(from, to)[0];
    const { hits, project } = draw(j, from, to);
    assert.deepEqual(
      hits.lineHits.map((l) => l.l),
      ["EC"],
    );
    assert.deepEqual(hits.lineHits[0].xy[0], project(stations3D[from]));
    assert.deepEqual(hits.lineHits[0].xy.at(-1), project(stations3D[to]));
    assert.deepEqual(
      new Set(hits.stationHits.map((s) => s.n)),
      new Set(visible),
    );
  }
});
test("only the chosen legs and their connections lead to UTP", () => {
  const j = express("Kota Bharu", UTP)[0];
  const { hits, trip } = draw(j, "Kota Bharu", UTP);
  assert.deepEqual(
    hits.lineHits.map((l) => l.l),
    ["EC", "KJ", "ETS"],
  );
  assert.deepEqual(trip.connections.at(-1), ["Batu Gajah", UTP]);
  assert.ok(
    hits.labels.some((l) => l.n === UTP && l.text.startsWith("B · UTP")),
  );
  assert.ok(
    !hits.stationHits.some((s) =>
      ["Ipoh", "Padang Besar", "Kluang"].includes(s.n),
    ),
  );
});
test("a walk-only journey draws one connection without unrelated trains", () => {
  const from = "KL Sentral",
    to = "Muzium Negara";
  const { hits, trip } = draw(plan(from, to, date, "09:00")[0], from, to);
  assert.deepEqual(trip.connections, [[from, to]]);
  assert.equal(hits.lineHits.length, 0);
  assert.deepEqual(
    new Set(hits.stationHits.map((s) => s.n)),
    new Set([from, to]),
  );
});
test("a small station remains available as the destination", () => {
  const from = "Kota Bharu",
    to = "Pasir Puteh";
  const j = plan(from, to, date, "06:00")[0];
  assert.equal(j.path[0].kind, "Transit");
  const { hits } = draw(j, from, to);
  assert.ok(hits.stationHits.some((s) => s.n === to));
});
