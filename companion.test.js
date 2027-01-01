import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  beginJourney,
  calendarFile,
  historyCsv,
  mytInstant,
  nearestStations,
  plusActive,
  progress,
  startTrial,
  trialMs,
  widgetSnapshot,
} from "./companion.js";
import { departuresResponse } from "./widget-api.js";
import { freshness } from "./live.js";
const date = "2027-01-02";
const trip = {
  start: 390,
  end: 419,
  finish: {},
  path: [{ dep: 390, arr: 419, stops: ["KL Sentral", "KLIA T1"] }],
};
test("location search uses real positions and returns an operational nearest station", () => {
  assert.equal(nearestStations([3.134167, 101.686111])[0].name, "KL Sentral");
});
test("tracking requires an active trip, accurate GPS and the next expected call", () => {
  let tracking = beginJourney(trip, date, "KL Sentral", "KLIA T1", 0);
  assert.equal(progress(tracking, [3.134167, 101.686111], 125), tracking);
  assert.equal(progress(tracking, [0, 0], 10), tracking);
  tracking = progress(tracking, [3.134167, 101.686111], 10);
  assert.equal(widgetSnapshot(tracking).nextStation, "KLIA T1");
  assert.equal(advance({ ...tracking, status: "paused" }).index, 0);
  assert.equal(advance(tracking).status, "arrived");
  assert.equal(
    advance({ ...tracking, journey: { ...trip, finish: { mode: "Road" } } })
      .status,
    "active",
  );
});
test("sandbox trial expires without renewal, even for the yearly option", () => {
  const t = startTrial("yearly", 1000);
  assert.equal(t.ends, 1000 + trialMs);
  assert(plusActive(t, t.ends - 1));
  assert(!plusActive(t, t.ends));
  assert(!plusActive({ ...t, cancelled: true }, 1000));
});
test("freshness and calendar exports preserve report ages and Malaysia time", () => {
  assert.equal(freshness(1000, 181000), "LIVE");
  assert.equal(freshness(1000, 181001), "STALE");
  assert.equal(freshness(1000, 901001), "UNAVAILABLE");
  assert.equal(
    new Date(mytInstant(date, 1450)).toISOString(),
    "2027-01-02T16:10:00.000Z",
  );
  assert.match(calendarFile(trip, date, "A", "B"), /DTSTART:20270101T223000Z/);
  assert.match(
    historyCsv([{ date, from: "=A", distance: 2, minutes: 4 }]),
    /"'=A"/,
  );
});
test("widget departures reject invalid input and never relabel schedules as live", async () => {
  assert.equal(
    departuresResponse("https://railmy.example/?station=constructor").status,
    400,
  );
  assert.equal(
    departuresResponse("https://railmy.example/?station=Ipoh&date=2027-02-30")
      .status,
    400,
  );
  const result = await departuresResponse(
    "https://railmy.example/?station=Ipoh&date=2027-01-02&time=06:00",
  ).json();
  assert(result.departures.length);
  assert(
    result.departures.every((d) =>
      ["SCHEDULED", "ESTIMATED"].includes(d.status),
    ),
  );
});
