import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, plan, UTP } from "./engine.js";
import {
  malaysiaClock,
  departureWindow,
  leaveBy,
  journeyTime,
  transferAdvice,
} from "./journeyTime.js";

const date = "2027-01-02";
const search = (from, to, at = "08:22", hidden = [], service = "Any") =>
  plan(from, to, date, at, hidden, "Any", service, "Earliest arrival");

test("Auto uses Malaysia time and rounds up across midnight", () => {
  const ts = Date.parse("2027-01-02T15:59:10Z");
  assert.deepEqual(malaysiaClock(ts), { date, time: "23:59" });
  assert.deepEqual(departureWindow("", "", ts), {
    date: "2027-01-03",
    time: "00:00",
  });
  assert.equal(journeyTime(1440 + 15, date), "00:15 · 3 Jan");
});
test("manual search respects later times and dates, rolls past choices to now", () => {
  const ts = Date.parse("2027-01-02T00:22:10Z");
  assert.deepEqual(departureWindow(date, "08:22", ts), {
    date,
    time: "08:23",
    adjusted: true,
  });
  assert.deepEqual(departureWindow(date, "10:30", ts), { date, time: "10:30" });
  assert.deepEqual(departureWindow("2027-01-04", "", ts), {
    date: "2027-01-04",
    time: "00:00",
  });
  assert.deepEqual(departureWindow("", "", ts - 10000), {
    date,
    time: "08:22",
  });
});
test("choose earliest arrival and prefer less walking, fewer changes, then a later start on ties", () => {
  const j = { end: 600, start: 520, walk: 2, transfers: 1 };
  for (const other of [
    { end: 601, transfers: 0 },
    { walk: 3 },
    { transfers: 2 },
    { start: 500 },
  ]) {
    assert(compare(j, { ...j, ...other }, "Earliest arrival") < 0);
  }
  assert(compare(j, { ...j, start: 550, end: 601 }, "Fastest") > 0);
});
test("KLCC feeder departs later without losing the earliest ECRL connection", () => {
  const options = search("KLCC", "Kota Bharu");
  const j = options[0],
    [lrt, ec] = j.path;
  assert.equal(ec.id, "M36");
  assert.equal(ec.dep, 795);
  assert.equal(j.end, 1095);
  assert.equal(leaveBy(j), 711);
  assert(lrt.estimate);
  assert.equal(ec.wait, ec.buffer + lrt.headway);
  assert.equal(ec.dep - lrt.arr, ec.walk + ec.wait);
  assert.equal(transferAdvice(j, options), null);
  assert.equal(search("KLCC", "Kota Bharu", "08:22", ["EC"]).length, 0);
});
test("evening search offers a feasible next-day alternative to a long layover", () => {
  const options = search("KLCC", "Kota Bharu", "19:30");
  const j = options[0];
  assert.equal(j.end, 1440 + 660);
  const { transfer, alternative } = transferAdvice(j, options);
  assert(transfer.wait > 300);
  assert(leaveBy(alternative) > 1440);
  assert(alternative.end > j.end);
  assert(alternative.path[1].wait < 60);
  assert.equal(transferAdvice(alternative, options), null);
  assert(
    search("KLCC", "Kota Bharu", "21:00", [], "Express").every(
      (j) => j.path.at(-1).kind === "Express",
    ),
  );
});
test("a fixed departure includes station check-in and a walk-only trip starts immediately", () => {
  const [j] = search("KL Sentral", "Ipoh");
  assert.equal(j.path[0].l, "ETS");
  assert.equal(leaveBy(j), j.path[0].dep - 20);
  const [walk] = search("KL Sentral", "Muzium Negara");
  assert.equal(leaveBy(walk), 502);
  assert.equal(walk.path.length, 0);
});
for (const [from, to, at] of [
  ["KLCC", "Kota Bharu", "08:22"],
  ["KLCC", "Kota Bharu", "23:59"],
  ["Kota Bharu", UTP, "06:00"],
  [UTP, "Kota Bharu", "06:00"],
  ["KLCC", "KLIA T1", "08:22"],
  ["Kajang", "Butterworth", "08:22"],
  ["KL Sentral", "JB Sentral", "10:00"],
]) {
  test(`earliest arrival preserves transfer margins for ${from} to ${to} at ${at}`, () => {
    const options = search(from, to, at);
    assert(options.length);
    const [h, m] = at.split(":").map(Number),
      begin = h * 60 + m;
    for (const j of options) {
      assert(j.end >= options[0].end);
      assert(leaveBy(j) >= begin);
      assert(
        j.path[0].dep >=
          leaveBy(j) + j.access.m + j.path[0].walk + j.path[0].buffer,
      );
      let previous = begin + j.access.m;
      for (const leg of j.path) {
        assert.equal(leg.wait, leg.dep - previous - leg.walk);
        assert(leg.wait >= leg.buffer);
        assert(leg.arr >= leg.dep);
        previous = leg.arr;
      }
      assert.equal(previous + j.finish.m, j.end);
    }
  });
}
