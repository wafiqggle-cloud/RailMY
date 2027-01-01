import model from "./terrain.json" with { type: "json" };
import { S, shapes, color, links, fmt } from "./engine.js";
import { tracks, extra, legPath } from "./locations.js";

// Orthographic projection. The model uses 0.001 degrees per unit and five metres per height unit.
const rad = Math.PI / 180;
export const home = { angle: -10, tilt: 39, k: 1, x: 0, y: 0 };
const { vertices, faces, coast, states } = model;
import { major, mainStop, journeyMap, location } from "./tripMap.js";
function position(n) {
  return stations3D[n] || (location(n) ? xyz(location(n)) : null);
}
const west = new Set([
  "KL Sentral",
  "Ipoh",
  "Padang Besar",
  "Taiping",
  "Butterworth",
  "Seremban",
  "KLIA T1",
  "Alor Setar",
  "Sungai Petani",
  "Batu Gajah",
  "Arau",
  "Tumpat",
  "JB Sentral",
  "Kluang",
]);
const flat = ([lat, lng]) => [(lng - 102) * 1000, (4 - lat) * 1000];
const grid = new Map();
for (const v of vertices) {
  const key = Math.round(v[0] / 80) * 1000 + Math.round(v[1] / 80);
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(v);
}
function surface(x, y) {
  let w = 0,
    h = 0;
  const key = Math.round(x / 80) * 1000 + Math.round(y / 80);
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const [a, b, c] of grid.get(key + i * 1000 + j) || []) {
        const z = 1 / ((x - a) ** 2 + (y - b) ** 2 + 60);
        w += z;
        h += z * c;
      }
  return h / (w || 1);
}
const xyz = (xy) => {
  const [x, y] = flat(xy);
  return [x, y, surface(x, y)];
};
export const stations3D = Object.fromEntries(
  Object.entries(S).map(([n, s]) => [n, xyz(s.xy)]),
);
const routes = [];
const pathCache = new WeakMap();
const projectedShapes = {};
function trackPoints(l, ns) {
  let points = ns.map((n) => stations3D[n]);
  if (shapes[l]) {
    const arr = (projectedShapes[l] ??= shapes[l].map(xyz));
    const nearest = ([x, y]) =>
      arr.reduce(
        (a, b, i) =>
          Math.hypot(x - b[0], y - b[1]) <
          Math.hypot(x - arr[a][0], y - arr[a][1])
            ? i
            : a,
        0,
      );
    const start = nearest(points[0]),
      end = nearest(points.at(-1));
    if (start !== end) {
      points = arr.slice(Math.min(start, end), Math.max(start, end) + 1);
      if (start > end) points.reverse();
    }
  }
  return points;
}
function add(l, ns, dashed = false) {
  routes.push({ l, points: trackPoints(l, ns), dashed });
}
for (const [l, ns] of Object.entries(tracks)) {
  if (l === "EC") {
    const future = ns.findIndex((n) => S[n].future);
    if (future > 0) {
      add(l, ns.slice(0, future));
      add(l, ns.slice(future - 1), true);
    } else add(l, ns, future === 0);
  } else add(l, ns, l === "SK");
}
for (const branch of extra) add("ETS", branch);
const priority = { SH: 1, PB: 1, IP: 1, SS: 1, ERT: 2, ETS: 3, EC: 4 };
routes.sort((a, b) => (priority[a.l] || 0) - (priority[b.l] || 0));
const landPoints = coast.flat();
let lastBounds;
function bounds(co, si, pitch) {
  if (
    lastBounds?.co === co &&
    lastBounds.si === si &&
    lastBounds.pitch === pitch
  )
    return lastBounds;
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (const [x, y] of landPoints) {
    const a = x * co - y * si,
      b = (x * si + y * co) * pitch;
    x0 = Math.min(a, x0);
    x1 = Math.max(a, x1);
    y0 = Math.min(b, y0);
    y1 = Math.max(b, y1);
  }
  return (lastBounds = { co, si, pitch, x0, x1, y0, y1 });
}
export function camera(w, h, c) {
  const a = c.angle * rad,
    co = Math.cos(a),
    si = Math.sin(a),
    pitch = Math.cos(c.tilt * rad),
    up = Math.sin(c.tilt * rad);
  const { x0, x1, y0, y1 } = bounds(co, si, pitch);
  const compact = w < 600;
  const base = Math.max(
    0.005,
    Math.min(
      (w - (compact ? 52 : 172)) / (x1 - x0),
      (h - (compact ? 144 : 148)) / (y1 - y0),
    ),
  );
  const u = base * c.k;
  const center = [
    w * 0.5 - ((x1 + x0) * base) / 2 + c.x,
    h / 2 + 6 - ((y1 + y0) * base) / 2 + c.y,
  ];
  // At local scales the rail overlay and street vectors share the same datum.
  const relief =
    (1.05 * Math.max(0, Math.min(1, (6 - c.k) / 3))) /
    Math.pow(Math.max(c.k, 1), 0.83);
  const project = ([x, y, z = 0]) => [
    center[0] + (x * co - y * si) * u,
    center[1] + ((x * si + y * co) * pitch - z * up * relief) * u,
  ];
  const unproject = (sx, sy) => {
    const x = (sx - center[0]) / u,
      y = (sy - center[1]) / (u * pitch);
    return [x * co + y * si, y * co - x * si];
  };
  return { project, unproject, u, base, co, si, up, pitch, relief };
}
function trace(ctx, pts, loop = false) {
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
  if (loop) ctx.closePath();
}
function stroke(ctx, pts, ink, width, dash = []) {
  if (pts.length < 2) return;
  ctx.beginPath();
  trace(ctx, pts);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}
