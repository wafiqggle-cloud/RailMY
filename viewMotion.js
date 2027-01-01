import { camera, zoomAt } from "./terrain.js";

// Projection of a cached ground layer during a short manipulation. Text,
// station hit targets and line geometry always use the current camera.
export function preview(w, h, old, c, pad) {
  if (!old || old.tilt !== c.tilt || old.angle !== c.angle) return null;
  const a = camera(w, h, old),
    b = camera(w, h, c);
  const k = b.u / a.u;
  if (k > 1.56 || k < 0.68) return null;
  const [x, y] = b.project(a.unproject(0, 0));
  if (
    x > k * pad ||
    y > k * pad ||
    x + k * (w + pad) < w ||
    y + k * (h + pad) < h
  )
    return null;
  return { k, x, y };
}

export function sampleZoom(w, h, move, now) {
  const fraction = Math.min(1, Math.max(0, (now - move.start) / move.ms));
  if (fraction === 1) return move.to;
  const ease = 1 - (1 - fraction) ** 3;
  const factor = (move.to.k / move.from.k) ** ease;
  return zoomAt(w, h, move.from, factor, move.x, move.y);
}
