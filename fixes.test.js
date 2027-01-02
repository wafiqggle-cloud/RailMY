import { test } from "node:test";
import assert from "node:assert/strict";
import bindings from "gtfs-realtime-bindings";
import { decode, freshness } from "./live.js";
import { S, plan, upcoming } from "./engine.js";
import { departuresResponse } from "./widget-api.js";
import { stationSearch, validTrip, validPlace } from "./stationSearch.js";
import { progress } from "./companion.js";

test("Exact station names beat longer prefixes, and codes and aliases work offline", () => {
  for (const name of Object.keys(S)) assert.equal(stationSearch(name)[0], name);
  for (const [key, station] of [
    ["KJ 15", "KL Sentral"],
    ["19100", "KL Sentral"],
    ["TRX", "Tun Razak Exchange"],
    ["KLIA2", "KLIA T2"],
    ["gombak ecrl", "Terminal Bersepadu Gombak"],
  ])
    assert.equal(stationSearch(key)[0], station);
  assert.deepEqual(stationSearch("!!!"), []);
});
test("Unopened stops remain searchable but unavailable as endpoints", () => {
  for (const n of Object.keys(S).filter((k) => S[k].future)) {
    assert.equal(stationSearch(n)[0], n);
    assert.deepEqual(plan(n, "KL Sentral", "2027-01-02", "08:00"), []);
    assert.deepEqual(plan("KL Sentral", n, "2027-01-02", "08:00"), []);
  }
});
test("Only usable saved locations and complete pairs are restored", () => {
  assert(validTrip("KLCC|KL Sentral"));
  for (const pair of [
    "KLCC",
    "KLCC|KLCC",
    null,
    "missing|KLCC",
    "constructor|KLCC",
    "KLCC|KL Sentral|Ipoh",
  ])
    assert(!validTrip(pair));
  assert(validPlace("Test location", [3, 101]));
  assert(!validPlace("KLCC", [3, 101]));
  assert(!validPlace("Unknown", [null, 101]));
  assert(!validPlace("__proto__", [3, 101]));
});
test("Calendar-day board shows a previous service's night train once, on its boarding date", () => {
  const ep = (date) =>
    upcoming("Alor Setar", date, "00:00").filter(({ t }) => t.id === "EP9234");
  assert.equal(ep("2027-01-01").length, 0);
  const rows = ep("2027-01-02");
  assert.equal(rows.length, 1);
  const [{ d, t, day, i }] = rows;
  assert.equal(d, 20);
  assert.equal(t.calls[i + 1][1] + 1440 * day, 41);
  assert(
    !upcoming("Alor Setar", "2027-01-02", "00:21").some(
      (r) => r.t.id === "EP9234",
    ),
  );
  assert.equal(ep("2027-01-06")[0].estimated, false);
  assert.equal(ep("2027-01-07")[0].estimated, true);
});
test("API represents night departures in the right timezone and excludes later dates", async () => {
  const data = await departuresResponse(
    "https://example.org/api/v1/departures?station=Alor%20Setar&date=2027-01-02&time=00:00",
  ).json();
  const trip = data.departures.find((r) => r.train === "EP9234");
  assert.equal(trip.departure, "2027-01-01T16:20:00.000Z");
  assert.equal(trip.status, "SCHEDULED");
});
test("Missing GTFS information is unavailable, explicit zero values remain valid", () => {
  const message = bindings.transit_realtime.FeedMessage;
  const vehicles = [
    {},
    { occupancyStatus: 0, currentStatus: 0, trip: { directionId: 0 } },
    { occupancyStatus: 1 },
  ];
  const entity = vehicles.map((extra, i) => ({
    id: String(i),
    vehicle: {
      timestamp: 1000,
      vehicle: { id: String(i) },
      position: { latitude: 3, longitude: 101 },
      ...extra,
    },
  }));
  const rows = decode(
    message.encode({ header: { gtfsRealtimeVersion: "2.0" }, entity }).finish(),
    1000000,
  );
  assert.equal(rows[0].occupancy, null);
  assert.equal(rows[0].stopStatus, null);
  assert.equal(rows[0].direction, null);
  assert.equal(rows[1].occupancy, 0);
  assert.equal(rows[1].direction, 0);
  assert.equal(rows[1].stopStatus, 0);
  assert.equal(rows[2].occupancy, 1);
  assert.equal(freshness("unknown"), "UNAVAILABLE");
});
test("Invalid coordinates or missing accuracy never confirm a stop", () => {
  const tracking = {
    status: "active",
    index: -1,
    date: "2027-01-02",
    journey: {
      path: [{ stops: ["KL Sentral", "KLCC"], dep: 600, arr: 615 }],
      finish: {},
    },
  };
  for (const [coords, accuracy] of [
    [[NaN, 101], 10],
    [[], 20],
    [S["KL Sentral"].xy, null],
    [S["KL Sentral"].xy, -1],
  ])
    assert.equal(progress(tracking, coords, accuracy), tracking);
});
