import snapshot from "#timetable";
export const { shapes, stations: S, routes: R, trips: T, sources } = snapshot;
export const lines = {
  BC: ["1", "Batu Caves – Pulau Sebang", "17468e", "KTM Komuter"],
  PK: ["2", "Tanjung Malim – Port Klang", "c12033", "KTM Komuter"],
  AG: ["3", "Ampang", "e77424", "Rapid KL"],
  PH: ["4", "Sri Petaling", "79242f", "Rapid KL"],
  KJ: ["5", "Kelana Jaya", "dc1e36", "Rapid KL"],
  EX: ["6", "KLIA Ekspres", "94368e", "ERL"],
  ERL: ["7", "KLIA Transit", "01a5b5", "ERL"],
  MR: ["8", "KL Monorail", "7fbd42", "Rapid KL"],
  KGL: ["9", "Kajang", "007934", "Rapid KL"],
  SK: ["10", "Skypark Link", "78712d", "KTM Komuter"],
  SA: ["11", "Shah Alam", "00a4e4", "Rapid KL"],
  PYL: ["12", "Putrajaya", "f6ce09", "Rapid KL"],
  BRT: ["B1", "BRT Sunway", "104734", "Rapid KL"],
  ETS: ["ETS", "KTM ETS", "6046df", "KTM ETS"],
  EC: ["E", "ECRL", "008582", "ECRL"],
  SH: ["SH", "Shuttle Timuran", "956138", "KTM Intercity"],
  ERT: ["ERT", "Ekspres Rakyat Timuran", "88511e", "KTM Intercity"],
  ST: ["ST", "Shuttle Tebrau", "075985", "Shuttle Tebrau"],
  SS: ["SS", "Shuttle Selatan", "10499a", "KTM Komuter"],
  PG: ["PG", "Pasir Gudang", "327ea8", "KTM Komuter"],
  IP: ["IP", "Ipoh – Butterworth", "23649a", "KTM Komuter"],
  PB: ["PB", "Padang Besar – Butterworth", "23649a", "KTM Komuter"],
};
export const operator = (l) => lines[l][3],
  color = (l) => "#" + lines[l][2];
export const booking = (l) =>
  ({
    ERL: "https://www.kliaekspres.com/",
    "Shuttle Tebrau": "https://online.ktmb.com.my/Home/Shuttle",
    "Rapid KL": "https://myrapid.com.my/",
    ECRL: "https://ticket.ecrl.com.my/",
  })[operator(l)] || "https://online.ktmb.com.my/";
export const links = [
  ["KL Sentral", "Muzium Negara", 12],
  ["KL Sentral", "KL Sentral Monorail", 9],
  ["Terminal Bersepadu Gombak", "Gombak", 15],
  ["Kuala Lumpur", "Pasar Seni", 9],
  ["Bank Negara", "Bandaraya", 9],
  ["Putra", "PWTC", 10],
  ["Kepong Sentral", "Sri Damansara Timur", 8],
  ["Plaza Rakyat", "Merdeka", 5],
  ["Dang Wangi", "Bukit Nanas", 10],
  ["Medan Tuanku", "Sultan Ismail", 9],
  ["Sunway-Setia Jaya", "Setia Jaya", 7],
  ["Glenmarie", "Glenmarie 2", 9],
];
export const places = {
  "Universiti Teknologi PETRONAS (UTP), Seri Iskandar": [4.386, 100.98],
  "Suria KLCC": [3.157, 101.712],
  "Petronas Twin Towers": [3.1579, 101.712],
  "Pavilion Kuala Lumpur": [3.149, 101.7134],
  "Mid Valley Megamall": [3.118, 101.677],
  "Sunway Pyramid": [3.072, 101.607],
  "Universiti Malaya": [3.121, 101.653],
  "Batu Caves Temple": [3.237, 101.684],
  "Kuala Lumpur City Centre": [3.157, 101.712],
  "Johor Bahru City Square": [1.461, 103.764],
  "Sunway University": [3.067, 101.603],
  "Seri Iskandar": [4.36, 100.98],
  "Shah Alam City Centre": [3.074, 101.52],
  Kuantan: [3.81, 103.32],
  "Melaka Sentral": [2.22, 102.25],
};
export const UTP = Object.keys(places)[0];
export const nearby = (n) => {
  if (Object.hasOwn(S, n)) return S[n].future ? [] : [{ n, m: 0 }];
  if (!Object.hasOwn(places, n)) return [];

  const [a, b] = places[n];
  return Object.entries(S)
    .filter(([k, s]) => !s.future && s.xy && s.lines.length)
    .map(
      ([
        k,
        {
          xy: [x, y],
        },
      ]) => {
        let km = Math.hypot(x - a, y - b) * 111;
        return {
          n: k,
          km,
          mode: km <= 1 ? "Walk" : "Road",
          m: Math.ceil(km * 1.35 * (km <= 1 ? 14 : 1.7)) + (km > 1 ? 8 : 0),
        };
      },
    )
    .sort((a, b) => a.km - b.km)
    .filter((p, i, ps) => p.km < Math.min(40, ps[0].km * 2 + 2))
    .slice(0, 3);
};
export const fmt = (m) =>
  String(Math.floor(m / 60) % 24).padStart(2, "0") +
  ":" +
  String(Math.floor(m % 60)).padStart(2, "0") +
  (m >= 1440 ? " +" + Math.floor(m / 1440) : "");
