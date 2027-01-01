import { test } from "node:test";
import assert from "node:assert/strict";
import {
  plan,
  UTP,
  T,
  R,
  S,
  links,
  upcoming,
  filters,
  compare,
} from "./engine.js";
import { kl, national, tracks } from "./locations.js";
import bindings from "gtfs-realtime-bindings";
import { decode } from "./live.js";
const date = "2027-01-02";
test("station, map and timetable integrity", () => {
  for (const [n, s] of Object.entries(S)) {
    assert(kl[n] || national[n], n);
    assert(s.xy.every(Number.isFinite));
    for (const l of s.lines) assert(tracks[l], l);
  }
  for (const [a, b] of links) assert(S[a] && S[b]);
  for (const t of T) {
    let last = -1;
    for (let [n, a, d] of t.calls) {
      assert(!S[n].future && S[n].lines.includes(t.l), n);
      assert(a >= last && d >= a, t.id);
      last = d;
    }
  }
});
test("published ETS train counts, classes and stopping patterns", () => {
  const ets = T.filter((t) => t.l === "ETS");
  assert.equal(ets.length, 58);
  assert.equal(
    Object.values(S).filter((s) => s.lines.includes("ETS")).length,
    46,
  );
  const train = ets.find((t) => t.id === "EP9120");
  assert.deepEqual(
    train.calls.find((c) => c[0] === "Batu Gajah"),
    ["Batu Gajah", 549, 549],
  );
  assert(!train.calls.some((c) => c[0] === "Rawang"));
  assert.equal(ets.filter((t) => t.days === "567").length, 8);
  assert(
    !upcoming("KL Sentral", "2027-01-04", "00:00").some(
      ({ t }) => t.days === "567",
    ),
  );
  assert(
    !plan("KL Sentral", "Ipoh", date, "06:00", [], "Business").some((j) =>
      j.path.some((p) => p.id.startsWith("EG")),
    ),
  );
});
test("ECRL published express and transit, no extension routing", () => {
  assert.equal(T.filter((t) => t.l === "EC").length, 16);
  assert.equal(R.EC.filter((n) => !S[n].future).length, 16);
  assert.deepEqual(
    T.find((t) => t.id === "ME31").calls.map((c) => c[0]),
    ["Kota Bharu", "Kuala Terengganu", "KotaSAS", "Terminal Bersepadu Gombak"],
  );
  for (const n of R.EC.slice(16))
    assert.equal(plan(n, "KL Sentral", date, "06:00").length, 0);
});
test("UTP alternatives and verified segments", () => {
  let results = plan("Kota Bharu", UTP, date, "06:00");
  let j = results.find(
    (j) => j.path[1].to === "KL Sentral" && j.path.length === 3,
  );
  assert.deepEqual(
    j.path.map((p) => p.l),
    ["EC", "KJ", "ETS"],
  );
  assert.equal(j.path[0].id, "ME31");
  assert.equal(j.path[2].id, "EP9132");
  assert.equal(j.finish.n, "Batu Gajah");
  assert.equal(j.finish.mode, "Road");
  assert(j.path[1].estimate);
  assert.equal(j.fare, null);
  assert(results.some((j) => j.path[1].to === "Pasar Seni"));
  assert.equal(plan("Kota Bharu", UTP, date, "06:00", ["EC"]).length, 0);
});
test("walk-only and holiday exceptions", () => {
  assert.equal(plan("Muzium Negara", "KL Sentral", date, "09:00")[0].walk, 12);
  assert(
    upcoming("Batu Caves", "2027-01-01", "06:00").some(
      ({ t }) => t.service === "komuter_weekend_jan27",
    ),
  );
  assert.equal(plan("KL Sentral", "KLIA T1", date, "08:00")[0].fare, 65);
});
for (let pair of [
  ["Padang Besar", "JB Sentral"],
  ["Ipoh", "KLCC"],
  ["Batu Caves", "KLIA T2"],
  ["Gombak", "Batu Gajah"],
  ["Butterworth", "Kajang"],
  ["Gemas", "KLCC"],
  ["Tumpat", "KL Sentral"],
  ["Woodlands CIQ", "Kluang"],
  ["Kulai", "Woodlands CIQ"],
  ["Putrajaya Sentral", "KLIA T1"],
  ["Sunway Lagoon", "KLCC"],
  ["Kajang", "Ampang"],
  ["Titiwangsa", "Kuala Terengganu"],
  ["Kota Bharu", "KLIA T2"],
  ["KLIA T1", "Ipoh"],
  ["Gombak", "Kota Bharu"],
  ["Muzium Negara", "Seremban"],
  ["Johan Setia", "KLCC"],
  ["Subang Jaya", "Gemas"],
  ["Kampung Batu", "Bandar Utama"],
  ["KL Sentral", "Kota Bharu"],
]) {
  test(pair.join(" to "), () => {
    const r = plan(...pair, date, "05:00");
    assert(r.length);
    for (const f of filters) assert([...r].sort((x, y) => compare(x, y, f))[0]);
    for (const j of r) {
      for (const [i, p] of j.path.entries()) {
        assert(p.arr > p.dep);
        if (i) {
          const prev = j.path[i - 1];
          assert(p.dep - prev.arr >= p.buffer + p.walk);
          assert(
            p.from === prev.to ||
              links.some(
                ([a, b]) =>
                  (a === p.from && b === prev.to) ||
                  (b === p.from && a === prev.to),
              ),
          );
        }
        assert(
          T.some(
            (t) =>
              t.l === p.l &&
              t.id === p.id &&
              p.stops.every((n) => t.calls.some((c) => c[0] === n)),
          ),
        );
      }
    }
  });
}
test("expired positions never shown", () => {
  const feed = bindings.transit_realtime.FeedMessage;
  const sample = feed
    .encode({
      header: { gtfsRealtimeVersion: "2.0" },
      entity: [
        {
          id: "1",
          vehicle: {
            timestamp: 1000,
            trip: { tripId: "example" },
            position: { latitude: 3, longitude: 101 },
          },
        },
      ],
    })
    .finish();
  assert.equal(decode(sample, 1010000).length, 1);
  assert.equal(decode(sample, 1210000).length, 0);
});