function disc(ctx, x, y, r, ink) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();
}
const triangulated = faces.map(([a, b, c]) => {
  const p = vertices[a],
    q = vertices[b],
    r = vertices[c];
  const dx = q[0] - p[0],
    dy = q[1] - p[1],
    dz = q[2] - p[2],
    ex = r[0] - p[0],
    ey = r[1] - p[1],
    ez = r[2] - p[2];
  const nx = dy * ez - dz * ey,
    ny = dz * ex - dx * ez,
    nz = dx * ey - dy * ex;
  const light =
    (nx * 0.44 + ny * 0.76 + nz * 0.5) / (Math.hypot(nx, ny, nz) || 1);
  const height = (p[2] + q[2] + r[2]) / 3;
  const t = Math.min(1, Math.sqrt(height / 265));
  const d = light * (8 + 23 * t);
  return {
    a,
    b,
    c,
    fill:
      "rgb(" +
      [224 - 108 * t + d, 239 - 48 * t + d, 199 - 51 * t + d]
        .map(Math.round)
        .join(",") +
      ")",
  };
});
export function landscape(ctx, w, h, c, cam = camera(w, h, c)) {
  const { project, up, base } = cam;
  ctx.lineJoin = ctx.lineCap = "round";
  const sea = ctx.createLinearGradient(0, 0, w * 0.85, h);
  sea.addColorStop(0, "#e0f6f9");
  sea.addColorStop(0.5, "#c0e6ef");
  sea.addColorStop(1, "#a4d5e6");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);
  // Small wave marks in open water
  for (let row = 0; row < h / 44; row++)
    for (let col = 0; col < w / 60; col++) {
      const x = col * 60 + (row % 2) * 30,
        y = row * 44 + 14;
      if ((row * 3 + col * 7) % 5 < 2)
        stroke(
          ctx,
          [
            [x - 4, y],
            [x, y - 1.3],
            [x + 4, y],
          ],
          "#ffffff66",
          1,
        );
    }
  const edges = coast.map((r) => r.map(project));
  const depth = base * up * 175;
  const outline = () => {
    ctx.beginPath();
    for (const ring of edges) trace(ctx, ring, true);
  };
  ctx.save();
  ctx.translate(0, depth);
  outline();
  ctx.shadowColor = "#19648166";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#418b94";
  ctx.fill();
  ctx.restore();
  for (const [width, ink] of [
    [32, "#f2ffff40"],
    [15, "#efffff88"],
    [7, "#ffffffc0"],
  ]) {
    ctx.save();
    ctx.translate(0, depth);
    outline();
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }
  for (let off = Math.ceil(depth); off > 0; off--) {
    ctx.save();
    ctx.translate(0, off);
    outline();
    ctx.fillStyle =
      off > depth * 0.68
        ? "#589794"
        : off > depth * 0.27
          ? "#84b6a0"
          : "#b4cd9a";
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  outline();
  ctx.fillStyle = "#daeebf";
  ctx.fill();
  ctx.clip();
  const v = vertices.map(project);
  ctx.lineWidth = 0.65;
  for (const { a, b, c: ix, fill } of triangulated) {
    const p = v[a],
      q = v[b],
      r = v[ix];
    if (
      Math.max(p[0], q[0], r[0]) < 0 ||
      Math.min(p[0], q[0], r[0]) > w ||
      Math.max(p[1], q[1], r[1]) < 0 ||
      Math.min(p[1], q[1], r[1]) > h
    )
      continue;
    ctx.beginPath();
    ctx.moveTo(...p);
    ctx.lineTo(...q);
    ctx.lineTo(...r);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = fill;
    ctx.fill();
    ctx.stroke();
  }
  for (const state of states) stroke(ctx, state.map(project), "#ffffffe0", 1);
  ctx.restore();
  outline();
  ctx.strokeStyle = "#fffff1";
  ctx.lineWidth = 1.8;
  ctx.stroke();
}
function collision(a, b) {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}
export function railway(
  ctx,
  w,
  h,
  c,
  {
    hidden = [],
    highlight = [],
    journey,
    focus,
    from,
    to,
    hover,
    phase = 0,
    insetMap = false,
  } = {},
) {
  const { project } = camera(w, h, c),
    compact = w < 600;
  const stationHits = [],
    lineHits = [],
    labels = [];
  const coords = Object.fromEntries(
    Object.entries(stations3D).map(([n, v]) => [n, project(v)]),
  );
  const trip = journey ? journeyMap(journey, from, to) : null;
  if (trip)
    for (const n of trip.markers)
      if (!coords[n] && position(n)) coords[n] = project(position(n));
  const active = highlight.length > 0;
  const visible = (l) => !hidden.includes(l);
  const shown = trip
    ? []
    : routes
        .filter((r) => visible(r.l))
        .sort(
          (a, b) =>
            Number(highlight.includes(a.l)) - Number(highlight.includes(b.l)),
        );
  const corridors = new Set(["EC", "ETS", "ERT", "IP", "PB", "SH", "SS"]);
  ctx.lineCap = ctx.lineJoin = "round";
  for (const { l, points, dashed } of shown) {
    const xy = points.map(project);
    const hot = active && highlight.includes(l);
    const size = hot
      ? 5.5
      : corridors.has(l)
        ? compact
          ? 3.3
          : 4.3
        : c.k > 6
          ? 3.6
          : 1.8;
    const dash = dashed ? [5, 5] : [];
    ctx.globalAlpha = active && !hot ? 0.21 : 1;
    if (corridors.has(l) || c.k > 6 || hot)
      stroke(ctx, xy, "#ffffffed", size + 2.2, dash);
    stroke(ctx, xy, color(l), size, dash);
    lineHits.push({ xy, l, dashed });
  }
  ctx.globalAlpha = 1;
  if (trip)
    for (const [a, b] of trip.connections) {
      stroke(ctx, [coords[a], coords[b]], "white", 5);
      stroke(ctx, [coords[a], coords[b]], "#36495a", 3, [4, 5]);
    }
  else if (c.k > 5)
    for (const [a, b] of links)
      stroke(ctx, [coords[a], coords[b]], "#495765", 1.6, [3, 3]);

  if (journey)
    for (const p of journey.path) {
      if (!pathCache.has(p)) pathCache.set(p, trackPoints(p.l, legPath(p)));
      const path = pathCache.get(p).map(project);
      stroke(ctx, path, "white", 8);
      stroke(ctx, path, color(p.l), 5);
      ctx.lineDashOffset = -phase;
      stroke(ctx, path, "#ffffff", 1.6, [2, 9]);
      ctx.lineDashOffset = 0;
      lineHits.push({ l: p.l, xy: path, dashed: false });
    }
  const anchors = trip
    ? [...trip.anchors]
    : [from, to, focus].filter((n) => coords[n]);
  const selected = new Set(anchors);
  const names = [
    ...new Set(
      trip
        ? [...trip.markers]
        : [hover, ...anchors, ...major, ...Object.keys(coords)],
    ),
  ].filter((n) => coords[n]);
  const occupied = insetMap
    ? [
        [0, 0, w, 55],
        [0, h - 23, w, h],
      ]
    : [
        [0, 0, compact ? w : 470, compact ? 62 : 73],
        [w - 150, 0, w, compact ? 108 : 82],
        [0, h - 78, 140, h],
        [w - 68, h - 222, w, h],
        [w / 2 - 76, h - (compact ? 64 : 70), w / 2 + 76, h],
      ];
  const nodes = [];
  for (const n of names) {
    const [x, y] = coords[n],
      s = S[n] ?? { lines: [] },
      picked = selected.has(n) || hover === n;
    if (!trip && !picked && !mainStop(n, highlight)) continue;
    if (
      x < 0 ||
      y < 0 ||
      x > w ||
      y > h ||
      (!trip && s.lines.every((l) => !visible(l)))
    )
      continue;
    const dim = !trip && active && !s.lines.some((l) => highlight.includes(l));
    const imp = major.indexOf(n);
    const key =
      picked ||
      !!trip ||
      (!dim && (active || (imp >= 0 && imp < (compact ? 10 : 17))));
    if (!key && (c.k < 2 || dim)) continue;
    const radius = picked
      ? 7
      : key
        ? 4.6
        : c.k > 6
          ? 3.6
          : c.k > 2
            ? 2.6
            : 1.65;
    if (
      !picked &&
      nodes.some(([a, b, r]) => Math.hypot(x - a, y - b) < radius + r + 1)
    )
      continue;
    nodes.push([x, y, radius]);
    if (S[n]) stationHits.push({ x, y, n, radius });
    ctx.globalAlpha = dim && !picked ? 0.36 : 1;
    if (key) disc(ctx, x, y + 1.4, radius + 1, "#172f484d");
    if (picked) disc(ctx, x, y, radius + 1.3, "white");
    disc(ctx, x, y, radius, "#102a42");
    disc(ctx, x, y, radius * 0.61, picked ? "#ffca29" : "white");
    ctx.globalAlpha = 1;
    if (
      !picked &&
      !trip &&
      (dim || (!key && c.k < 1.7) || (imp === -1 && c.k < 2.5))
    )
      continue;
    const start = trip?.origin || from,
      end = trip?.destination || to;
    const arrival =
      n === end ? journey?.end : journey?.path.find((p) => p.to === n)?.arr;
    const label = n.includes("(UTP)")
      ? "UTP"
      : n.length > 26
        ? n.slice(0, 24) + "…"
        : n;
    const text =
      (n === start ? "A · " : n === end ? "B · " : "") +
      label +
      (arrival != null ? " " + fmt(arrival) : "");
    const px = compact ? 11 : key ? 14 : 12;
    ctx.font =
      (key ? "700 " : "550 ") + px + 'px "Inter Variable", Arial, sans-serif';
    const width = ctx.measureText(text).width + 6;
    const offset = radius + (n === "JB Sentral" && compact ? 10 : 4),
      left = west.has(n);
    const candidates = [
      [x + offset, y],
      [x - width - offset, y],
      [x - width / 2, y - 16],
      [x - width / 2, y + 16],
      [x - width - offset, y - 17],
      [x + offset, y - 17],
      [x - width - offset, y + 17],
      [x + offset, y + 17],
    ];
    if (left) candidates.unshift(candidates.splice(1, 1)[0]);
    const spot =
      candidates.find(([a, b]) => {
        const box = [a - 3, b - px / 2 - 4, a + width + 3, b + px / 2 + 4];
        return (
          !(trip ? [...trip.markers] : major).some(
            (other) =>
              other !== n &&
              coords[other] &&
              collision(box, [
                coords[other][0] - 3,
                coords[other][1] - 3,
                coords[other][0] + 3,
                coords[other][1] + 3,
              ]),
          ) &&
          a > 3 &&
          a + width < w - 3 &&
          b > 14 &&
          b < h - 12 &&
          !occupied.some((z) => collision(box, z))
        );
      }) ||
      (hover === n
        ? [
            Math.min(w - width - 4, Math.max(4, x - width / 2)),
            Math.max(15, y - 19),
          ]
        : null);
    if (!spot) continue;
    const [a, b] = spot;
    occupied.push([a - 2, b - px / 2 - 3, a + width + 2, b + px / 2 + 3]);
    labels.push({ a, b, width, text, n, font: ctx.font, picked });
  }
  for (const { a, b, width, text, font, picked } of labels) {
    ctx.font = font;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "#fffffff5";
    ctx.lineWidth = 3.7;
    ctx.strokeText(text, a + 3, b);
    ctx.fillStyle = picked ? "#093b6a" : "#112e42";
    ctx.fillText(text, a + 3, b);
  }
  return { stationHits, lineHits, labels, occupied };
}