export const duration = (m) =>
  (m >= 60 ? Math.floor(m / 60) + "h " : "") + (m % 60) + " min";
export const today = () =>
  new Date(Date.now() + 28800000).toISOString().slice(0, 10);
export const now = () =>
  new Date(Date.now() + 28800000).toISOString().slice(11, 16);
const fares = [
  [],
  [7.7],
  [16.6, 9.5],
  [21.6, 14.7, 5.6],
  [65, 45.4, 11.5, 5.8],
  [65, 45.4, 11.5, 5.8, 2],
];
export function fare({ l, from, to }) {
  if (!["ERL", "EX"].includes(l)) return null;
  let [a, b] = [from, to].map((n) => R.ERL.indexOf(n)).sort((a, b) => a - b);
  return fares[b][a];
}
function service(t, date, offset) {
  const d = new Date(Date.parse(date) + offset * 86400000),
    key = d.toISOString().slice(0, 10).replaceAll("-", "");
  const ex = snapshot.exceptions.find(
    (x) => x.date === key && x.service_id === t.service,
  );
  if (ex) return ex.exception_type === "1";
  if (key < (t.start || "20261212") || (key >= "20270301" && t.l === "ETS"))
    return false;
  return t.days.includes(d.getUTCDay() || 7);
}
function departures(date, hidden, seat, ecrl = "Any") {
  let stops = {};
  for (let t of T) {
    if (
      hidden.includes(t.l) ||
      (t.l === "EC" && ecrl !== "Any" && t.kind !== ecrl) ||
      (seat === "Business" && t.l === "ETS" && !t.id.startsWith("EP"))
    )
      continue;
    for (let day = -1; day <= 1; day++) {
      if (!service(t, date, day)) continue;
      t.calls.slice(0, -1).forEach(([n, a, d], i) => {
        if (day < 0 && d < 1380 && !t.freq?.length) return;
        (stops[n] ??= []).push({ t, day, i, d });
      });
    }
  }
  return stops;
}
function connection(prev, l, n, walk) {
  const gate = { ST: 45, EC: 30, ETS: 20, SH: 15, ERT: 20 }[l] || 0;
  const separate =
    prev &&
    (operator(prev) !== operator(l) ||
      ["Ampang Park", "Bukit Bintang"].includes(n) ||
      prev === "BRT" ||
      l === "BRT");
  const m = walk || (prev ? (separate ? (n === "KL Sentral" ? 12 : 9) : 5) : 0);
  return {
    walk: m,
    buffer: gate + (prev ? (separate ? 5 : 2) : 0),
    type: walk
      ? "Walking connection"
      : separate
        ? "Separate gates"
        : "Same station",
  };
}
// Keep booking cards aligned with the ticket count. Through Rapid KL transfers
// can stay on one ticket, including the Plaza Rakyat–Merdeka paid pedestrian link.
export function startsTicket(p, i, chain) {
  return (
    !i ||
    operator(p.l) !== "Rapid KL" ||
    operator(chain[i - 1].l) !== "Rapid KL" ||
    p.type === "Separate gates" ||
    (p.type === "Walking connection" &&
      p.from !== "Plaza Rakyat" &&
      p.from !== "Merdeka")
  );
}
export const filters = [
  "Recommended",
  "Fastest",
  "Cheapest",
  "Fewest transfers",
  "Least walking",
  "Earliest arrival",
  "Latest departure",
  "Low fare",
];
// Never treat a missing ticket or taxi price as zero. Partial ERL amounts
// can only be compared *as ERL amounts* within the same set of operators.
function pricing(chain, access, finish) {
  let cents = 0;
  const missing = new Set();
  if (access.mode === "Road" || finish.mode === "Road") missing.add("Road");
  for (const leg of chain) {
    const cost = fare(leg);
    if (cost == null) missing.add(operator(leg.l));
    else cents += Math.round(cost * 100);
  }
  return {
    fare: missing.size ? null : cents / 100,
    erlFare: cents ? cents / 100 : null,
    unpriced: [...missing].sort().join(" + "),
  };
}

