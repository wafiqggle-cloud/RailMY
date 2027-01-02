import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, compare, valueAlternative, fare } from "./engine.js";
import { journeyTickets } from "./tickets.js";
import { journeyMap } from "./tripMap.js";
import { stationSearch } from "./stationSearch.js";

const day = "2027-01-02";
const best = (options, filter) =>
  [...options].sort((a, b) => compare(a, b, filter))[0];

test("tourist names work in both languages", () => {
  for (const [q, place] of [
    ["menara berkembar petronas", "Petronas Twin Towers"],
    ["Twin towers", "Petronas Twin Towers"],
    ["pavilion kl", "Pavilion Kuala Lumpur"],
    ["kuil batu caves", "Batu Caves Temple"],
  ])
    assert.equal(stationSearch(q)[0], place);
});
test("walk to nearby sights in either direction without extra trains or fares", () => {
  for (const [station, place] of [
    ["KLCC", "Petronas Twin Towers"],
    ["Bukit Bintang", "Pavilion Kuala Lumpur"],
    ["Batu Caves", "Batu Caves Temple"],
  ]) {
    for (const [a, b] of [
      [station, place],
      [place, station],
    ]) {
      const [j] = plan(a, b, day, "08:00");
      assert.equal(j.path.length, 0);
      assert.equal(j.fare, 0);
      assert.equal(j.tickets, 0);
      assert(j.walk > 0 && j.end === 480 + j.walk);
      assert.deepEqual(journeyMap(j, a, b).connections, [[a, b]]);
    }
  }
});
test("airport trade-offs use two paid journeys and a later train in both directions", () => {
  for (const pair of [
    ["KL Sentral", "KLIA T1"],
    ["KLIA T2", "KL Sentral"],
  ]) {
    const choices = plan(...pair, day, "08:00");
    const fast = best(choices, "Earliest arrival");
    const low = best(choices, "Low fare");
    assert.equal(fast, choices[0]);
    assert.equal(fast.fare, 65);
    assert.equal(low.fare, 27.4);
    assert.equal(valueAlternative(fast, choices), low);
    assert.equal(valueAlternative(low, choices), fast);
    assert.equal(low.path[0].to, "Salak Tinggi");
    assert.deepEqual(
      low.path.map(fare).sort((a, b) => a - b),
      [5.8, 21.6],
    );
    assert.equal(low.tickets, 2);
    assert.equal(journeyTickets(low.path, day, "Any").length, 2);
    const [one, two] = low.path;
    assert(
      two.reboard && two.dep - one.arr >= two.headway && two.wait >= two.buffer,
    );
    assert(low.end > fast.end && low.end <= fast.end + 60);
  }
});
test("mixed fares compare the ERL segment without quoting a full fare", () => {
  for (const pair of [
    ["KLIA T1", "KLCC"],
    ["KLCC", "KLIA T1"],
  ]) {
    const choices = plan(...pair, day, "08:00");
    const j = best(choices, "Low fare");
    assert.equal(j.fare, null);
    assert.equal(j.erlFare, 11.5);
    assert.equal(j.unpriced, "Rapid KL");
    assert(j.path.some((p) => p.from === "Putrajaya Sentral"));
    assert.equal(valueAlternative(choices[0], choices), j);
  }
});
test("low fare avoids the overnight wait while full price sort stays available", () => {
  const choices = plan("KL Sentral", "KLIA T1", day, "23:35");
  const low = best(choices, "Low fare");
  const cheap = best(choices, "Cheapest");
  assert(low.end + 60 < cheap.end);
  assert(low.fare > cheap.fare);
  assert.equal(valueAlternative(low, choices), null);
  assert(
    choices.every((j) =>
      j.path.every((p) => !p.reboard || p.walk + p.wait <= 60),
    ),
  );
});
test("unpriced journeys fall back to earliest arrival and respect line exclusions", () => {
  const choices = plan("KL Sentral", "Batu Caves Temple", day, "08:00");
  assert.equal(best(choices, "Low fare"), best(choices, "Earliest arrival"));
  assert.equal(valueAlternative(choices[0], choices), null);
  assert(
    plan("KL Sentral", "KLIA T1", day, "08:00", ["ERL"]).every(
      (j) => !j.path.some((p) => p.reboard),
    ),
  );
});
test("balanced mode accepts a short delay for a verified saving", () => {
  const choices = plan("KLIA T1", "KL Sentral", day, "23:00");
  const fast = best(choices, "Earliest arrival");
  assert(choices[0].fare < fast.fare && choices[0].end > fast.end);
});
