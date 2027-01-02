// RailMY HyperFrames V3. Seek directly from elapsed seconds to avoid a video decoder.
export const duration = 2.6;
export function createScene(root) {
  const depart = 0,
    braking = 1.1,
    stop = 1.2;
  const train = root.getElementById("train"),
    body = root.getElementById("shell");
  const sweep = root.getElementById("sweep");
  const clamp = (x) => Math.max(0, Math.min(x, 1));
  const progress = (t, a, b) => clamp((t - a) / (b - a));
  const smooth = (x) => x * x * (3 - 2 * x);
  const slope = 0.105,
    intercept = 495,
    rail = (x) => intercept + slope * x;
  // Acceleration in projected track space, then a velocity-matched emergency stop.
  function approach(t) {
    const u = progress(t, depart, braking);
    const brake = progress(t, braking, stop);
    // Match the approach speed at brake onset, then remove it in six frames.
    const acceleration = 0.4;
    const runOut =
      ((1 + acceleration) * (stop - braking)) / (2 * (braking - depart));
    return (
      ((1 - acceleration) * u +
        acceleration * u * u +
        runOut * brake * (2 - brake)) /
      (1 + runOut)
    );
  }
  function pose(t) {
    const p = approach(t),
      s = 0.37 + 0.63 * p;
    const x = -155 + 1350 * p - 1195 * s;
    return { s, x, y: intercept * (1 - s) + slope * x };
  }
  const puffs = [];
  // Emit from wheel contacts. Each puff keeps its own release position as
  // the train moves forward, rising and drifting back in the wake.
  const ns = "http://www.w3.org/2000/svg";
  let seed = 87731;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (const [origin, delay, count, size, layer] of [
    [503, 0.0, 11, 0.78, "haze"],
    [386, 0.009, 10, 0.91, "haze"],
    [215, 0.023, 9, 1.26, "haze"],
    [114, 0.036, 8, 1.08, "haze"],
    [390, 0.012, 6, 0.49, "mist"],
    [282, 0.02, 5, 0.61, "mist"],
    [148, 0.042, 6, 0.64, "mist"],
    [652, 0.003, 4, 0.36, "mist"],
  ]) {
    for (let i = 0; i < count; i++) {
      const birth = braking + delay + (i / count) * 0.18 + random() * 0.015;
      const v = pose(Math.min(birth, stop));
      const x = v.x + origin * v.s;
      const front = layer === "mist";
      const el = root.ownerDocument.createElementNS(ns, "use");
      el.setAttribute("href", "#puffShape");
      root.getElementById(layer).appendChild(el);
      puffs.push({
        el,
        birth,
        x,
        y: rail(x) - 3 + random() * 8,
        life: (front ? 0.59 : 0.79) + random() * 0.38,
        side: (front ? 54 : 78) + random() * 100,
        rise: (front ? 22 : 82) + random() * (front ? 36 : 116),
        size: size * (0.59 + random() * 0.68),
        spin: random() * 60 - 30,
        opacity: front ? 0.72 : 0.87,
        flatten: front ? 0.64 : 1.04,
      });
    }
  }
  return function frame(t) {
    const v = pose(t);
    train.setAttribute(
      "transform",
      "matrix(" + v.s + " 0 0 " + v.s + " " + v.x + " " + v.y + ")",
    );
    // The wheels lock first. Cab pitch and suspension rebound resolve independently.
    const dive =
      smooth(progress(t, braking, stop + 0.015)) *
        (1 - smooth(progress(t, stop + 0.015, stop + 0.15))) -
      0.2 * Math.sin(Math.PI * progress(t, stop + 0.15, stop + 0.295));
    const surge =
      smooth(progress(t, braking + 0.012, stop + 0.008)) *
        (1 - smooth(progress(t, stop + 0.008, stop + 0.142))) -
      0.15 * Math.sin(Math.PI * progress(t, stop + 0.142, stop + 0.28));
    body.setAttribute(
      "transform",
      "translate(" +
        surge * 12 +
        " " +
        dive * 1.9 +
        ") rotate(" +
        dive * 0.68 +
        " 535 496)",
    );
    const flash = progress(t, braking * 0.63, braking * 0.98);
    sweep.setAttribute(
      "transform",
      "translate(" + (1105 - 630 * flash) + " 0)",
    );
    sweep.setAttribute("opacity", Math.sin(Math.PI * flash));
    for (const p of puffs) {
      const u = progress(t, p.birth, p.birth + p.life);
      if (u === 0 || u === 1) {
        if (p.hidden) continue;
        p.hidden = true;
        p.el.setAttribute("transform", "translate(100 490) scale(0)");
        p.el.setAttribute("opacity", 0);
        continue;
      }
      p.hidden = false;
      const x = p.x - p.side * (1 - (1 - u) ** 2);
      const y = p.y - p.rise * (u * 0.46 + u * u * 0.54);
      const size = p.size * (0.075 + 1.08 * (1 - (1 - u) ** 2));
      p.el.setAttribute(
        "transform",
        "translate(" +
          x +
          " " +
          y +
          ") rotate(" +
          p.spin * u +
          ") scale(" +
          size +
          " " +
          size * p.flatten +
          ")",
      );
      p.el.setAttribute(
        "opacity",
        p.opacity *
          smooth(progress(u, 0, 0.13)) *
          (1 - smooth(progress(u, 0.23, 1))),
      );
    }
  };
}
