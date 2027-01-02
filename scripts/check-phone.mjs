// Run after npm run build and npm run preview. Install Playwright WebKit
// for the iPhone checks. Set ENGINE=chromium for a second engine.
import { webkit, chromium, devices } from "playwright";
import assert from "node:assert/strict";

const browser =
  process.env.ENGINE === "chromium"
    ? await chromium.launch({
        executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
        args: ["--no-sandbox"],
      })
    : await webkit.launch();
const page = await browser.newPage({
  ...devices["iPhone 13"],
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(12000);
const button = (name) => page.getByRole("button", { name, exact: true });
const settle = () =>
  page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
  });
const screen = async (width, height, top, bottom, side = 0) => {
  await page.setViewportSize({ width, height });
  await page.evaluate(
    ({ top, bottom, side }) => {
      const css = document.documentElement.style;
      for (const [key, n] of Object.entries({
        top,
        bottom,
        left: side,
        right: side,
      }))
        css.setProperty("--safe-" + key, n + "px");
      document.querySelector("main").scrollTop = 0;
    },
    { top, bottom, side },
  );
  await settle();
};
try {
  await page.goto(
    new URL("?view=planner", process.env.URL || "http://localhost:4173").href,
  );
  await page.locator("canvas.terrain").waitFor();
  for (const dims of [
    [390, 844, 47, 34],
    [375, 667, 0, 0],
    [320, 568, 0, 0],
    [430, 932, 59, 34],
    [667, 375, 0, 0],
    [844, 390, 0, 21, 47],
    [932, 430, 0, 21, 59],
  ]) {
    await screen(...dims);
    const issues = await page.evaluate(([width, height, top, bottom, side]) => {
      const issues = [];
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      const overlap = (a, b) =>
        a.left < b.right &&
        b.left < a.right &&
        a.top < b.bottom &&
        b.top < a.bottom;
      for (const s of [
        "header",
        "nav",
        "main",
        ".inner",
        ".map",
        ".modes",
        ".railTiles",
        ".board",
      ]) {
        const n = document.querySelector(s);
        if (n.scrollWidth > n.clientWidth + 1) issues.push(s + " overflows");
      }
      for (const s of [
        "nav button",
        ".brand",
        ".railAccount",
        ".map .modes",
        ".maptop",
        ".zoom",
        ".legend",
        ".orbit",
      ]) {
        const b = rect(s);
        if (b.left < side - 1 || b.right > width - side + 1)
          issues.push(s + " unsafe horizontal");
        if (
          (width > height || s === "nav button" || s === ".brand") &&
          (b.top < top - 1 || b.bottom > height - bottom + 1)
        )
          issues.push(s + " unsafe vertical");
      }
      if (
        overlap(rect(".modes"), rect(".maptop")) ||
        overlap(rect(".zoom"), rect(".maptop"))
      )
        issues.push("map controls collide");
      if (overlap(rect("nav"), rect("main")))
        issues.push("navigation covers content");
      if (rect(".inner").bottom > rect(".railTiles").top + 1)
        issues.push("train cards overlap form");
      return issues;
    }, dims);
    console.log(dims.slice(0, 2).join("×"), issues);
    assert.deepEqual(issues, []);
  }
  const rapid = page.locator(".railTiles button[aria-haspopup]");
  for (const dims of [
    [844, 390, 0, 21, 47],
    [375, 667, 0, 0],
    [390, 844, 47, 34],
  ]) {
    await screen(...dims);
    await rapid.tap();
    await page.locator(".fleetPicker[open]").waitFor();
    await settle();
    const panel = await page.locator(".fleetOptions").boundingBox();
    assert(
      panel.height > 80 &&
        panel.y >= dims[2] &&
        panel.y + panel.height <= dims[1] - dims[3],
    );
    const choices = page.locator(".fleetOptions button");
    assert.equal(await choices.count(), 8);
    assert(
      await choices.evaluateAll((nodes) =>
        nodes.every((n) => n.scrollHeight <= n.clientHeight + 1),
      ),
      "clipped route endpoints",
    );
    await choices.last().tap();
    await page.locator(".fleetPicker").waitFor({ state: "hidden" });
    assert.equal(await rapid.locator("small").textContent(), "BRT Sunway");
  }
  await button("From").tap();
  const input = page.locator(".query input");
  await input.waitFor();
  // Model the part of the display left above the keyboard.
  await page
    .locator("dialog.dialog")
    .evaluate((n) => n.style.setProperty("--visible-height", "410px"));
  await settle();
  const box = await input.boundingBox();
  assert(box.y >= 47 && box.y + box.height < 410);
  assert(
    await input.evaluate((n) => parseFloat(getComputedStyle(n).fontSize) >= 16),
  );
  await input.fill("KJ15");
  await page.keyboard.press("Enter");
  await page.locator("dialog.dialog").waitFor({ state: "hidden" });
  assert.equal(
    await button("From").locator("div span").textContent(),
    "KL Sentral",
  );
  await button("Network map").tap();
  await button("Fullscreen").tap();
  await settle();
  const map = await page.locator(".map.full").boundingBox();
  assert(map.y >= 46 && map.y + map.height <= 811, JSON.stringify(map));
  await button("Exit fullscreen").tap();
  await button("Saved trips").tap();
  await page
    .getByRole("heading", { name: "Saved trips", exact: true })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log("Phone navigation, keyboard, map, and Rapid KL picker passed");
} finally {
  await browser.close();
}
