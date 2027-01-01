import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";

export const source = "https://tiles.openfreemap.org/planet";
const rad = Math.PI / 180;
const east = (x) => 102 + x / 1000,
  north = (y) => 4 - y / 1000;
const col = (x, n) => ((east(x) + 180) * n) / 360;
const row = (y, n) =>
  ((1 - Math.asinh(Math.tan(north(y) * rad)) / Math.PI) * n) / 2;
const lon = (x, n) => ((x * 360) / n - 282) * 1000;
const lat = (y, n) =>
  (4 - Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / rad) * 1000;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const key = (z, x, y) => [z, x, y].join("/");
export function tileBounds({ z, x, y }) {
  const n = 2 ** z;
  return [lon(x, n), lat(y, n), lon(x + 1, n), lat(y + 1, n)];
}

// Select only tiles intersecting the rotated screen, prioritising its centre.
export function coverage(w, h, cam) {
  const { u, unproject, project } = cam;
  const z = clamp(Math.floor(Math.log2((360000 * u) / 345)), 6, 14),
    n = 2 ** z;
  const corners = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ].map((p) => unproject(...p));
  const xs = corners.map(([x]) => col(x, n)),
    ys = corners.map(([, y]) => row(clamp(y, -4500, 3800), n));
  const tiles = [];
  for (
    let x = Math.max(Math.floor(col(-3100, n)), Math.floor(Math.min(...xs)));
    x <= Math.min(Math.floor(col(2900, n)), Math.floor(Math.max(...xs)));
    x++
  ) {
    for (
      let y = Math.floor(Math.min(...ys));
      y <= Math.floor(Math.max(...ys));
      y++
    ) {
      const tile = { z, x, y, key: key(z, x, y) };
      const [a, b, c, d] = tileBounds(tile);
      const pos = [
        [a, b],
        [c, b],
        [c, d],
        [a, d],
      ].map(project);
      if (
        pos.every(([x]) => x < 0) ||
        pos.every(([x]) => x > w) ||
        pos.every(([, y]) => y < 0) ||
        pos.every(([, y]) => y > h + 50)
      )
        continue;
      const [i, j] = project([(a + c) / 2, (b + d) / 2]);
      tile.distance = Math.hypot(i - w / 2, j - h / 2);
      tiles.push(tile);
    }
  }
  return tiles.sort((a, b) => a.distance - b.distance);
}

