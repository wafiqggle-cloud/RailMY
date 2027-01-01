import { S, upcoming, today, now } from "./engine.js";
import { mytInstant } from "./companion.js";

// Public timetable data only. No coordinates, identifiers or preferences are received.
export function departuresResponse(url) {
  const query = new URL(url).searchParams;
  const station = query.get("station");
  const date = query.get("date") ?? today();
  const time = query.get("time") ?? now();
  const requested = Date.parse(date + "T00:00:00Z");
  if (
    !station ||
    !Object.hasOwn(S, station) ||
    S[station].future ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(requested) ||
    new Date(requested).toISOString().slice(0, 10) !== date ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  ) {
    return Response.json(
      { error: "Use an operational station, YYYY-MM-DD date and HH:MM MYT." },
      { status: 400 },
    );
  }
  const rows = upcoming(station, date, time)
    .slice(0, 10)
    .map(({ t, d }) => ({
      line: t.l,
      train: t.id,
      destination: t.calls.at(-1)[0],
      departure: new Date(mytInstant(date, d)).toISOString(),
      status:
        t.end && date.replaceAll("-", "") > t.end ? "ESTIMATED" : "SCHEDULED",
    }));
  return Response.json(
    {
      version: 1,
      station,
      timeZone: "Asia/Kuala_Lumpur",
      status: rows.length ? "AVAILABLE" : "UNAVAILABLE",
      departures: rows,
      generatedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
