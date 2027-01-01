import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1360, height: 850 } });
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e);
  console.log(e);
});
page.setDefaultTimeout(5500);
const button = (name) => page.getByRole("button", { name, exact: true });
const snap = async (file) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/tmp/" + file + ".png" });
};
try {
  await page.goto(process.env.URL || "http://localhost:5173");
  await page.waitForSelector("canvas.terrain");
  await button("Rotate left").click();
  await button("Rotate right").click();
  await page.locator(".railTiles button").first().click();
  await page.locator(".railTiles button").first().click();
  await snap("home");
  await button("From").click();
  await page.locator(".query input").fill("Kota Bharu");
  await page.locator(".options button").first().click();
  await button("To").click();
  await page.locator(".query input").fill("utp");
  await page.locator(".options button").first().click();
  await page.locator("[type=time]").fill("06:00");
  await button("Express").click();
  await button("Find journeys").click();
  assert.equal(await page.locator(".card").count(), 1);
  await page.locator(".card").first().click();
  await page
    .getByText(/Economy . Business/)
    .first()
    .waitFor();
  await snap("journey");
  await page.selectOption("select", "Fastest");
  await page.locator('[title="Save trip"]').click();
  await button("Saved trips").click();
  assert.equal(await page.locator(".saved").count(), 1);
  await button("Journey planner").first().click();
  await button("Edit search").click();
  for (const [field, station] of [
    ["From", "KL Sentral"],
    ["To", "KLIA T1"],
  ]) {
    await button(field).click();
    await page.locator(".query input").fill(station);
    await page.locator(".options button").first().click();
  }
  await button("Find journeys").click();
  await page.locator(".card").first().click();
  await snap("airport");
  await button("Geographic").click();
  await page.waitForSelector(".leaflet-container");
  await snap("geo");
  await button("Network map").click();
  await button("Layers").click();
  await button("Rapid KL").click();
  await button("Rapid KL").click();
  await button("Layers").click();
  await button("Klang Valley").click();
  await button("Network map").click();
  await page.locator('[title="Fit network"]').click();
  await snap("fit");
  await page
    .locator(".node")
    .filter({ hasText: "KLCC" })
    .first()
    .locator("circle")
    .first()
    .click();
  await button("Set origin").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