const roads = {
  path: [1.2, "#fff", "#cdd3ce"],
  service: [2, "#fff", "#d8d9d2"],
  minor: [3.5, "#fff", "#ced3cf"],
  tertiary: [4, "#fff", "#c9ccc5"],
  secondary: [5, "#fff9db", "#d8c9a6"],
  primary: [6, "#ffe4a2", "#dbbb74"],
  trunk: [6.5, "#ffcd80", "#d5a45a"],
  motorway: [7, "#ffbd74", "#d69b5e"],
};
const land = {
  grass: "#c9e9bf",
  meadow: "#d6ebc5",
  wood: "#acd9b1",
  forest: "#aedab4",
  park: "#c4e8b8",
  garden: "#c4e6b9",
  farmland: "#e6eccd",
  cemetery: "#cadec4",
  industrial: "#e6e1e7",
  residential: "#ebece6",
  hospital: "#f5e4de",
  school: "#ede7d6",
  university: "#eae4d6",
  sand: "#f3ebd3",
  pitch: "#b6dfc3",
};
const extent = 4096;
// Store vector paths in tile space, so zoom and tilt never rescale a bitmap.
export function decodeTile(data, z) {
  const { layers } = new VectorTile(new PbfReader(new Uint8Array(data)));
  const paths = new Map(),
    names = [];
  function merge(style, rings) {
    if (!paths.has(style)) paths.set(style, new Path2D());
    const path = paths.get(style);
    for (const ring of rings) {
      if (ring.length < 2) continue;
      path.moveTo(ring[0].x, ring[0].y);
      for (let i = 1; i < ring.length; i++) path.lineTo(ring[i].x, ring[i].y);
    }
  }
  for (const id of [
    "landuse",
    "landcover",
    "park",
    "water",
    "waterway",
    "transportation",
    "building",
    "transportation_name",
    "place",
    "poi",
  ]) {
    const layer = layers[id];
    if (!layer || (id === "poi" && z < 14)) continue;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i),
        p = f.properties,
        k = p.class;
      let style;
      if (id === "transportation") {
        if (
          f.type !== 2 ||
          !(Object.hasOwn(roads, k) || k === "rail" || k === "transit")
        )
          continue;
        if ((k === "path" || k === "service") && z < 13) continue;
        style = k === "transit" ? "rail" : k;
      } else if (id === "building") {
        if (f.type !== 3 || p.hide_3d) continue;
        const h = Number(p.render_height) || 0;
        style = h >= 50 ? "tower" : h >= 14 ? "block" : "building";
      } else if (id === "water" || id === "waterway") style = id;
      else if (id === "park") style = land.park;
      else if (id === "transportation_name" || id === "place" || id === "poi") {
        if (!p.name || p.name.length > 52) continue;
        if (
          id === "poi" &&
          (![
            "hospital",
            "school",
            "university",
            "college",
            "mall",
            "library",
            "museum",
            "attraction",
            "town_hall",
            "stadium",
            "park",
            "shopping_centre",
          ].includes(p.subclass) ||
            f.type !== 1)
        )
          continue;
        if (
          id === "place" &&
          ![
            "city",
            "town",
            "village",
            "suburb",
            "neighbourhood",
            "quarter",
          ].includes(k)
        )
          continue;
        if (
          id === "transportation_name" &&
          (f.type !== 2 || !Object.hasOwn(roads, k))
        )
          continue;
        style = "name";
      } else if (Object.hasOwn(land, k)) style = land[k];
      if (!style) continue;
      const rings = f.loadGeometry();
      if (f.extent !== extent)
        for (const r of rings)
          for (const point of r) {
            point.x *= extent / f.extent;
            point.y *= extent / f.extent;
          }
      if (style !== "name") {
        merge(style, rings);
        continue;
      }
      const rank =
        id === "place" ? 0 : id === "poi" ? 2 : roads[k][0] >= 5 ? 1 : 3;
      for (const r of rings) {
        let a = r[0],
          b = r[0],
          length = -1;
        if (f.type === 2) {
          for (let j = 1; j < r.length; j++) {
            const d = Math.hypot(r[j].x - r[j - 1].x, r[j].y - r[j - 1].y);
            if (d > length) {
              a = r[j - 1];
              b = r[j];
              length = d;
            }
          }
        }
        if (a)
          names.push({
            text: p.name,
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            dx: b.x - a.x,
            dy: b.y - a.y,
            rank,
          });
      }
    }
  }
  return { paths, names };
}

