import { validFix } from "./journeyGps.js";
import { S, fmt } from "./engine.js";

const dayMs = 86400000;
export const trialMs = 14 * dayMs;
export const plusActive = (membership, now = Date.now()) =>
  Boolean(membership && !membership.cancelled && now < membership.ends);
export function startTrial(plan, now = Date.now()) {
  if (!["monthly", "yearly"].includes(plan)) throw new Error("Unknown plan");
  return { plan, started: now, ends: now + trialMs, sandbox: true };
}
export function km(a, b) {
  const radians = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * radians) / 2) ** 2 +
    Math.cos(a[0] * radians) *
      Math.cos(b[0] * radians) *
      Math.sin(((b[1] - a[1]) * radians) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export const stationLocation = (name) => S[name]?.xy;
export function nearestStations(coords, limit = 5) {
  return Object.entries(S)
    .filter(([, s]) => s.xy && !s.future)
    .map(([name, s]) => ({ name, distance: km(coords, s.xy) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}
export const mytInstant = (date, minutes) =>
  Date.parse(date + "T00:00:00+08:00") + minutes * 60000;

export function beginJourney(journey, date, from, to, now = Date.now()) {
  return {
    id: crypto.randomUUID(),
    journey,
    date,
    from,
    to,
    started: now,
    index: -1,
    status: "active",
  };
}
export function stopsFor(tracking) {
  return tracking.journey.path.flatMap((leg, legIndex) =>
    leg.stops.map((name, i) => ({
      name,
      legIndex,
      endpoint: i === leg.stops.length - 1,
      at:
        i === 0
          ? mytInstant(tracking.date, leg.dep)
          : i === leg.stops.length - 1
            ? mytInstant(tracking.date, leg.arr)
            : null,
    })),
  );
}
export function progress(tracking, coords, accuracy) {
  if (
    tracking.status !== "active" ||
    accuracy > 100 ||
    !validFix(coords, accuracy)
  )
    return tracking;
  const stops = stopsFor(tracking);
  const next = stops[tracking.index + 1];
  if (
    !next ||
    !stationLocation(next.name) ||
    km(coords, stationLocation(next.name)) > 0.18
  )
    return tracking;
  return advance(tracking);
}
export function advance(tracking) {
  const stops = stopsFor(tracking);
  if (tracking.status !== "active" || tracking.index + 1 >= stops.length)
    return tracking;
  const index = tracking.index + 1;
  return {
    ...tracking,
    index,
    status:
      index === stops.length - 1 && !tracking.journey.finish.mode
        ? "arrived"
        : "active",
  };
}
export function widgetSnapshot(tracking, now = Date.now()) {
  const stops = stopsFor(tracking);
  const eta = mytInstant(tracking.date, tracking.journey.end);
  return {
    version: 1,
    status: tracking.status,
    destination: tracking.to,
    confirmedStation: stops[tracking.index]?.name ?? null,
    nextStation: stops[tracking.index + 1]?.name ?? null,
    remaining: Math.max(0, stops.length - tracking.index - 1),
    eta: new Date(eta).toISOString(),
    timing:
      tracking.journey.path.some((p) => p.estimate) ||
      tracking.journey.finish.mode
        ? "ESTIMATED"
        : "SCHEDULED",
    generatedAt: new Date(now).toISOString(),
  };
}
export function journeySummary(tracking, expense, now = Date.now()) {
  const distance = tracking.journey.path.reduce(
    (sum, leg) =>
      sum +
      leg.stops.slice(1).reduce((d, n, i) => {
        const a = stationLocation(leg.stops[i]),
          b = stationLocation(n);
        return d + (a && b ? km(a, b) : 0);
      }, 0),
    0,
  );
  return {
    id: tracking.id,
    from: tracking.from,
    to: tracking.to,
    date: tracking.date,
    outcome: tracking.status === "arrived" ? "arrived" : "ended",
    expense,
    distance,
    minutes: Math.max(
      0,
      Math.round(
        (now -
          tracking.started -
          (tracking.pausedMs || 0) -
          (tracking.pausedAt ? now - tracking.pausedAt : 0)) /
          60000,
      ),
    ),
  };
}
export function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function historyCsv(history) {
  const field = (value) =>
    '"' +
    String(value ?? "")
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return [
    "Date,Origin,Destination,Outcome,Expense MYR,Estimated km,Minutes",
    ...history.map((h) =>
      [
        h.date,
        h.from,
        h.to,
        h.outcome,
        h.expense,
        h.distance.toFixed(2),
        h.minutes,
      ]
        .map(field)
        .join(","),
    ),
  ].join("\r\n");
}
export function calendarFile(journey, date, from, to) {
  const clean = (s) =>
    s
      .replaceAll("\\", "\\\\")
      .replaceAll(",", "\\,")
      .replaceAll(";", "\\;")
      .replace(/[\r\n]+/g, " ");
  const stamp = (t) =>
    new Date(t).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RailMY//Journey//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@railmy",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(mytInstant(date, journey.start)),
    "DTEND:" + stamp(mytInstant(date, journey.end)),
    "SUMMARY:" + clean(from + " to " + to),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
export const displayClock = (minutes) => fmt(minutes);