export function hitTest(hits, x, y) {
  if (!hits) return {};
  const label = hits.labels.find(
    (p) => S[p.n] && x >= p.a && x <= p.a + p.width && Math.abs(y - p.b) <= 9,
  );
  if (label) return { station: label.n };
  let min = Infinity,
    station;
  for (let p of hits.stationHits) {
    const distance = Math.hypot(p.x - x, p.y - y);
    if (distance < Math.max(7, p.radius + 4) && distance < min) {
      min = distance;
      station = p.n;
    }
  }
  if (station) return { station };
  let line;
  for (const { xy, l } of hits.lineHits) {
    for (let i = 1; i < xy.length; i++) {
      const [a, b] = xy[i - 1],
        dx = xy[i][0] - a,
        dy = xy[i][1] - b;
      const t = Math.min(
        1,
        Math.max(0, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)),
      );
      const d = Math.hypot(x - a - t * dx, y - b - t * dy);
      if (d < 6 && d <= min + 0.1) {
        line = l;
        min = d;
      }
    }
  }
  return { line };
}
export function fitView(w, h, c, names, insetMap = false) {
  const points = names.map(position).filter(Boolean);
  if (!points.length) return c;
  const base = { ...c, k: 1, x: 0, y: 0 };
  // Two iterations account for decreasing elevation exaggeration at larger zooms.
  for (let pass = 0; pass < 3; pass++) {
    const { project } = camera(w, h, base);
    const screen = points.map(project);
    const x = screen.map((p) => p[0]),
      y = screen.map((p) => p[1]);
    const loX = Math.min(...x),
      hiX = Math.max(...x),
      loY = Math.min(...y),
      hiY = Math.max(...y);
    if (pass < 2)
      base.k = Math.min(
        66 / camera(w, h, base).base,
        Math.max(
          1,
          base.k *
            Math.min(
              (w - (insetMap ? 54 : 130)) / Math.max(hiX - loX, 1),
              (h - (insetMap ? 114 : 180)) / Math.max(hiY - loY, 1),
            ),
        ),
      );
    else {
      base.x = w / 2 - (loX + hiX) / 2;
      base.y = h / 2 + (insetMap ? 16 : 0) - (loY + hiY) / 2;
    }
  }
  return base;
}

