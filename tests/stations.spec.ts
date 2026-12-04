import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

test("the stations table shows headers, rows, statuses and live values", async ({ page, openFresh }) => {
  await openFresh("/stations");
  await expect(page.getByRole("heading", { level: 1, name: "Stations" })).toBeVisible();
  await expect(page.getByText("Seven community stations in west and south Fresno")).toBeVisible();

  const table = page.getByRole("table");
  for (const header of ["Station", "Neighborhood · site", "Installed", "Status", "11/28 profile", "Live · 11/29"]) {
    await expect(table.getByRole("columnheader", { name: header, exact: true })).toBeVisible();
  }
  const rows = table.locator("tbody tr");
  await expect(rows).toHaveCount(7);

  const s1 = table.locator('tr[data-station="S1"]');
  await expect(s1).toContainText("Calwa · Calwa Park");
  await expect(s1).toContainText("03/2018");
  await expect(s1).toContainText("Active");
  await expect(s1.locator('[data-live="S1"]')).toContainText("31");

  for (const code of ["S1", "S2", "S3", "S4", "S5", "S6"]) {
    await expect(table.locator(`tr[data-station="${code}"]`)).toContainText("Active");
  }

  const s6 = table.locator('tr[data-station="S6"]');
  await expect(s6).toContainText("South Fresno · Central Ave warehouses");
  await expect(s6.locator('[data-live="S6"]')).toContainText("38");
  await expect(s6.locator('[data-live="S6"]')).not.toContainText("Under review");

  const s7 = table.locator('tr[data-station="S7"]');
  await expect(s7).toContainText("Decommissioned · 03/14/2019 03:00");
  await expect(s7.locator('[data-live="S7"]')).not.toContainText(/\d/);

  await expect(s1.locator("[data-sparkline-color]")).toHaveAttribute("data-sparkline-color", "#06b6d4");
  await expect(s7.locator("[data-sparkline-color]")).toHaveAttribute("data-sparkline-color", "#94a3b8");
});

test("the camera card shows the reference tile and the live tile in the two camera slots", async ({ page, openFresh }) => {
  await openFresh("/stations");
  await expect(page.getByRole("heading", { name: "Site camera · S6" })).toBeVisible();
  await expect(page.getByText("CAM-S6-01 · Central Ave")).toBeVisible();
  await expect(page.getByText("Reference frame", { exact: true })).toBeVisible();
  await expect(page.getByText("11/27 14:02")).toBeVisible();
  await expect(page.locator("#camera-live-slot")).toBeAttached();
  await expect(page.locator("#camera-below-slot")).toBeAttached();
  // The camera fills the first slot with the live tile.
  await expect(page.locator("#camera-live-slot").getByText("Live · latest frame")).toBeVisible();
  await expect(page.getByRole("region", { name: "Live network map" })).toHaveAttribute("data-map-size", "stations");
});

test("a missing reference frame leaves the tile with its caption and raises no error", async ({ page, openFresh }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.route("**/cam/ref_day.gif", (route) => route.fulfill({ status: 404, body: "" }));
  await openFresh("/stations");
  await expect(page.getByText("Reference frame", { exact: true })).toBeVisible();
  await expect(page.getByText("11/27 14:02")).toBeVisible();
  await expect(page.getByRole("img", { name: /Reference frame of the S6 site/ })).toHaveCount(0);
  expect(problems).toEqual([]);
});
