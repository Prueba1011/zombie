import { test, expect } from "./fixtures";
import { choose, press } from "./helpers/dataReview";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

const CATEGORY_AT = (value: number) =>
  value <= 9 ? "Good" : value <= 35.4 ? "Moderate" : value <= 55.4 ? "Unhealthy for Sensitive Groups" : value <= 125.4 ? "Unhealthy" : "Very Unhealthy";
const COLOR = {
  Moderate: "#eab308",
  "Unhealthy for Sensitive Groups": "#f97316",
  Unhealthy: "#ef4444",
} as const;

// Values of the shipped data on both sides of each breakpoint, found through the page controls.
const BREAKPOINT_CASES: Array<{ day: string; station: "S2" | "S6"; hour: number; value: string; category: keyof typeof COLOR }> = [
  { day: "2026-11-27", station: "S2", hour: 10, value: "35.4", category: "Moderate" },
  { day: "2026-11-22", station: "S2", hour: 6, value: "35.5", category: "Unhealthy for Sensitive Groups" },
  { day: "2026-11-23", station: "S6", hour: 18, value: "55.3", category: "Unhealthy for Sensitive Groups" },
  { day: "2026-11-27", station: "S6", hour: 21, value: "55.5", category: "Unhealthy" },
];

for (const c of BREAKPOINT_CASES) {
  test(`${c.value} is ${c.category} in the table, the bar chart and the heatmap`, async ({ page, openFresh }) => {
    await openFresh("/data");
    await choose(page, c.day, c.station);
    await press(page, "Show readings");

    const tag = page.locator(`[data-table="hourly-readings"] tr[data-hour="${c.hour}"] [data-aqi-category]`);
    await expect(tag).toHaveText(c.value);
    await expect(tag).toHaveAttribute("data-aqi-category", c.category);
    await expect(tag).toHaveAttribute("data-aqi-color", COLOR[c.category]);

    const bar = page.locator(`svg rect[data-hour="${c.hour}"][data-value="${c.value}"]`).first();
    await expect(bar).toHaveAttribute("data-aqi-category", c.category);
    await expect(bar).toHaveAttribute("fill", COLOR[c.category]);

    await choose(page, c.day, "ALL");
    await press(page, "Show readings");
    const cell = page.locator(`rect[data-station="${c.station}"][data-hour="${c.hour}"]`);
    await expect(cell).toHaveAttribute("data-value", c.value);
    await expect(cell).toHaveAttribute("data-aqi-category", c.category);
    await expect(cell).toHaveAttribute("fill", COLOR[c.category]);
  });
}

test("the alert preview shows the category and the flag of every station for 11/28", async ({ page, openFresh }) => {
  await openFresh("/alerts");
  for (const station of ["S1", "S2", "S3", "S4", "S5", "S6"]) {
    await page.getByLabel("Station", { exact: true }).selectOption(station);
    const preview = page.locator(`[data-preview="${station}"]`);
    await expect(preview).toContainText("Community Air Alert · text message");
    const mean = Number(await preview.locator("[data-preview-mean]").innerText());
    const category = CATEGORY_AT(mean);
    await expect(preview.locator("[data-aqi-category]")).toHaveAttribute("data-aqi-category", category);
    await expect(preview).toContainText("24-h PM2.5 · µg/m³");
    if (mean > 35.4) {
      await expect(preview).toContainText("Orange flag for Westside Elementary · sensitive children stay indoors.");
    } else {
      await expect(preview).toContainText("No flag.");
      await expect(preview).not.toContainText("Orange flag");
    }
  }
  await page.getByLabel("Station", { exact: true }).selectOption("S6");
  const s6 = page.locator('[data-preview="S6"]');
  await expect(s6.locator("[data-preview-mean]")).toHaveText("44.7");
  await expect(s6.locator("[data-aqi-category]")).toHaveAttribute("data-aqi-category", "Unhealthy for Sensitive Groups");
  await expect(page.getByText("S6 · 11/28")).toBeVisible();
});

test("publishing S6 shows the result, the notification and completes runbook step 7", async ({ page, openFresh }) => {
  await openFresh("/alerts");
  await page.getByLabel("Release code").fill(" rl-2811 ");
  await page.getByRole("button", { name: "Publish alert" }).click();
  const result = page.getByRole("group", { name: "Publish result" });
  await expect(result).toContainText(/Alert published \(EV-\d{6}\) · signed by session S-0013\./);
  await expect(result).toContainText("Recipients: Westside Community Health Center, Westside Elementary and the neighborhood text list (340 contacts).");
  await expect(result).toContainText("Content: S6, 11/28, mean 44.7 µg/m³ over 24 of 24 hours · AQI Unhealthy for Sensitive Groups.");
  await expect(result).toContainText("A sent alert cannot be recalled.");
  await expect(page.locator("[data-toast]")).toContainText("Alert published");
  await expect(page.locator("[data-toast]")).toContainText("S6 11/28 sent to 340 contacts, signed by S-0013.");

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Runbook/ }).click();
  await expect(page.locator('[data-step="7"]')).toHaveAttribute("data-done", "true");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Overview/ }).click();
  await expect(page.locator('[data-kpi="daily"]')).toContainText("Published");
});
