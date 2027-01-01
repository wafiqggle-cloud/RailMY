import { S, T, places } from "./engine.js";
import { legPath } from "./locations.js";

// Keep timetable calls separate from track geometry. A non-stop section may
// still bend through intermediate stations that are absent from the markers.
export const expressStops = new Set(
  T.filter((t) => t.l === "EC" && t.kind === "Express").flatMap((t) =>
    t.calls.map(([n]) => n),
  ),
);
export const major = [
  "KL Sentral",
  "Kota Bharu",
  "JB Sentral",
  "Padang Besar",
  "Butterworth",
  "Ipoh",
  "Kuala Terengganu",
  "KotaSAS",
  "Gemas",
  "Gua Musang",
  "Taiping",
  "Seremban",
  "Kuala Lipis",
  "Temerloh",
  "Dungun",
  "Gombak",
  "KLIA T1",
  "Alor Setar",
  "Kluang",
  "Tumpat",
  "Bentong",
  "Kulai",
  "Kuala Krai",
  "Arau",
  "Batu Gajah",
  "Sungai Petani",
  "Kemasik",
  "Segamat",
];
const hubs = new Set([
  ...major,
  ...expressStops,
  ...Object.keys(S).filter((n) => S[n].lines.length > 1),
]);
export function mainStop(n, selected = []) {
  if (selected.length === 1 && selected[0] === "EC") return expressStops.has(n);
  return hubs.has(n);
}
export const location = (n) => S[n]?.xy ?? places[n];
export function journeyMap(j, from, to) {
  const origin = from || j.access?.n || j.path[0]?.from;
  const destination = to || j.finish?.n || j.path.at(-1)?.to;
  const anchors = new Set([origin, destination].filter(Boolean)),
    via = new Set(),
    connections = [];
  let current = origin;
  const join = (n) => {
    if (n && current && n !== current && location(n) && location(current)) {
      connections.push([current, n]);
      anchors.add(current);
      anchors.add(n);
    }
    current = n;
  };
  if (j.access?.n) join(j.access.n);
  for (const p of j.path) {
    join(p.from);
    anchors.add(p.from);
    anchors.add(p.to);
    if (p.l === "EC" && p.kind === "Express")
      for (const n of p.stops.slice(1, -1)) via.add(n);
    current = p.to;
  }
  if (j.finish?.n) join(j.finish.n);
  join(destination);
  const markers = new Set([...anchors, ...via]);
  return {
    origin,
    destination,
    anchors,
    markers,
    connections,
    bounds: [...markers, ...j.path.flatMap((p) => legPath(p))],
  };
}