// Keep the ground plane beneath the view centre stable when turning a zoomed map.
export function turnView(w, h, c, angle, tilt) {
  const next = { ...c, angle, tilt };
  if (c.k === 1 && !c.x && !c.y) return next;
  const before = camera(w, h, c);
  const [ox, oy] = before.project([0, 0]);
  const x = (w / 2 - ox) / before.u,
    y = (h / 2 - oy) / (before.u * before.pitch);
  const point = [x * before.co + y * before.si, y * before.co - x * before.si];
  const [nx, ny] = camera(w, h, next).project(point);
  next.x += w / 2 - nx;
  next.y += h / 2 - ny;
  return next;
}

export function zoomAt(w, h, c, factor, x = w / 2, y = h / 2) {
  const cam = camera(w, h, c);
  const point = cam.unproject(x, y);
  // Follow the rendered slope under the pointer as exaggerated heights fade.
  if (cam.relief) {
    let best = 9;
    for (const v of Object.values(stations3D)) {
      const [px, py] = cam.project(v);
      const distance = Math.hypot(x - px, y - py);
      if (distance < best) {
        point[2] = v[2];
        best = distance;
      }
    }
    const elevation = point[2] ?? surface(...point);
    const shift = (elevation * cam.up * cam.relief) / cam.pitch;
    point[0] += cam.si * shift;
    point[1] += cam.co * shift;
    point[2] = elevation;
  }
  const next = {
    ...c,
    k: Math.max(0.65, Math.min(360 / cam.base, c.k * factor)),
  };
  const [a, b] = camera(w, h, next).project(point);
  next.x += x - a;
  next.y += y - b;
  return next;
}

