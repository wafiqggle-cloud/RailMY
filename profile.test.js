import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { transformSync } from "rolldown/utils";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { startTrial } from "./companion.js";

// Run the actual JSX in Node without requiring browser APIs or a dev server.
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith(".jsx")) return next(url, context);
    const jsx = readFileSync(new URL(url), "utf8");
    const { code } = transformSync("Component.jsx", jsx);
    return { format: "module", source: code, shortCircuit: true };
  },
});
const { default: Companion } = await import("./Companion.jsx");
hooks.deregister();

function render(state) {
  return renderToStaticMarkup(
    createElement(Companion, {
      c: { panel: "settings", prefs: {}, history: [], ...state },
      Dialog: ({ children }) => children,
    }),
  );
}

test("Free profile groups travel information and shows one membership entry", () => {
  const html = render({});
  assert.match(html, /Travel information/);
  assert.match(html, /KTMB timetables/);
  assert.match(html, /OpenStreetMap contributors/);
  assert.equal(html.match(/RailMY\+/g)?.length, 1);
  assert.doesNotMatch(
    html,
    /sandbox|GTFS|\.zip|Smart commute|Travel insights|Favourite stations/i,
  );
});

test("Plus profile retains trip tools, favourites and Malay menu labels", () => {
  const html = render({
    plus: true,
    prefs: { language: "ms", favorites: ["KL Sentral"] },
  });
  for (const label of [
    "KL Sentral",
    "Tetapan",
    "Ulang-alik",
    "Statistik perjalanan",
    "Urus RailMY+",
    "Maklumat perjalanan",
  ])
    assert.ok(html.includes(label));
});

test("Only offer trial choices when a customer can start a trial", () => {
  const panel = "plus";
  const fresh = render({ panel });
  assert.match(fresh, /No payment or automatic renewal/);
  assert.match(fresh, /14-day free trial/);
  assert.match(fresh, /RM3.90/);
  assert.match(fresh, /RM34.90/);
  const membership = startTrial("monthly");
  const active = render({ panel, plus: true, membership });
  const ended = render({
    panel,
    membership: { ...membership, cancelled: true },
  });
  assert.match(active, /End trial now/);
  assert.match(ended, /trial has ended/);
  assert.doesNotMatch(active + ended, /priceOption|14-day free trial/);
  assert.doesNotMatch(fresh + active + ended, /sandbox/i);
});
