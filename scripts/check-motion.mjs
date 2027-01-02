// Run with a production build via npm run preview.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const errors = [];
try {
  const page = await browser.newPage({
    reducedMotion: "no-preference",
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date("2027-01-02T00:22:00Z"));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const closed = (selector) =>
    page.locator(selector).waitFor({ state: "hidden" });
  await page.goto(
    new URL("?view=planner", process.env.URL || "http://localhost:4173").href,
  );
  await page.locator(".boardRow").first().waitFor();
  // Record animation starts instead of relying on specific frame timings.
  await page.evaluate(() => {
    window.effects = [];
    for (const type of ["animationstart", "transitionrun"])
      document.addEventListener(
        type,
        (e) => {
          window.effects.push([
            e.animationName || e.propertyName,
            e.pseudoElement,
          ]);
        },
        true,
      );
  });
  const tiles = page.locator(".railTiles > button");
  const choreography = await tiles.evaluateAll((items) =>
    items.map((n) => [
      getComputedStyle(n).animationName,
      getComputedStyle(n).animationDelay,
    ]),
  );
  assert.deepEqual(
    choreography.map(([name, delay]) => [
      name,
      Math.round(parseFloat(delay) * 1000),
    ]),
    [110, 165, 220, 275].map((ms) => ["tile-arrive", ms]),
  );
  const rapid = page.locator('.railTiles button[aria-haspopup="dialog"]');
  assert.equal(await rapid.locator(".stockRun").count(), 0);
  // Dashboard trains enter once, then wait for selection. The map must
  // still be unfiltered while even the last few pixels of the tail remain.
  const checkBrakes = async (parked, count) => {
    assert.deepEqual(
      await parked.evaluateAll((runs) =>
        runs.map((run) => {
          const css = getComputedStyle(run);
          return [
            css.animationName,
            css.animationIterationCount,
            run.childElementCount,
          ];
        }),
      ),
      Array(count).fill(["train-brake", "1", 1]),
    );
    await parked.evaluateAll((runs) =>
      Promise.all(
        runs.flatMap((run) => run.getAnimations().map((a) => a.finished)),
      ),
    );
  };
  await checkBrakes(page.locator(".railTiles .stockRun"), 3);
  const startExit = async (card) => {
    await card.click();
    const departure = await card.locator(".stockRun").evaluate((run) => {
      const [exit] = run.getAnimations();
      exit.pause();
      const position = (progress) => {
        exit.currentTime = progress * exit.effect.getTiming().duration;
        return -new DOMMatrix(getComputedStyle(run).transform).m41;
      };
      return [
        position(0),
        position(0.5),
        position(0.98),
        Number(run.dataset.length),
      ];
    });
    const [start, half, tail, length] = departure;
    assert(start === 0 && half > 0 && half < length / 2);
    assert(tail > length * 0.9 && tail < length);
    assert.equal(await card.getAttribute("aria-busy"), "true");
    assert.equal(await card.getAttribute("aria-pressed"), "false");
  };
  const ecrl = tiles.nth(1);
  await startExit(ecrl);
  await ecrl
    .locator(".stockRun")
    .evaluate((run) => run.getAnimations()[0].play());
  await ecrl.locator(".stockRun").waitFor({ state: "hidden" });
  assert.equal(await ecrl.getAttribute("aria-pressed"), "true");
  await ecrl.click();
  await tiles.first().click();
  await page.keyboard.press("Escape");
  assert.equal(
    await page
      .locator('.railTiles :is([aria-busy="true"],[aria-pressed="true"])')
      .count(),
    0,
  );
  const swap = button("Swap stations");
  await swap.hover({ position: { x: 34, y: 16 } });
  await page.waitForFunction(() =>
    document.querySelector(".swap[data-magnet]"),
  );
  assert(
    await swap.evaluate(
      (n) => parseFloat(n.style.getPropertyValue("--pull-x")) > 0,
    ),
  );
  await page.mouse.down();
  await swap.locator(".tapWave").waitFor({ state: "attached" });
  await page.mouse.up();
  await page.mouse.move(1, 1);
  await page.waitForFunction(
    () => !document.querySelector(".swap[data-magnet]"),
  );
  await swap.locator(".tapWave").waitFor({ state: "detached" });
  const select = page.locator(".boardTitle select");
  if (
    await select.evaluate(
      (n) => getComputedStyle(n).appearance === "base-select",
    )
  ) {
    // Picker transitions live in the browser's shadow tree. Read the
    // visible picker directly rather than relying on DOM event bubbling.
    await select.evaluate((n) => {
      window.pickerSamples = [];
      function sample() {
        const style = getComputedStyle(n, "::picker(select)");
        if (n.matches(":open"))
          window.pickerSamples.push(Number(style.opacity));
        if (window.pickerSamples.at(-1) !== 1 && n.isConnected)
          requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await select.click();
    await page.waitForFunction(() => window.pickerSamples.at(-1) === 1);
    assert(await page.evaluate(() => window.pickerSamples.some((v) => v < 1)));
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    assert.notEqual(await select.inputValue(), "KL Sentral");
    await select.selectOption("KL Sentral");
  }
  const row = page.locator("button.boardRow").first();
  await row.click();
  await page.locator(".calls").waitFor();
  await row.evaluate((b) => {
    b.click();
    setTimeout(() => b.click(), 45);
  });
  await page.waitForTimeout(360);
  assert.equal(await row.getAttribute("aria-expanded"), "true");
  assert(await page.locator(".calls").isVisible());
  await row.click();
  await closed(".calls");
  await button("View all").click();
  await page.waitForFunction(
    () => document.querySelectorAll("button.boardRow").length > 4,
  );
  await button("Show less").click();
  await page.waitForFunction(
    () => document.querySelectorAll("button.boardRow").length === 4,
  );
  await button("Layers").click();
  await button("Close panel").click();
  await button("Layers").click();
  await page.waitForTimeout(280);
  assert(await button("Close panel").isVisible());
  await page.keyboard.press("Escape");
  await closed(".panel");
  await rapid.click();
  await page.locator(".fleetPicker[open]").waitFor();
  await page
    .locator(".fleetOptions button")
    .last()
    .evaluate((n) => Promise.all(n.getAnimations().map((a) => a.finished)));
  const choices = page.locator(".fleetOptions button");
  await checkBrakes(choices.locator(".stockRun"), 8);
  await startExit(choices.first());
  assert.equal(await rapid.getAttribute("aria-pressed"), "false");
  // Dismissing midway must never select a route later.
  await page.keyboard.press("Escape");
  await closed(".fleetPicker");
  const panelStill = () =>
    page
      .locator(".fleetOptions .stockRun")
      .evaluateAll((runs) =>
        runs.every((run) => run.getAnimations().length === 0),
      );
  assert(await panelStill());
  assert.equal(await rapid.getAttribute("aria-pressed"), "false");

  // Projected track coordinates should stay fixed across filter changes.
  // Record the canvas paths, ignoring paint order and colour changes.
  const terrain = page.locator("canvas.terrain");
  await terrain.evaluate((el) => {
    const ctx = el.getContext("2d");
    const { drawImage, moveTo } = ctx;
    ctx.drawImage = function (...args) {
      window.railStarts = new Set();
      return drawImage.apply(this, args);
    };
    ctx.moveTo = function (x, y) {
      window.railStarts.add([x, y].join(","));
      return moveTo.call(this, x, y);
    };
  });
  await button("Rotate right").click();
  await terrain.press("=");
  await page.waitForTimeout(350);
  await terrain.press("ArrowRight");
  const projection = () =>
    page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      return [...window.railStarts].sort();
    });
  const before = await projection();
  assert(before.length > 5);
  await rapid.click();
  await checkBrakes(choices.locator(".stockRun"), 8);
  await startExit(choices.first());
  assert.equal(await rapid.getAttribute("aria-pressed"), "false");
  assert(await page.locator(".fleetPicker").isVisible());
  await choices
    .first()
    .locator(".stockRun")
    .evaluate((run) => run.getAnimations()[0].play());
  await closed(".fleetPicker");
  assert.equal(await rapid.getAttribute("aria-pressed"), "true");
  assert.equal(await rapid.locator(".stockRun").count(), 0);
  assert.deepEqual(await projection(), before);
  await tiles.first().click();
  await tiles.first().locator(".stockRun").waitFor({ state: "hidden" });
  assert.deepEqual(await projection(), before);
  await tiles.first().click();
  assert.deepEqual(await projection(), before);
  await button("Saved trips").click();
  await button("Journey planner").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Profile").click();
  const group = page
    .locator(".profileGroup")
    .filter({ has: page.locator("select") })
    .first();
  await group.locator("summary").click();
  const language = group.locator("select").first();
  await language.waitFor();
  if (
    await language.evaluate(
      (n) => getComputedStyle(n).appearance === "base-select",
    )
  ) {
    await language.click();
    await page.waitForFunction(
      () => !!document.querySelector("dialog select:open"),
    );
    await page.keyboard.press("Escape");
    assert(await page.locator(".dialog").isVisible());
  }
  await group.locator("summary").click();
  await language.waitFor({ state: "hidden" });
  await button("Close").click();
  await closed("dialog.dialog");
  const modes = page.locator(".modes");
  const modeAligned = () =>
    modes.evaluate((group) => {
      const button = group.querySelector('[aria-pressed="true"]');
      const pill = group.querySelector(".modePill");
      const label = [...pill.children].find(
        (n) => n.dataset.label === button.textContent,
      );
      return (
        label.offsetLeft === button.offsetLeft &&
        label.offsetWidth === button.offsetWidth &&
        getComputedStyle(pill).clipPath === pill.style.clipPath
      );
    });
  await button("Diagram").click();
  await button("Malaysia 3D").click();
  await modes
    .locator(".modePill")
    .evaluate((p) => Promise.all(p.getAnimations().map((a) => a.finished)));
  assert(await modeAligned());
  const effects = await page.evaluate(() => window.effects);
  const names = new Set(effects.map(([key]) => key));
  console.log("Transitions:", [...names]);
  for (const name of [
    "impact",
    "train-brake",
    "clip-path",
    "touch-light",
    "tile-arrive",
    "grid-template-rows",
    "reveal",
    "sheet-in",
    "backdrop-in",
  ])
    assert(names.has(name), name);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    window.effects = [];
  });
  await button("Diagram").click();
  await button("Malaysia 3D").click();
  assert.equal(
    await page
      .locator(".railTiles .stockRun")
      .first()
      .evaluate((n) => n.getAnimations().length),
    0,
  );
  assert(await modeAligned());
  await rapid.click();
  assert(await panelStill());
  await page.locator(".fleetOptions button").first().click();
  await closed(".fleetPicker");
  assert.equal(await rapid.getAttribute("aria-pressed"), "true");
  assert.equal(await rapid.locator(".stockRun").count(), 0);
  await button("From").click();
  await page.keyboard.press("Escape");
  await closed("dialog.dialog");
  assert.deepEqual(await page.evaluate(() => window.effects), []);
  const touch = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
  });
  touch.on("pageerror", (e) => errors.push(e.message));
  touch.setDefaultTimeout(6000);
  await touch.goto(page.url());
  await touch.locator(".swap").tap();
  assert.equal(await touch.locator("[data-magnet]").count(), 0);
  await touch.locator(".swap .tapWave").waitFor({ state: "attached" });
  await touch.locator(".swap .tapWave").waitFor({ state: "detached" });
  const mobileTrain = touch.locator(".railTiles > button").nth(2);
  await mobileTrain.tap();
  await mobileTrain.locator(".stockRun").waitFor({ state: "hidden" });
  assert.equal(await mobileTrain.getAttribute("aria-pressed"), "true");
  await touch.emulateMedia({ reducedMotion: "reduce" });
  const express = touch.locator(".railTiles > button").nth(1);
  await express.tap();
  assert.equal(await express.getAttribute("aria-pressed"), "true");
  assert.equal(await express.getAttribute("aria-busy"), null);
  await touch.locator(".swap").tap();
  assert.equal(await touch.locator(".tapWave").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Menus, rapid reversals, keyboard controls, mobile sheets and reduced motion passed",
  );
} finally {
  console.log(errors);
  await browser.close();
}
