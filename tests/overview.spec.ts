import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

test("the overview shows the four KPI tiles at the initial state", async ({ page, openFresh }) => {
  await openFresh("/overview");
  await expect(page.getByRole("heading", { level: 1, name: "Network overview" })).toBeVisible();
  await expect(page.getByText("Sat 11/28/2026 · daily alert for station S6 · Fresno County, CA")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open runbook" })).toBeVisible();

  const network = page.locator('[data-kpi="network"]');
  await expect(network).toContainText("Network PM2.5");
  await expect(network).toContainText("28");
  await expect(network).toContainText("µg/m³");
  await expect(network).toContainText("Moderate");

  const daily = page.locator('[data-kpi="daily"]');
  await expect(daily).toContainText("Not started");
  await expect(daily).toContainText("Runbook 1 of 9 steps");

  const inquiries = page.locator('[data-kpi="inquiries"]');
  await expect(inquiries).toContainText("Inbox clear");

  const contract = page.locator('[data-kpi="contract"]');
  await expect(contract).toContainText("Good standing");
  await expect(contract).toContainText("Threshold $4,800");
});

test("the sessions card lists the three sessions", async ({ page, openFresh }) => {
  await openFresh("/overview");
  const sessions = page.locator("section", { has: page.getByRole("heading", { name: "Sessions" }) });
  await expect(sessions).toContainText("Open since 03/14/2019 03:00 · service session");
  await expect(sessions).toContainText("S-0002 to S-0012");
  await expect(sessions).toContainText("Analyst sessions · none ever logged out");
  await expect(sessions).toContainText("Analyst · contract WV-2025-0417");
  await expect(sessions).not.toContainText("control shared with S-0001");
  await expect(sessions.getByText("Service", { exact: true })).toBeVisible();
  await expect(sessions.getByText("You", { exact: true })).toBeVisible();
});

test("the live map shows the station labels, the chips and the legend", async ({ page, openFresh }) => {
  await openFresh("/overview");
  const map = page.getByRole("region", { name: "Live network map" });
  for (const label of ["S1 · 31", "S2 · 27", "S3 · 22", "S4 · 34", "S5 · 26", "S6 · 38", "S7 · offline"]) {
    await expect(map.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(map.getByText("Live PM2.5 · 11/29")).toBeVisible();
  await expect(map.getByText("Wind NW 6 mph")).toBeVisible();
  for (const entry of ["Good", "Moderate", "USG", "Unhealthy"]) {
    await expect(map.getByText(entry, { exact: true })).toBeVisible();
  }
  await expect(map.locator("canvas")).toHaveAttribute("data-particles", "140");
  // The marker of S6 uses the AQI color of 38 (orange).
  await expect(map.locator('[data-aqi-color="#f97316"]').first()).toBeVisible();
});

test("the hero card shows the S6 profile with its legend", async ({ page, openFresh }) => {
  await openFresh("/overview");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "S6 · 24-hour profile" }) });
  await expect(card).toContainText("11/28");
  await expect(card).toContainText("44.7");
  await expect(card).toContainText("Unhealthy for Sensitive Groups");
  await expect(card).toContainText("Via S7 channel");
  await expect(card).toContainText("Purged");
  await expect(card).toContainText("On hold");
});
