import { S, places, UTP } from "./engine.js";

const aliases = {
  "Petronas Twin Towers": [
    "Twin Towers",
    "Menara Berkembar Petronas",
    "Petronas Towers",
  ],
  "Batu Caves Temple": ["Kuil Batu Caves"],
  "Pavilion Kuala Lumpur": ["Pavilion KL"],
  "KLIA T1": ["KLIA", "KLIA1", "Kuala Lumpur International Airport terminal 1"],
  "KLIA T2": ["KLIA2", "KLIA 2 airport terminal 2"],
  "JB Sentral": ["Johor Bahru", "JB"],
  "Kota Bharu": ["Kelantan", "Kota Bahru"],
  Butterworth: ["Penang", "Pulau Pinang"],
  "Muzium Negara": ["National Museum"],
  "Tun Razak Exchange": ["TRX"],
  Gombak: ["LRT Gombak"],
  "Terminal Bersepadu Gombak": ["ECRL Gombak", "Gombak ECRL", "TBG"],
  KotaSAS: ["Kota SAS Kuantan"],
  "Bandar Tasik Selatan": ["TBS"],
  "KL Sentral": ["Kuala Lumpur Sentral", "KLSentral"],
  Maluri: ["AEON Maluri"],
  [UTP]: ["UTP"],
};
const suggested = [
  "KL Sentral",
  "KLIA T1",
  "KLIA T2",
  "Petronas Twin Towers",
  "Batu Caves Temple",
  "Pavilion Kuala Lumpur",
  "Ipoh",
  "Kota Bharu",
  "JB Sentral",
  UTP,
  "Butterworth",
  "Gombak",
];
const norm = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const stations = Object.entries(S).map(([name, s]) => ({
  name,
  key: norm(name),
  keys: [...(s.codes || []), s.ktmbId, ...(aliases[name] || [])]
    .filter(Boolean)
    .map(norm),
  state: norm(s.state || ""),
}));

export function stationSearch(query) {
  const q = norm(query);
  if (!q) return query.trim() ? [] : suggested;
  const candidates = stations.concat(
    Object.keys(places).map((name) => ({
      name,
      key: norm(name),
      keys: (aliases[name] || []).map(norm),
      state: "",
    })),
  );
  const rank = ({ key, keys, state }) => {
    if (key === q) return 0;
    if (keys.includes(q)) return 1;
    if (key.startsWith(q)) return 2;
    if (keys.some((v) => v.startsWith(q))) return 3;
    if (key.includes(q)) return 4;
    if (keys.some((v) => v.includes(q))) return 5;
    if (state.includes(q)) return 6;
    return Infinity;
  };
  return candidates
    .map((item) => ({ name: item.name, score: rank(item) }))
    .filter((r) => Number.isFinite(r.score))
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.name.length - b.name.length ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 25)
    .map((r) => r.name);
}

export function validPlace(name, coords) {
  return (
    typeof name === "string" &&
    name.trim() &&
    !name.includes("|") &&
    !Object.hasOwn(S, name) &&
    !(name in Object.prototype) &&
    Array.isArray(coords) &&
    coords.length === 2 &&
    coords.every(Number.isFinite) &&
    Math.abs(coords[0]) <= 90 &&
    Math.abs(coords[1]) <= 180
  );
}
export function validTrip(value) {
  if (typeof value !== "string") return false;
  const pair = value.split("|");
  return (
    pair.length === 2 &&
    pair[0] !== pair[1] &&
    pair.every((n) => Object.hasOwn(S, n) || Object.hasOwn(places, n))
  );
}