// Keep local street detail and scale when entering fullscreen or rotating a phone.
export function resizeView(prev, w, h, initial) {
  if (!prev || prev.c.k < 6) return null;
  const { c } = prev,
    old = camera(prev.w, prev.h, c);
  const centre = old.unproject(prev.w / 2, prev.h / 2);
  const next = { ...initial, angle: c.angle, tilt: c.tilt };
  next.k = old.u / camera(w, h, next).base;
  const [x, y] = camera(w, h, next).project(centre);
  next.x = w / 2 - x;
  next.y = h / 2 - y;
  return next;
}

// A GPS fix is projected through the same height model and camera as a station.
// Never snap a traveller to a line or infer a location from the timetable.
export function followFix(w, h, c, fix, zoomIn = false) {
  const next = { ...c };
  if (zoomIn) next.k = Math.max(c.k, 16 / camera(w, h, c).base);
  const [x, y] = camera(w, h, next).project(xyz(fix.coords));
  next.x += w / 2 - x;
  next.y += h / 2 - y;
  return next;
}

export function drawFix(ctx, w, h, c, fix) {
  const cam = camera(w, h, c);
  const [x, y] = cam.project(xyz(fix.coords));
  const radius = (fix.accuracy / 111.32) * cam.u;
  ctx.save();
  if (radius > 9) {
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * cam.pitch, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#007aff26";
    ctx.fill();
  }
  disc(ctx, x, y, 14, "#007aff3d");
  disc(ctx, x, y, 10, "#fff");
  disc(ctx, x, y, 7, "#007aff");
  ctx.restore();
}
