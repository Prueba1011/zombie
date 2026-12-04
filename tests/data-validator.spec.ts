import { test, expect } from "./fixtures";
import { choose, press, validatorReport } from "./helpers/dataReview";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

test("S6 11/28 shows the valid line, the mean, the stuck-sensor flag and the S7 source line", async ({ page, openFresh }) => {
  await openFresh("/data");
  await choose(page, "2026-11-28", "S6");
  await press(page, "Validate series");
  const report = validatorReport(page);
  await expect(report).toContainText("Series S6 11/28: valid · 24 of 24 hours with data.");
  await expect(report).toContainText("Daily mean 44.7 µg/m³ · 24-h NAAQS 35 · AQI Unhealthy for Sensitive Groups.");
  await expect(report).toContainText("Flag · repeated value 36.8 from 03:00 to 05:00 (possible stuck sensor).");
  await expect(report).toContainText("Source · 3 hours received through the S7 channel (06:00, 07:00, 08:00).");
  await expect(report).not.toContainText("spike");
});

test("the S7 series is not valid and has no mean line", async ({ page, openFresh }) => {
  await openFresh("/data");
  await choose(page, "2026-11-28", "S7");
  await press(page, "Validate series");
  const report = validatorReport(page);
  await expect(report).toContainText("Series S7 11/28: not valid · 1 of 24 hours with data (minimum 18).");
  await expect(report).not.toContainText("Daily mean");
});

test("a run of three equal values is flagged", async ({ page, openFresh }) => {
  await openFresh("/data");
  await choose(page, "2026-11-25", "S3");
  await press(page, "Validate series");
  await expect(validatorReport(page)).toContainText("Flag · repeated value 29.4 from 10:00 to 12:00 (possible stuck sensor).");
});

test("a value above 1.8 times the median is flagged as a spike", async ({ page, openFresh }) => {
  await openFresh("/data");
  await choose(page, "2026-11-23", "S4");
  await press(page, "Validate series");
  await expect(validatorReport(page)).toContainText("Flag · spike of 79.62 at 07:00.");
});

test("missing hours are ignored when counting", async ({ page, openFresh }) => {
  await openFresh("/data");
  await choose(page, "2026-11-24", "S2");
  await press(page, "Validate series");
  await expect(validatorReport(page)).toContainText("Series S2 11/24: valid · 22 of 24 hours with data.");
});

test("validating all stations shows a notice and writes no event", async ({ page, openFresh }) => {
  await openFresh("/data");
  await choose(page, "2026-11-28", "ALL");
  await press(page, "Validate series");
  await expect(page.getByText("Select one station to validate.")).toBeVisible();

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Activity log/ }).click();
  await expect(page.getByText("S-0013 open · 0 events")).toBeVisible();
});

test("Show readings and Export CSV write their events and show the export result", async ({ page, openFresh }) => {
  await openFresh("/data");
  await choose(page, "2026-11-28", "S6");
  await press(page, "Show readings");
  await expect(page.getByRole("heading", { name: "S6 · Sat 11/28/2026" })).toBeVisible();
  await press(page, "Export CSV");
  await expect(page.getByRole("group", { name: "Export result" })).toContainText(/Export EV-\d{6} ready · 7 columns, 24 rows \(11\/28\)\./);

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Activity log/ }).click();
  const qry = page.locator('[data-code="QRY"]');
  await expect(qry).toHaveCount(1);
  await expect(qry).toContainText("S6 11/28");
  const exp = page.locator('[data-code="EXP"]');
  await expect(exp).toHaveCount(1);
});
