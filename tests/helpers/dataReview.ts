import { expect, type Locator, type Page } from "@playwright/test";

export const DAY_VALUES = [
  "2026-11-22",
  "2026-11-23",
  "2026-11-24",
  "2026-11-25",
  "2026-11-26",
  "2026-11-27",
  "2026-11-28",
] as const;

export type Station = "S1" | "S2" | "S3" | "S4" | "S5" | "S6" | "S7";
export const STATION_LIST: Station[] = ["S1", "S2", "S3", "S4", "S5", "S6", "S7"];

/** Chooses a day and a station on the Data review page without pressing a button. */
export async function choose(page: Page, day: string, station: Station | "ALL"): Promise<void> {
  await page.getByLabel("Day", { exact: true }).selectOption(day);
  await page.getByLabel("Station", { exact: true }).selectOption(station);
}

export async function press(page: Page, name: "Show readings" | "Validate series" | "Export CSV"): Promise<void> {
  await page.getByRole("button", { name, exact: true }).click();
}

export function validatorReport(page: Page): Locator {
  return page.getByRole("group", { name: "Validator report" });
}

/** The hourly table values as stored text, null for "—". */
export async function hourlyValues(page: Page): Promise<Array<string | null>> {
  const rows = page.locator('[data-table="hourly-readings"] tbody tr');
  await expect(rows).toHaveCount(24);
  const texts = await rows.evaluateAll((trs) =>
    trs.map((tr) => (tr.querySelectorAll("td")[1]?.textContent ?? "").trim()),
  );
  return texts.map((t) => (t === "—" || t === "" ? null : t));
}

function hundredths(text: string): number {
  return Math.round(Number.parseFloat(text) * 100);
}

/** Count, rounded mean (half up on hundredths) and spike hours computed from table values. */
export function summarize(values: Array<string | null>): { count: number; mean: number | null; spikes: number[] } {
  const present = values
    .map((v, hour) => ({ v, hour }))
    .filter((e): e is { v: string; hour: number } => e.v !== null)
    .map((e) => ({ h: hundredths(e.v), hour: e.hour }));
  const count = present.length;
  const mean = count >= 18 ? Math.floor((present.reduce((s, p) => s + p.h, 0) + 5 * count) / (10 * count)) / 10 : null;
  const spikes: number[] = [];
  if (count >= 12) {
    const sorted = present.map((p) => p.h).sort((a, b) => a - b);
    const mid = Math.floor(count / 2);
    const twiceMedian = count % 2 === 1 ? sorted[mid] * 2 : sorted[mid - 1] + sorted[mid];
    for (const p of present) if (20 * p.h > 18 * twiceMedian) spikes.push(p.hour);
  }
  return { count, mean, spikes };
}
