import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

function columnCount(template: string): number {
  return template.split(" ").filter(Boolean).length;
}

test("at 1400 px the KPI grid has four columns", async ({ page, openFresh }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openFresh("/overview");
  const grid = page.locator('[data-kpi="network"]').locator("..");
  const template = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns);
  expect(columnCount(template)).toBe(4);
});

test("at 1100 px the KPI grid has two columns and the hero row stacks", async ({ page, openFresh }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await openFresh("/overview");
  const grid = page.locator('[data-kpi="network"]').locator("..");
  const template = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns);
  expect(columnCount(template)).toBe(2);

  const mapCard = page.locator("section", { has: page.getByRole("heading", { name: "Live network" }) });
  const profileCard = page.locator("section", { has: page.getByRole("heading", { name: "S6 · 24-hour profile" }) });
  const mapBox = (await mapCard.boundingBox())!;
  const profileBox = (await profileCard.boundingBox())!;
  expect(profileBox.y).toBeGreaterThan(mapBox.y + mapBox.height - 1);
  expect(Math.abs(profileBox.x - mapBox.x)).toBeLessThan(2);
});

test("at 800 px the sidebar becomes a top nav without its label and footer, and maps are 260 px", async ({ page, openFresh }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await openFresh("/overview");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("link", { name: /^Overview/ })).toBeVisible();
  await expect(page.getByText("Workspace", { exact: true })).toBeHidden();
  await expect(page.getByText("Ingest healthy · 6 of 7 stations")).toBeHidden();

  const grid = page.locator('[data-kpi="network"]').locator("..");
  expect(columnCount(await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns))).toBe(1);

  const overviewMap = page.locator("[data-map-size]");
  expect(await overviewMap.evaluate((el) => getComputedStyle(el).height)).toBe("260px");
  await nav.getByRole("link", { name: /^Stations/ }).click();
  await expect(page.locator('[data-map-size="stations"]')).toBeVisible();
  expect(await page.locator('[data-map-size="stations"]').evaluate((el) => getComputedStyle(el).height)).toBe("260px");
});

test("at 800 px the activity timeline has two columns", async ({ page, openFresh }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await openFresh("/activity");
  const template = await page.locator("[data-timeline]").evaluate((el) => getComputedStyle(el).gridTemplateColumns);
  expect(columnCount(template)).toBe(2);
});

test("at 800 px a toast sits in the page flow and stays until it is dismissed", async ({ page, clock, openFresh }) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await openFresh("/notes");
  await page.getByLabel("New note text").fill("narrow screen");
  await page.getByRole("button", { name: "Save note" }).click();
  // The save may also release story notifications; this test follows the toast of the note.
  const toast = page.locator("[data-toast]").filter({ hasText: "Note saved" });
  await expect(toast).toHaveCount(1);
  const region = page.locator('[role="status"]');
  expect(await region.evaluate((el) => getComputedStyle(el).position)).toBe("static");
  await clock.runFor(20_000);
  await expect(toast).toHaveCount(1);
  await toast.getByRole("button", { name: "Dismiss" }).click();
  await expect(toast).toHaveCount(0);
});

test("on a wide screen a toast is fixed 84 px from the top and 24 px from the right", async ({ page, openFresh }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await openFresh("/notes");
  await page.getByLabel("New note text").fill("wide screen");
  await page.getByRole("button", { name: "Save note" }).click();
  const region = page.locator('[role="status"]');
  const style = await region.evaluate((el) => {
    const s = getComputedStyle(el);
    return { position: s.position, top: s.top, right: s.right, width: s.width };
  });
  expect(style).toEqual({ position: "fixed", top: "84px", right: "24px", width: "390px" });
});

test("with reduced motion the bars have no growth animation", async ({ page, openFresh }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openFresh("/data");
  await page.getByRole("button", { name: "Show readings" }).click();
  const bar = page.locator('svg rect[data-hour="10"][data-value]').first();
  await expect(bar).toBeVisible();
  const duration = await bar.evaluate((el) => getComputedStyle(el).animationDuration);
  expect(duration).toBe("0s");
});

test("with normal motion the bars grow over 0.7 seconds", async ({ page, openFresh }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openFresh("/data");
  await page.getByRole("button", { name: "Show readings" }).click();
  const bar = page.locator('svg rect[data-hour="10"][data-value]').first();
  await expect(bar).toBeVisible();
  expect(await bar.evaluate((el) => getComputedStyle(el).animationDuration)).toBe("0.7s");
});