export function comparableFare(j, reference) {
  if (reference.fare != null) return j.fare;
  if (
    reference.erlFare &&
    j.unpriced === reference.unpriced &&
    !j.unpriced.includes("Road")
  )
    return j.erlFare;
  return null;
}

// Offer one trade-off near this arrival. For mixed trips, compare ERL only.
export function valueAlternative(selected, options) {
  const price = comparableFare(selected, selected);
  if (price == null) return null;
  const cost = (j) => comparableFare(j, selected);
  const nearby = options.filter(
    (j) =>
      j !== selected &&
      cost(j) != null &&
      j.end <= selected.end + 60 &&
      j.transfers <= selected.transfers + 2,
  );
  const cheapest = nearby
    .filter((j) => cost(j) < price)
    .sort((a, b) => cost(a) - cost(b) || compare(a, b, "Earliest arrival"))[0];
  return (
    cheapest ||
    nearby
      .filter((j) => j.end < selected.end && cost(j) > price)
      .sort(
        (a, b) => compare(a, b, "Earliest arrival") || cost(a) - cost(b),
      )[0] ||
    null
  );
}

export function compare(x, y, f) {
  const score = (j) =>
    [
      j.end + 8 * j.transfers + 0.5 * j.walk - (j.valueCredit || 0),
      j.end - j.start,
      j.fare ?? (j.rankPartialOnly ? j.partialRank : null) ?? Infinity,
      j.transfers,
      j.walk,
      j.end,
      -j.start,
      j.withinHour ? (j.fare ?? j.partialRank ?? Infinity) : Infinity,
    ][filters.indexOf(f)];
  return (
    score(x) - score(y) ||
    x.end - y.end ||
    x.transfers - y.transfers ||
    x.walk - y.walk ||
    y.start - x.start
  );
}
// Work backwards from a fixed departure to avoid leaving hours too early on
// a frequent feeder. Keep one extra headway before the fixed connection.
// Only use active service bands and the exact same sequence of stops.
function fitFeeders(journey, board, begin) {
  const fixed = journey.path.findIndex((p) => !p.headway);
  if (fixed <= 0) return journey;
  const path = journey.path.map((p) => ({ ...p }));
  for (let k = fixed - 1; k >= 0; k--) {
    const leg = path[k],
      next = path[k + 1];
    const deadline = next.dep - next.walk - next.buffer;
    let best = null;
    for (const { t, i, day, d } of board[leg.from] || []) {
      if (
        t.l !== leg.l ||
        !t.freq?.length ||
        !leg.stops.every((n, j) => t.calls[i + j]?.[0] === n)
      )
        continue;
      const travel = t.calls[i + leg.stops.length - 1][1] - d;
      const offset = day * 1440 + d - t.calls[0][2];
      for (const [a, b, interval] of t.freq) {
        // Staying inside the band matters around last service and midnight.
        const headway = Math.ceil(interval);
        const latest = deadline - travel - (k === fixed - 1 ? headway : 0);
        const ready = Math.min(
          Math.floor(latest - interval / 2),
          Math.ceil(offset + b - interval / 2) - 1,
        );
        const earliestReady =
          (k ? path[k - 1].arr : begin + journey.access.m) +
          leg.walk +
          leg.buffer;
        if (
          ready < offset + a ||
          ready < earliestReady ||
          ready < leg.dep - Math.ceil(leg.headway / 2)
        )
          continue;
        const dep = Math.ceil(ready + interval / 2),
          arr = Math.ceil(ready + interval / 2 + travel);
        if (
          (!k && dep > begin + 1440) ||
          dep <= leg.dep ||
          arr > deadline ||
          (best && best.ready >= ready)
        )
          continue;
        best = { ready, dep, arr, headway };
      }
    }
    if (!best) break;
    leg.dep = best.dep;
    leg.arr = best.arr;
    leg.headway = best.headway;
    next.wait = next.dep - leg.arr - next.walk;
  }
  const first = path[0];
  if (first.dep === journey.path[0].dep) return journey;
  first.wait = first.dep - begin - journey.access.m - first.walk;
  return {
    ...journey,
    path,
    start: journey.start + first.dep - journey.path[0].dep,
  };
}

