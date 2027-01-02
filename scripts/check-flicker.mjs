// Run against the built PWA, with real CSS motion and a deliberately slow diagram.
import assert from "node:assert/strict";
import { chromium, webkit, devices } from "playwright";
const browser =
  process.env.ENGINE === "webkit"
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
        args: ["--no-sandbox"],
      });
const page = await browser.newPage({
  ...devices["iPhone 13"],
  deviceScaleFactor: 1,
  reducedMotion: "no-preference",
  serviceWorkers: "block",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
const button = (name) => page.getByRole("button", { name, exact: true });
const url = process.env.URL || "http://localhost:4173";
try {
  await page.clock.setFixedTime(new Date("2027-01-02T00:00:00Z"));
  await page.addInitScript(() => {
    localStorage.setItem(
      "railmy.preferences.v1",
      JSON.stringify({ theme: "dark" }),
    );
    window.flashes = new Set();
    window.intros = 0;
    let seen = false;
    function sample() {
      const root = document.querySelector("#root");
      if (root?.firstElementChild) {
        if (document.documentElement.dataset.railTheme !== "dark")
          flashes.add("wrong theme");
        const dialog = root.querySelector(".arrival[open]");
        if (dialog && !seen) {
          seen = true;
          window.intros++;
        }
        if (
          dialog &&
          getComputedStyle(dialog, "::backdrop").backgroundColor ===
            "rgb(255, 255, 255)"
        )
          flashes.add("white backdrop");
        const map = root.querySelector(".map");
        if (map && Number(getComputedStyle(map).opacity) < 0.99)
          flashes.add("map hidden");
        const canvas = root.querySelector("canvas.terrain");
        if (
          canvas?.clientWidth &&
          canvas.getContext("2d").getImageData(8, 8, 1, 1).data[3] === 0
        )
          flashes.add("blank terrain");
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  const check = async () =>
    assert.deepEqual(await page.evaluate(() => [...flashes]), []);
  await page.goto(url);
  await page.waitForFunction(() => window.intros === 1);
  await page.locator(".arrival").waitFor({ state: "detached" });
  await check();
  console.log("Launch and automatic handoff passed");
  await button("Network map").click();
  await page.route("**/alignment-*.js", async (route) => {
    await new Promise((r) => setTimeout(r, 900));
    await route.continue();
  });
  await button("Diagram").click();
  await page.locator(".drawingStatus").waitFor();
  assert.equal(await page.locator("canvas.terrain").count(), 1);
  await page.locator("svg.canvas").waitFor();
  await button("Malaysia 3D").click();
  await page.locator("canvas.terrain").waitFor();
  await button("Journey planner").click();
  await check();
  console.log("Map resize and diagram handoff passed");
  for (const [field, value] of [
    ["From", "KL Sentral"],
    ["To", "KLIA T1"],
  ]) {
    await button(field).click();
    const options = await page.locator(".options").elementHandle();
    await page.locator(".query input").fill(value);
    assert(await options.evaluate((n) => n.isConnected));
    await page.keyboard.press("Enter");
    await page.locator("dialog.dialog").waitFor({ state: "hidden" });
  }
  await button("Find journeys").click();
  const article = await page.locator("article.current").elementHandle();
  await page.locator(".fareChoice").click();
  assert(
    await article.evaluate(
      (n) => n.isConnected && n.textContent.includes("Salak Tinggi"),
    ),
  );
  await page.locator(".fareChoice").click();
  assert(
    await article.evaluate(
      (n) => n.isConnected && n.textContent.includes("KLIA Ekspres"),
    ),
  );
  await check();
  console.log("Search and journey selection retained their containers");
  await page.reload();
  await page.locator(".fields").waitFor();
  assert.equal(await page.locator(".arrival").count(), 0);
  await page.evaluate(() => sessionStorage.removeItem("railmy-intro-v3"));
  await page.reload();
  await button("Skip intro").click();
  await page.locator(".arrival").waitFor({ state: "detached" });
  await check();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => sessionStorage.removeItem("railmy-intro-v3"));
  await page.reload();
  await page.locator(".fields").waitFor();
  assert.equal(await page.locator(".arrival").count(), 0);
  await check();
  assert.deepEqual(errors, []);
  console.log("Reload, skip and reduced motion passed");
} finally {
  await browser.close();
}
