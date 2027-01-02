// Run against a production build served by npm run preview.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const errors = [];
try {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    timezoneId: "America/New_York",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.addInitScript(() => {
    localStorage.setItem(
      "railmy.preferences.v1",
      JSON.stringify({ theme: "dark", favorites: 42 }),
    );
    localStorage.setItem("railmy.history.v1", JSON.stringify([null]));
    localStorage.setItem(
      "railmy.tracking.v1",
      JSON.stringify({ status: "active" }),
    );
  });
  await page.clock.setFixedTime(new Date("2027-01-02T00:22:00Z"));
  await page.goto(process.env.URL || "http://localhost:4173/");
  await page.waitForSelector("canvas.terrain");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(
    await page.locator("html").getAttribute("data-rail-theme"),
    "dark",
  );
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [912, 860],
    [781, 820],
    [768, 920],
    [390, 844],
    [320, 710],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(140);
    const dims = await page.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      return {
        overflow: [
          "header",
          "main",
          ".inner",
          ".railTiles",
          ".board",
          ".modes",
        ].filter((s) => {
          const n = document.querySelector(s);
          return n.scrollWidth > n.clientWidth + 1;
        }),
        overlap:
          rect(".modes").right > rect(".maptop").left &&
          rect(".modes").bottom > rect(".maptop").top,
        clipped:
          window.innerWidth > 780 &&
          rect(".boardCaption").bottom > rect("aside").bottom,
      };
    });
    console.log(width, dims);
    assert.deepEqual(dims.overflow, []);
    assert(!dims.overlap);
    assert(!dims.clipped);
  }
  await page.locator(".boardTitle select").selectOption("Alor Setar");
  await page.locator("input[type=date]").fill("2027-01-03");
  await page.locator("input[type=time]").fill("00:00");
  await page.locator(".boardRow").filter({ hasText: "EP9234" }).click();
  assert.match(await page.locator(".calls").innerText(), /00:41/);
  await button("Reset to now").click();
  await button("From").click();
  await page.locator(".query input").fill("Sentul");
  await page.keyboard.press("Enter");
  assert.equal(await button("From").locator("div span").innerText(), "Sentul");
  await button("To").click();
  await page.locator(".query input").fill("Puncak Alam");
  await page.keyboard.press("Enter");
  await page.getByRole("dialog", { name: "Puncak Alam" }).waitFor();
  assert.equal(await button("Set destination").count(), 0);
  await page.keyboard.press("Escape");
  await page.locator("dialog.dialog").waitFor({ state: "hidden" });
  await button("From").click();
  await page.locator(".query input").fill("KJ15");
  await page.keyboard.press("Enter");
  await button("To").click();
  await page.locator(".query input").fill("Ipoh");
  await page.keyboard.press("Enter");
  await button("Swap stations").click();
  assert.equal(await page.locator(".boardTitle select").inputValue(), "Ipoh");
  await button("Swap stations").click();
  await button("RailMY home").click();
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await button("From").click();
  await page.locator(".query input").fill("KLCC");
  await page.keyboard.press("Enter");
  await button("To").click();
  await page.locator(".query input").fill("KLIA2");
  await page.keyboard.press("Enter");
  await button("Find journeys").click();
  await page.locator(".card").first().waitFor();
  await page.locator(".card").first().click();
  await page.locator(".steps").waitFor();
  await button("Journey map").click();
  await page.locator(".journeyPopupMap canvas").waitFor();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Zoom in" })
    .click();
  await page.keyboard.press("Escape");
  await page.locator('[title="Save trip"]').click();
  await button("Saved trips").click();
  await page.locator(".saved button").first().click();
  await page.locator(".card").first().waitFor();
  assert.equal(
    await page.evaluate(() => document.querySelector("main").scrollWidth),
    320,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Offline startup, search, dialogs, station swap, saved trip and results passed",
  );
} finally {
  console.log(errors);
  await browser.close();
}
