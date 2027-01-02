import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";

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
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(12000);
const button = (name) => page.getByRole("button", { name, exact: true });
const card = page.locator("article.current .card");
const choice = page.locator(".fareChoice");
async function search(from, to, priority) {
  await page.goto(
    new URL("?view=planner", process.env.URL || "http://localhost:4173").href,
  );
  await page.waitForSelector("canvas.terrain");
  for (const [field, value] of [
    ["From", from],
    ["To", to],
  ]) {
    await button(field).click();
    await page.locator(".query input").fill(value);
    await page.keyboard.press("Enter");
    await page.locator("dialog.dialog").waitFor({ state: "hidden" });
  }
  if (priority) await button(priority).click();
  if (process.env.SNAPS) await page.screenshot({ path: "/tmp/tour-form.png" });
  await button("Find journeys").click();
  await card.waitFor();
  console.log(from, to, await card.innerText());
  assert(
    await page.evaluate(
      () => document.querySelector("main").scrollWidth <= innerWidth,
    ),
  );
}
try {
  await page.clock.setFixedTime(new Date("2027-01-02T00:00:00Z"));
  await search("KL Sentral", "KLIA T1");
  assert.match(await card.innerText(), /RM 65\.00/);
  assert.match(await choice.innerText(), /Save RM 37\.60/);
  if (process.env.SNAPS) await page.screenshot({ path: "/tmp/tour-fast.png" });
  await choice.click();
  assert.match(await card.innerText(), /Exit the gates at Salak Tinggi/);
  assert.match(await choice.innerText(), /44 min earlier/);
  if (process.env.SNAPS) await page.screenshot({ path: "/tmp/tour-low.png" });
  await card.click();
  assert.match(
    await page.locator("article.current .steps").innerText(),
    /RM 21\.60/,
  );
  await choice.click();
  assert.match(await card.innerText(), /RM 65\.00/);
  await search("KLIA T1", "KLCC", "Low fare");
  assert.match(await card.innerText(), /ERL RM 11\.50/);
  assert.match(await page.locator(".fareNote").innerText(), /ERL fare only/);
  await page.getByLabel("Sort journeys").selectOption("Earliest arrival");
  assert.match(await card.innerText(), /ERL RM 65\.00/);
  await search("KLCC", "Twin Towers", "Arrive first");
  assert.match(await card.innerText(), /Walk only/);
  await card.click();
  assert.match(
    await page.locator(".steps a").first().getAttribute("href"),
    /travelmode=walking/,
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
