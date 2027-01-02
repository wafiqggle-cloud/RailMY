import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { transformSync } from "rolldown/utils";
import { createElement as h } from "react";
import { renderToStaticMarkup as markup } from "react-dom/server";
import { R, lines, operator } from "./engine.js";
import { tracks } from "./locations.js";

const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith(".jsx")) return next(url, context);
    const { code } = transformSync(
      "Component.jsx",
      readFileSync(new URL(url), "utf8"),
    );
    return { format: "module", source: code, shortCircuit: true };
  },
});
const { default: RailTiles, RapidChoices } = await import("./RailTiles.jsx");
const { default: Stock } = await import("./RollingStock.jsx");
hooks.deregister();

test("Every Rapid KL line selects a mapped route with its own termini and number", () => {
  let selected;
  const choices = () =>
    RapidChoices({ active: selected, select: (s) => (selected = s) }).props
      .children;
  const expected = Object.keys(lines).filter(
    (id) => operator(id) === "Rapid KL",
  );
  const ids = [];
  for (const button of choices()[1].props.children) {
    button.props.onClick();
    assert.equal(selected.ids.length, 1);
    const [id] = selected.ids;
    ids.push(id);
    assert.equal(selected.number, lines[id][0]);
    assert.deepEqual(selected.terminals, [tracks[id][0], tracks[id].at(-1)]);
    assert.ok(R[id].length > 1);
    const html = markup(h(RailTiles, { active: selected }));
    assert.ok(html.includes("<small>" + selected.name + "</small>"));
    assert.match(html, /aria-haspopup="dialog"/);
    assert.equal(
      choices()[1].props.children.filter((b) => b.props["aria-pressed"]).length,
      1,
    );
  }
  assert.deepEqual(ids.sort(), expected.sort());
  choices()[2].props.children[0].props.onClick();
  assert.deepEqual([...selected.ids].sort(), expected);
  choices()[2].props.children[1].props.onClick();
  assert.equal(selected, null);
});

test("Rapid KL has six rail illustrations, a separate bus and unique SVG paint references", () => {
  const train = (id) => markup(h(Stock, { name: id }));
  assert.equal(train("AG"), train("PH"));
  const trains = ["KJ", "SA", "MR", "AG", "KGL", "PYL"].map(train);
  assert.equal(new Set(trains).size, 6);
  assert.ok(!trains.includes(train("BRT")));
  const html = markup(h(RailTiles, {}));
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, ref] of html.matchAll(/url\(#([^)]+)\)/g))
    assert.ok(ids.includes(ref), ref);
  assert.match(html, /ec-batik/);
});

test("One train per dashboard card, with full coaches and a tail. Only the Rapid picker loops", () => {
  const names = [
    "KTM ETS",
    "KTM Intercity",
    "ECRL",
    "KJ",
    "AG",
    "PH",
    "SA",
    "KGL",
    "PYL",
    "MR",
  ];
  for (const name of names) {
    const html = markup(h(Stock, { name, moving: true }));
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, ref] of html.matchAll(/href="#([^"]+)"/g))
      assert(ids.has(ref), ref);
    const coaches = [...html.matchAll(/href="#[^"]+coach" x="(\d+)"/g)].map(
      (m) => +m[1],
    );
    assert(coaches.length >= 1, name);
    assert(
      coaches.every((x, i) => x === (coaches[1] || 0) * i),
      name,
    );
    assert.equal(
      [...html.matchAll(/href="#[^"]+cab"/g)].length,
      name === "KTM Intercity" ? 1 : 2,
    );
    assert.equal([...html.matchAll(/href="#[^"]+train"/g)].length, 1);
    assert.match(html, /data-length="[1-9]\d+"/);
    if (lines[name] && operator(name) === "Rapid KL") {
      const picker = markup(h(Stock, { name, moving: true, loop: true }));
      assert.match(
        picker,
        /--pitch:-(\d+)px[^>]+><use href="(#[^"]+train)"><\/use><use href="\2" x="\1"/,
      );
    }
    assert.doesNotMatch(markup(h(Stock, { name })), /stockRun/);
  }
  assert.doesNotMatch(markup(h(Stock, { name: "BRT", moving: true })), /coach/);
});
