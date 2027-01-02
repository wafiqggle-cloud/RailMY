import bindings from "gtfs-realtime-bindings";
export const feed =
  "https://api.data.gov.my/gtfs-realtime/vehicle-position/ktmb/";
// The protobuf prototype supplies zero for omitted enums. Only an explicit
// EMPTY report may be displayed as an empty train.
const optional = (record, key) =>
  record && Object.hasOwn(record, key) ? record[key] : null;
export function decode(data, now = Date.now(), maxAge = 180000) {
  const snapshot = bindings.transit_realtime.FeedMessage.decode(
    new Uint8Array(data),
  );
  return snapshot.entity.flatMap(({ vehicle: v }) => {
    if (!v?.position) return [];
    const { latitude: lat, longitude: lng } = v.position;
    const at = Number(v.timestamp) * 1000;
    const id = v.trip?.tripId || v.vehicle?.id;
    if (
      !id ||
      !at ||
      at > now + 30000 ||
      now - at > maxAge ||
      !(lat >= 1 && lat <= 7 && lng >= 99 && lng <= 105)
    )
      return [];
    return [
      {
        id,
        lat,
        lng,
        at,
        stopId: v.stopId || null,
        stopStatus: optional(v, "currentStatus"),
        occupancy: optional(v, "occupancyStatus"),
        direction: optional(v.trip, "directionId"),
      },
    ];
  });
}
let cached;
export function setup(server) {
  server.middlewares.use("/api/positions", async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      if (!cached || Date.now() - cached.at >= 30000) {
        const result = fetch(feed, { signal: AbortSignal.timeout(9000) }).then(
          (r) => {
            if (!r.ok) throw Error();
            return r.arrayBuffer();
          },
        );
        cached = { at: Date.now(), result };
      }
      res.end(JSON.stringify(decode(await cached.result, Date.now(), 900000)));
    } catch {
      res.statusCode = 503;
      res.end("[]");
    }
  });
}

export function freshness(at, now = Date.now()) {
  if (!Number.isFinite(at) || at <= 0 || at > now + 30000 || now - at > 900000)
    return "UNAVAILABLE";
  return now - at > 180000 ? "STALE" : "LIVE";
}
export const occupancyLabels = [
  "Empty",
  "Many seats available",
  "Few seats available",
  "Standing room only",
  "Crushed standing room",
  "Full",
  "Not accepting passengers",
];