function paintTile(ctx, cam, tile, layer, labels) {
  const { u, project, si, co, pitch, up } = cam;
  const [x, y, x2, y2] = tileBounds(tile),
    [ox, oy] = project([x, y]);
  const sx = ((x2 - x) * u) / extent,
    sy = ((y2 - y) * u) / extent;
  const a = co * sx,
    b = si * pitch * sx,
    c = -si * sy,
    d = co * pitch * sy;
  ctx.save();
  ctx.transform(a, b, c, d, ox, oy);
  ctx.beginPath();
  ctx.rect(-0.25 / sx, -0.25 / sy, extent + 0.5 / sx, extent + 0.5 / sy);
  ctx.clip();
  ctx.fillStyle = "#f2f2ec";
  ctx.fillRect(-1, -1, extent + 2, extent + 2);
  ctx.lineJoin = ctx.lineCap = "round";
  const { paths, names } = layer;
  function fill(path, color) {
    ctx.fillStyle = color;
    ctx.fill(path);
  }
  function stroke(path, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width / sx;
    ctx.stroke(path);
  }
  for (const [k, path] of paths) if (k[0] === "#") fill(path, k);
  if (paths.has("water")) fill(paths.get("water"), "#a8d7ec");
  if (paths.has("waterway")) stroke(paths.get("waterway"), "#a8d7ec", 2);
  const scale = clamp(Math.sqrt(u / 18), 0.58, 3);
  for (const outline of [true, false]) {
    for (const [name, [width, color, border]] of Object.entries(roads)) {
      if (!paths.has(name)) continue;
      stroke(
        paths.get(name),
        outline ? border : color,
        width * scale + (outline ? 1.55 : 0),
      );
    }
  }
  if (paths.has("rail")) stroke(paths.get("rail"), "#a8aeb4", 1.4 * scale);
  for (const [type, height] of [
    ["building", 4],
    ["block", 14],
    ["tower", 50],
  ]) {
    if (!paths.has(type)) continue;
    const path = paths.get(type);
    // Heights are schematic groups, capped to keep streets and stations visible.
    const lift = Math.min((up * u * height) / 111, 24);
    if (lift > 0.45) {
      fill(path, "#acb7c0");
      ctx.transform(
        1,
        0,
        0,
        1,
        (-si * lift) / (sx * pitch),
        (-co * lift) / (sy * pitch),
      );
      // Project walls from every footprint, even on rotated views.
      const steps = Math.ceil(lift / 1.5);
      for (let i = 1; i < steps; i++) {
        ctx.save();
        const shift = (lift * i) / steps;
        ctx.translate((si * shift) / (sx * pitch), (co * shift) / (sy * pitch));
        fill(path, "#adb9c2");
        ctx.restore();
      }
    }
    fill(path, type === "building" ? "#d8dfe4" : "#e7ebef");
    stroke(path, "#a8b4bd", 0.7);
    if (lift > 0.45)
      ctx.translate((si * lift) / (sx * pitch), (co * lift) / (sy * pitch));
  }
  ctx.restore();
  for (const { text, x: tx, y: ty, dx, dy, rank } of names) {
    if ((rank === 3 && u < 21) || (rank === 2 && u < 40)) continue;
    const x = ox + tx * a + ty * c,
      y = oy + tx * b + ty * d;
    let angle = Math.atan2(dx * b + dy * d, dx * a + dy * c);
    if (angle > Math.PI / 2) angle -= Math.PI;
    if (angle < -Math.PI / 2) angle += Math.PI;
    labels.push({ text, x, y, angle, rank });
  }
}

export function paintLabels(ctx, labels, w, h, reserved) {
  const seen = new Set();
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const { text, x, y, angle, rank } of labels.sort(
    (a, b) => a.rank - b.rank,
  )) {
    if (x < 16 || x > w - 16 || y < 30 || y > h - 23 || seen.has(text))
      continue;
    ctx.font =
      (rank === 0 ? "650 13" : "550 11") +
      'px "Inter Variable", Arial, sans-serif';
    const len = ctx.measureText(text).width / 2 + 6;
    const dx = len * Math.abs(Math.cos(angle)) + 7,
      dy = len * Math.abs(Math.sin(angle)) + 8;
    if (
      x < dx ||
      x > w - dx ||
      reserved.some(
        ([l, t, r, b]) => x + dx > l && x - dx < r && y + dy > t && y - dy < b,
      )
    )
      continue;
    reserved.push([x - dx, y - dy, x + dx, y + dy]);
    seen.add(text);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = "#ffffffed";
    ctx.lineWidth = 3;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = rank === 0 ? "#395859" : rank === 2 ? "#695878" : "#5b5c60";
    ctx.fillText(text, 0, 0);
    ctx.restore();
    if (seen.size > 80) break;
  }
  ctx.restore();
}

export function paintStreets(ctx, cam, tiles, cache) {
  const labels = [];
  for (const t of tiles) {
    const layer = cache.get(t.key);
    if (layer) paintTile(ctx, cam, t, layer, labels);
  }
  return labels;
}