// Round-based search. Each round adds one train. A transfer may use one documented footpath.
export function plan(
  from,
  to,
  date,
  time,
  hidden = [],
  seat = "Any",
  ecrl = "Any",
  preference = "Recommended",
) {
  const origin = nearby(from),
    dest = nearby(to);
  if (!origin.length || !dest.length || from === to) return [];

  const [h, m] = time.split(":").map(Number),
    begin = h * 60 + m;
  const direct = links.find(
    ([a, b]) => (a === from && b === to) || (b === from && a === to),
  );
  if (direct)
    return [
      {
        path: [],
        access: origin[0],
        finish: { n: from, m: direct[2], mode: "Walk" },
        walk: direct[2],
        transfers: 0,
        start: begin,
        end: begin + direct[2],
        tickets: 0,
        fare: 0,
      },
    ];
  // Only use existing pedestrian access legs. Proximity alone must never
  // create a station-to-station interchange.
  const walks = origin
    .flatMap((access) =>
      dest
        .filter(
          (finish) =>
            access.n === finish.n &&
            access.mode !== "Road" &&
            finish.mode !== "Road",
        )
        .map((finish) => {
          const walk = access.m + finish.m;
          return {
            path: [],
            access,
            finish,
            walk,
            transfers: 0,
            start: begin,
            end: begin + walk,
            tickets: 0,
            fare: 0,
          };
        }),
    )
    .sort((a, b) => a.walk - b.walk);
  if (walks.length && (S[from] || S[to] || walks[0].walk <= 10))
    return [walks[0]];
  const board = departures(date, hidden, seat, ecrl);
  if (S[to])
    for (let [a, b, m] of links)
      if (to === a || to === b)
        dest.push({ n: a === to ? b : a, m, mode: "Walk" });
  let results = walks.slice(0, 1),
    seen = new Map(),
    front = origin.map((p) => ({
      n: p.n,
      at: begin + p.m,
      path: [],
      access: p,
      walk: p.mode === "Walk" ? p.m : 0,
    }));
  for (let round = 0; round < 7 && front.length; round++) {
    const next = new Map();
    for (const state of front) {
      const { n, at, path, access } = state,
        prev = path.at(-1)?.l;
      let nodes = [[n, 0]];
      for (let [a, b, m] of links)
        if (a === n || b === n) nodes.push([n === a ? b : a, m]);
      for (let [stop, walk] of nodes) {
        for (let { t, i, day, d } of board[stop] || []) {
          const { l, calls, id } = t;
          // Two distinct KLIA Transit rides, at most once. The passenger
          // must exit and re-enter, then take a later train, never stay aboard.
          const reboard =
            prev === "ERL" && l === "ERL" && !walk && !path.at(-1).reboard;
          if (!reboard && prev === l && (id === path.at(-1).id || !id))
            continue;
          const c = reboard
            ? { walk: 9, buffer: 6, type: "Separate gates", reboard: true }
            : connection(prev, l, stop, walk);
          const ready = at + c.walk + c.buffer;
          let shift = day * 1440,
            headway = 0;
          if (t.freq?.length) {
            let offset = d - calls[0][2],
              start = ready - shift - offset;
            let band = t.freq.find(
              ([a, b, f]) => Math.max(start, a) + f / 2 < b,
            );
            if (!band) continue;
            headway = Math.ceil(band[2]);
            shift += Math.max(start, band[0]) + band[2] / 2 - calls[0][2];
          }
          const dep = Math.ceil(d + shift);
          if (
            dep < ready ||
            (reboard && (dep - at < headway || dep - at > 60)) ||
            dep > begin + (round ? 2700 : 1440) ||
            // A frequent feeder can move closer to a later fixed departure.
            (dep - at > (round ? 600 : 1440) &&
              !(round && !headway && path.every((p) => p.headway)))
          )
            continue;
          for (let j = i + 1; j < calls.length; j++) {
            const [end, a] = calls[j],
              arr = Math.ceil(a + shift);
            if (
              end === n ||
              arr <= dep ||
              arr > begin + 2880 ||
              path.some((p) => p.from === end)
            )
              continue;
            const finish = dest.find((p) => p.n === end);
            if (reboard) {
              // Only offer this for a priced final leg in the same direction.
              const first = path.at(-1);
              if (
                !finish ||
                !calls.slice(0, i).some(([n]) => n === first.from) ||
                fare(first) + fare({ l, from: stop, to: end }) >=
                  fare({ l, from: first.from, to: end })
              )
                continue;
            }
            if (finish && path.some((leg) => leg.stops.includes(end))) continue;
            if (
              finish &&
              path.length &&
              calls.slice(0, i).some((c) => c[0] === path.at(-1).from) &&
              prev === l &&
              !reboard
            )
              continue;
            // Keep the next service day's first trains as an alternative to
            // waiting overnight at an interchange after today's last train.
            // Keep distinct airport access costs when feeder paths merge.
            const accessFare =
              state.accessFare ??
              (!round &&
              l === "ERL" &&
              (stop === "KLIA T1" || stop === "KLIA T2") &&
              S[end].lines.some((line) => line !== "ERL" && line !== "EX")
                ? fare({ l, from: stop, to: end })
                : null);
            const key =
                end +
                "|" +
                l +
                "|" +
                (accessFare ?? "") +
                (!round && day === 1 ? "|next" : ""),
              walking = state.walk + c.walk;
            const best = next.get(key);
            if (
              !finish &&
              ((best && best.at <= arr && best.walk <= walking) ||
                seen.get(key) <= arr)
            )
              continue;
            const leg = {
              from: stop,
              to: end,
              arr,
              dep,
              l,
              id,
              kind: t.kind,
              ...c,
              wait: dep - at - c.walk,
              headway,
              direction: calls.at(-1)[0],
              stops: calls.slice(i, j + 1).map((x) => x[0]),
              estimate:
                !!t.freq?.length ||
                !!(
                  t.end &&
                  Date.parse(date) + day * 86400000 >
                    Date.parse(t.end.replace(/(....)(..)(..)/, "$1-$2-$3"))
                ),
            };
            const chain = [...path, leg];
            if (finish) {
              results.push({
                path: chain,
                access,
                finish,
                walk: walking + (finish.mode === "Walk" ? finish.m : 0),
                transfers: round,
                start:
                  chain[0].dep -
                  access.m -
                  chain[0].walk -
                  (access.mode || chain[0].walk ? chain[0].buffer : 0),
                end: arr + finish.m,
                ...pricing(chain, access, finish),
                tickets: chain.filter(startsTicket).length,
              });
            } else if (
              !best ||
              best.at > arr ||
              (best.at === arr && walking < best.walk)
            )
              next.set(key, {
                n: end,
                at: arr,
                accessFare,
                path: chain,
                access,
                walk: walking,
              });
          }
        }
      }
    }
    for (const [key, row] of next) seen.set(key, row.at);
    front = [...next.values()];
  }
  let keys = new Set();
  const ordered = results
    .filter(
      (j) =>
        !j.path.some(
          (p, i) =>
            i &&
            p.stops
              .slice(1)
              .some((n) => j.path[i - 1].stops.slice(0, -1).includes(n)),
        ),
    )
    .map((j) => fitFeeders(j, board, begin))
    .filter((j) => j.path.slice(1).every((p) => p.wait + p.walk <= 600))
    .sort((a, b) => compare(a, b, filters[0]));
  const fastest = ordered.reduce(
    (best, j) => (!best || compare(j, best, "Earliest arrival") < 0 ? j : best),
    null,
  );
  const anyComplete = ordered.some((j) => j.fare != null);
  const complete = ordered.some(
    (j) => j.fare != null && j.end <= fastest.end + 60,
  );
  // A modest saving can justify a short delay, never an overnight detour.
  // Give up to 1.4 minutes per ringgit, capped at 45 minutes. Only use
  // complete totals here, never the known portion of a mixed fare.
  for (const j of ordered) {
    j.withinHour = j.end <= fastest.end + 60;
    if (fastest.fare != null && j.fare != null)
      j.valueCredit = Math.min(45, Math.max(0, 1.4 * (fastest.fare - j.fare)));
    if (!complete) {
      j.partialRank = comparableFare(j, fastest);
      j.rankPartialOnly = !anyComplete;
    }
  }
  const options = ordered.filter((j) => {
    const price = comparableFare(j, fastest);
    const saving = price != null && price < comparableFare(fastest, fastest);
    const key =
      j.path.map((p) => p.l + p.id + p.from + p.to).join("|") + j.finish.n;
    if (
      keys.has(key) ||
      (j.transfers > ordered[0].transfers + (saving ? 2 : 1) &&
        j.end > fastest.end) ||
      (j.transfers > 0 &&
        ordered.some(
          (k) =>
            k.transfers < j.transfers &&
            (price == null ||
              (comparableFare(k, fastest) ?? Infinity) <= price) &&
            k.start >= j.start &&
            k.end <= j.end &&
            k.walk <= j.walk &&
            k.finish.n === j.finish.n,
        ))
    )
      return false;
    keys.add(key);
    return true;
  });
  return options.sort((a, b) => compare(a, b, preference));
}

// GTFS times may exceed 24:00. Match the calendar day of boarding, while
// keeping the service date for exceptions and the validity of the timetable.
export function upcoming(n, date, time) {
  const [h, m] = time.split(":").map(Number);
  const start = h * 60 + m;
  const rows = [];
  for (const t of T) {
    if (t.freq?.length) continue;
    for (let i = 0; i < t.calls.length - 1; i++) {
      const [station, , minutes] = t.calls[i];
      if (station !== n) continue;
      const day = -Math.floor(minutes / 1440);
      const d = minutes + day * 1440;
      if (d < start || !service(t, date, day)) continue;
      const serviceDay = new Date(Date.parse(date) + day * 86400000)
        .toISOString()
        .slice(0, 10)
        .replaceAll("-", "");
      rows.push({ t, i, d, day, estimated: !!(t.end && serviceDay > t.end) });
    }
  }
  return rows.sort((a, b) => a.d - b.d);
}
