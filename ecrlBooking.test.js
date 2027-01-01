import { test } from "node:test";
import assert from "node:assert/strict";
import { UTP, plan, T } from "./engine.js";
import { journeyTickets, salesNotice } from "./tickets.js";
const ecrlTickets = (path, date, seat) =>
  journeyTickets(path, date, seat).filter((ticket) => ticket.line === "EC");
const date = "2027-01-08";
const gombak = "Terminal Bersepadu Gombak";
test("mixed journey uses only ECRL boarding and alighting stops and actual departure", () => {
  const j = plan(
    "Kota Bharu",
    UTP,
    date,
    "06:00",
    [],
    "Business",
    "Express",
  )[0];
  assert(j.path.some((p) => p.l === "ETS"));
  const tickets = ecrlTickets(j.path, date, "Business");
  assert.equal(tickets.length, 1);
  const [ticket] = tickets;
  assert.equal(ticket.href, "https://ticket.ecrl.com.my/");
  assert.equal(
    ticket.text,
    "ECRL Express ME31\nKota Bharu → Terminal Bersepadu Gombak\n8 Jan 2027 · 07:00 MYT\nBusiness",
  );
});
test("Transit alternative and next-day times follow actual train choice", () => {
  const list = plan(
    "Pasir Puteh",
    "KotaSAS",
    date,
    "23:45",
    [],
    "Standard",
    "Transit",
  );
  const [a, b] = list
    .slice(0, 2)
    .map((j) => ecrlTickets(j.path, date, "Standard")[0]);
  assert.equal(a.departure, "2027-01-09T09:22:00+08:00");
  assert.equal(a.seatLabel, "Economy");
  assert.equal(a.service, "ECRL Transit M311");
  assert.notEqual(a.service, b.service);
  assert.notEqual(a.time, b.time);
});
test("reverse trip uses its own stations and date across New Year", () => {
  const j = plan(
    gombak,
    "Kota Bharu",
    "2026-12-31",
    "23:45",
    [],
    "Any",
    "Express",
  )[0];
  const [ticket] = ecrlTickets(j.path, "2026-12-31", "Any");
  assert.equal(ticket.departure, "2027-01-01T07:00:00+08:00");
  assert.equal(ticket.from, gombak);
  assert.equal(ticket.to, "Kota Bharu");
  assert.equal(ticket.seatLabel, "Any class");
});
test("separate tickets per ECRL leg, no links for other operators", () => {
  const direct = plan("KL Sentral", "KLIA T1", date, "06:00")[0];
  assert.deepEqual(ecrlTickets(direct.path, date, "Any"), []);
  const legs = T.filter((t) => t.l === "EC").map((t) => ({
    ...t,
    from: t.calls[0][0],
    to: t.calls.at(-1)[0],
    dep: t.calls[0][2],
  }));
  const tickets = ecrlTickets(legs, date, "Any");
  assert.equal(tickets.length, legs.length);
  for (const [i, ticket] of tickets.entries()) {
    assert(ticket.service.endsWith(legs[i].id));
    assert.equal(ticket.href, "https://ticket.ecrl.com.my/");
  }
});
test("advisory uses ECRL's MYT purchase limit even for travellers in other time zones", () => {
  const dep = "2027-01-09T07:00:00+08:00";
  assert.equal(salesNotice(dep, Date.parse("2027-01-08T22:40Z")), "");
  assert.match(salesNotice(dep, Date.parse("2027-01-08T22:41Z")), /20 minutes/);
  assert.match(salesNotice(dep, Date.parse("2027-01-08T23:00Z")), /passed/);
});