// Request visible tiles after a short pause in zooming. Preserve the last good
// level until the new one is ready and never retain an unbounded map history.
export function streetLayer(refresh, report) {
  let template,
    dead = false,
    wanted = [],
    timer,
    signature = "",
    previous = [],
    status;
  const cache = new Map(),
    pending = new Map(),
    failed = new Set();
  const controller = new AbortController();
  const signal = () =>
    AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
  function tell(msg) {
    if (!dead && status !== msg) {
      status = msg;
      report(msg);
    }
  }
  function check() {
    if (dead) return;
    const missing = wanted.filter((t) => !cache.has(t.key));
    const error = missing.some((t) => failed.has(t.key));
    tell(
      !wanted.length
        ? "off"
        : error
          ? "error"
          : missing.length
            ? "loading"
            : "ready",
    );
    while (cache.size > Math.max(32, wanted.length + 4))
      cache.delete(cache.keys().next().value);
    refresh();
  }
  async function load() {
    if (dead || !wanted.length || globalThis.navigator?.onLine === false)
      return;
    try {
      if (!template) {
        const res = await fetch(source, { signal: signal() });
        if (!res.ok) throw Error();
        const url = (await res.json()).tiles[0];
        if (!url.startsWith(source + "/")) throw Error();
        template = url;
      }
    } catch {
      if (!dead && wanted.length) tell("error");
      return;
    }
    if (dead) return;
    check();
    for (const tile of wanted) {
      if (pending.size >= 5) return;
      const { x, y, z, key } = tile;
      if (cache.has(key) || pending.has(key) || failed.has(key)) continue;
      const abort = new AbortController();
      pending.set(key, abort);
      const url = template
        .replace("{z}", z)
        .replace("{x}", x)
        .replace("{y}", y);
      fetch(url, { signal: AbortSignal.any([signal(), abort.signal]) })
        .then(async (res) => {
          if (!res.ok) throw Error();
          const data = await res.arrayBuffer();
          if (!dead && !abort.signal.aborted)
            cache.set(key, decodeTile(data, z));
        })
        .catch(() => {
          if (!abort.signal.aborted) failed.add(key);
        })
        .finally(() => {
          pending.delete(key);
          if (!dead && !abort.signal.aborted) load();
        });
    }
  }
  function request(tiles) {
    const sig = tiles.map((t) => t.key).join(",");
    if (sig === signature) return;
    signature = sig;
    wanted = tiles;
    clearTimeout(timer);
    failed.clear();
    const keys = new Set(tiles.map((t) => t.key));
    for (const [key, abort] of pending) if (!keys.has(key)) abort.abort();
    for (const { key } of tiles)
      if (cache.has(key)) {
        const tile = cache.get(key);
        cache.delete(key);
        cache.set(key, tile);
      }
    if (!tiles.length) {
      previous = [];
      tell("off");
      return;
    }
    if (tiles.some((t) => !cache.has(t.key))) {
      tell("loading");
      timer = setTimeout(load, 120);
    } else tell("ready");
  }
  return {
    draw(ctx, w, h, cam, c, fallback) {
      const tiles = c.k >= 6 ? coverage(w, h, cam) : [];
      request(tiles);
      if (!tiles.length) {
        fallback?.();
        return [];
      }
      if (tiles.some((t) => !cache.has(t.key))) fallback?.();
      if (tiles.every((t) => cache.has(t.key))) previous = tiles;
      else if (
        previous.length &&
        Math.abs(previous[0].z - tiles[0].z) <= 1 &&
        previous[0].z !== tiles[0].z
      ) {
        const labels = paintStreets(ctx, cam, previous, cache);
        if (!tiles.some((t) => cache.has(t.key))) return labels;
      }
      return paintStreets(ctx, cam, tiles, cache);
    },
    retry() {
      signature = "";
      template = null;
      refresh();
    },
    dispose() {
      dead = true;
      clearTimeout(timer);
      controller.abort();
      cache.clear();
    },
  };
}
