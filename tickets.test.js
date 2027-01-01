import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, T, UTP, operator } from "./engine.js";
import { journeyTickets, combinedBooking, salesNotice } from "./tickets.js";

const date = "2027-01-08";
const route = (a, b) => plan(a, b, date, "06:00");
const tickets = (j, seat = "Any") => journeyTickets(j.path, date, seat);
const sample = (l) => {
  const t = T.find((t) => t.l === l);
  return {
    l,
    id: t.id,
    from: t.calls[0][0],
    to: t.calls.at(-1)[0],
    dep: t.calls[0][2],
    kind: t.kind,
  };
};

test("Each passenger line has a ticket action or station guidance, without itinerary query parameters", () => {
  for (const l of new Set(T.map((t) => t.l))) {
    const [ticket] = journeyTickets([sample(l)], date, "Any");
    assert.ok(ticket.hint && ticket.service, l);
    assert.doesNotMatch(ticket.text + ticket.hint, /undefined|null/);
    if (operator(l) === "Rapid KL") {
      assert(!ticket.href);
      assert.match(ticket.hint, /station|BRT/);
      continue;
    }
    const url = new URL(ticket.href);
    assert.equal(url.protocol, "https:");
    assert.equal(url.search, "");
    assert(
      [
        "www.kliaekspres.com",
        "online.ktmb.com.my",
        "ticket.ecrl.com.my",
      ].includes(url.hostname),
    );
  }
  assert.deepEqual(journeyTickets([], date, "Any"), []);
});
test("Ticket tabs match the selected mixed trip and its declared ticket count", () => {
  const j = route("Kota Bharu", UTP)[0];
  const ts = tickets(j, "Business");
  assert.equal(ts.length, j.tickets);
  assert.deepEqual(
    ts.map((t) => t.label),
    ["ECRL", "Rapid KL", "ETS"],
  );
  assert.equal(ts[2].seatLabel, "Business");
  assert.equal(ts[2].to, "Batu Gajah");
  assert.match(ts[2].service, /Platinum EP/);
  assert(!ts[2].text.includes("Kota Bharu"));
});
test("Rapid KL through tickets combine stations and respect a separate gate", () => {
  const j = route("Gombak", "Kajang")[0];
  assert.equal(j.path.length, 2);
  const [t] = tickets(j);
  assert.equal(tickets(j).length, 1);
  assert.equal(t.to, "Kajang");
  assert.equal(t.from, "Gombak");
  assert.match(t.service, /Kelana Jaya.*Kajang/);
  const separate = [j.path[0], { ...j.path[1], type: "Separate gates" }];
  assert.equal(journeyTickets(separate, date, "Any").length, 2);
});
test("KLIA services include the correct airport portal station, date and service-specific fare guide", () => {
  const j = route("Putrajaya Sentral", "KLIA T1")[0];
  const [t] = tickets(j);
  assert.equal(t.from, "Putrajaya & Cyberjaya");
  assert.equal(t.service, "KLIA Transit");
  assert.match(t.when, /estimated/);
  assert.match(t.fares, /klia-transit\/$/);
  const [e] = tickets(route("KL Sentral", "KLIA T2")[0]);
  assert.equal(e.to, "KLIA T2");
  assert.match(e.fares, /klia-ekspres\/$/);
  assert.equal(t.href, e.href);
  assert(!t.seatLabel);
});
test("Confirmed bundle stations in both directions without promising all ETS tickets", () => {
  for (const pair of [
    ["Ipoh", "KLIA T1"],
    ["KLIA T2", "Ipoh"],
  ]) {
    const list = route(...pair);
    for (const j of list.slice(0, 2)) {
      assert.match(combinedBooking(j.path), /interrail-tickets-for-erl-ktmb/);
      assert.equal(j.tickets, 2);
    }
  }
  assert.equal(combinedBooking(route("JB Sentral", "KLIA T2")[0].path), null);
  assert.equal(combinedBooking(route("KL Sentral", "KLIA T1")[0].path), null);
});
test("KITS categories for KTM districts, Intercity, Tebrau and ETS Gold", () => {
  for (const [l, area] of Object.entries({
    BC: "Klang Valley",
    PK: "Klang Valley",
    IP: "Utara",
    PB: "Utara",
    SS: "Selatan",
    PG: "Selatan",
  })) {
    const [t] = journeyTickets([sample(l)], date, "Business");
    assert(t.hint.includes(area));
    assert(!t.seatLabel);
  }
  for (const l of ["SH", "ERT"])
    assert.match(
      journeyTickets([sample(l)], date, "Any")[0].action,
      /Intercity/,
    );
  assert.equal(
    tickets(route("JB Sentral", "Woodlands CIQ")[0])[0].href,
    "https://online.ktmb.com.my/Home/Shuttle",
  );
  const [gold] = journeyTickets([sample("ETS")], date, "Any");
  assert.match(gold.service, /Gold EG/);
  assert.equal(gold.seatLabel, "Standard");
});
test("KTM departures use boarding date and exclude ECRL cut-off", () => {
  const leg = sample("ERT");
  leg.dep += 1440;
  const [t] = journeyTickets([leg], date, "Any");
  assert.match(t.departure, /^2027-01-09T/);
  assert.equal(
    salesNotice(t.departure, Date.parse(t.departure) - 600000, t.line),
    "",
  );
});
