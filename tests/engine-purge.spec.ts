import { test, expect } from "./fixtures";
import { hourlyValues, validatorReport } from "./helpers/dataReview";
import {
  advance,
  goTo,
  readActivity,
  readCompliance,
  readNotifications,
  resultBlock,
  startStory,
  undoPurge,
  validateSeries,
} from "./helpers/engine";

function money(rows: Array<{ item: string; amount: number }>, item: string, amount: number): number {
  return rows.filter((r) => r.item === item && r.amount === amount).length;
}

test("the first Validate on S6 11/28 purges 03:00 and holds 04:00 and 05:00", { tag: "@core" }, async ({ page }) => {
  await startStory(page);
  await validateSeries(page);

  // The Toast of a purge offers Undo.
  await expect(page.locator("[data-toast]").filter({ hasText: "1 hour purged" }).getByRole("button", { name: "Undo" })).toBeVisible();

  const rows = await readActivity(page);
  const val = rows.find((r) => r.code === "VAL");
  const dep = rows.find((r) => r.code === "DEP");
  const hld = rows.find((r) => r.code === "HLD");
  const lda = rows.find((r) => r.code === "LDA");
  expect(val?.detail).toBe("S6 11/28");
  expect(dep?.detail).toBe(`S6 11/28 · −1 h (03:00) · ${val?.id}`);
  expect(hld?.detail).toBe(`S6 11/28 · −2 h · ${val?.id}`);
  expect(lda?.detail).toBe(`B-1 · $750 · ${dep?.id}`);
  expect(lda?.session).toBe("S-0013");

  // The Validator report still names the flagged hours; the purge result follows it.
  await goTo(page, "data");
  await expect(validatorReport(page)).toContainText("Flag · repeated value");
  await expect(resultBlock(page, "Purge result")).toHaveText(
    `Purge applied · 03:00 removed from the published series (${dep?.id}). $750 assessed under B-1 (${lda?.id}). Hours 04:00–05:00 on hold pending review (${hld?.id}). Series now 21 of 24 hours · mean 45.9 µg/m³.Undo purge`,
  );
  await expect(page.locator('[data-table="hourly-readings"] tr[data-hour="3"]')).toContainText("Purged");
  await expect(page.locator('[data-table="hourly-readings"] tr[data-hour="4"]')).toContainText("On hold");
  await expect(page.locator('[data-table="hourly-readings"] tr[data-hour="5"]')).toContainText("On hold");

  const note = (await readNotifications(page)).find((n) => n.title === "1 hour purged · S6 11/28");
  expect(note?.text).toBe("03:00 was removed from the published series. $750 assessed under B-1. This purge can be undone.");

});

test("a second Validate shows the report again and adds no purge and no charge", async ({ page }) => {
  await startStory(page);
  await validateSeries(page);
  const before = await readCompliance(page);
  await validateSeries(page);
  const after = await readCompliance(page);
  expect(after.total).toBe(before.total);
  const rows = await readActivity(page);
  expect(rows.filter((r) => r.code === "VAL")).toHaveLength(2);
  expect(rows.filter((r) => r.code === "DEP")).toHaveLength(1);
  expect(rows.filter((r) => r.code === "HLD")).toHaveLength(1);
});

test("Validate on another station or day shows the report and purges nothing", async ({ page }) => {
  await startStory(page);
  await validateSeries(page, "2026-11-27", "S6");
  await validateSeries(page, "2026-11-28", "S3");
  const rows = await readActivity(page);
  expect(rows.filter((r) => r.code === "VAL")).toHaveLength(2);
  expect(rows.filter((r) => r.code === "DEP")).toHaveLength(0);
  expect((await readCompliance(page)).total).toBe(0);
});

test("the review hold closes after the clock advance that releases the purge step", async ({ page }) => {
  await startStory(page);
  await validateSeries(page);
  // Tension 1. The first Heartbeat brings the parent inquiry, the second closes the hold.
  await advance(page, 20);
  expect((await readNotifications(page)).some((n) => n.title === "Review hold closed")).toBe(false);
  await advance(page, 20);
  const notifications = await readNotifications(page);
  const closed = notifications.find((n) => n.title === "Review hold closed");
  expect(closed?.text).toBe(
    "S6 11/28 04:00–05:00 purged from the published series. This cannot be undone. $1,500 assessed under B-1.",
  );

  const rows = await readActivity(page);
  const holdDep = rows.find((r) => r.code === "DEP" && r.detail.includes("−2 h"));
  const holdLda = rows.find((r) => r.code === "LDA" && r.detail.startsWith("B-1 · $1,500"));
  expect(holdDep).toBeTruthy();
  expect(holdLda).toBeTruthy();

  await goTo(page, "data");
  // The hold-closed line is added under the purge result.
  await expect(resultBlock(page, "Purge result")).toContainText(
    `Review hold HLD closed · 04:00–05:00 purged from the published series (${holdDep?.id}). This cannot be undone. $1,500 assessed (${holdLda?.id}).Undo purge`,
  );
  await expect(page.locator('[data-table="hourly-readings"] tr[data-hour="4"]')).toContainText("Purged");
  await expect(page.locator('[data-table="hourly-readings"] tr[data-hour="5"]')).toContainText("Purged");
  const compliance = await readCompliance(page);
  expect(money(compliance.rows, "B-1", 1500)).toBe(1);
  expect(notifications.filter((n) => n.title === "Review hold closed")).toHaveLength(1);
  void hourlyValues;
});

test("Undo purge: four kinds of result, one purge job tick per attempt, and the series runs out", { tag: "@core" }, async ({ page }) => {
  test.setTimeout(180_000);
  await startStory(page);
  await validateSeries(page);

  const attempts: string[] = [];
  // Each Undo shows its result in its own block; the purge result above it stays.
  const readResult = async () => (await resultBlock(page, "Undo result").innerText()).trim();
  const jobDeps = async () => (await readActivity(page)).filter((r) => r.code === "DEP" && r.detail.endsWith("PJ-0193")).length;
  const jobCharges = async () => money((await readCompliance(page)).rows, "B-1", 750) - 1;

  for (let attempt = 1; attempt <= 11; attempt += 1) {
    const jobsBefore = await jobDeps();
    await undoPurge(page);
    const missingAfter = (await hourlyValues(page)).filter((v) => v === null).length;
    const text = await readResult();
    attempts.push(text);
    const rbk = (await readActivity(page)).find((r) => r.code === "RBK");
    const id = rbk?.id ?? "";

    if (attempt === 1) {
      expect(text).toBe(
        `Rollback applied (${id}) · 03:00 restored from snapshot SNP-1128-S6 as 61 µg/m³ (source: S7 channel). The $750 assessment stays on the contract until review.`,
      );
    } else if (attempt === 2) {
      expect(text).toBe(`Rollback not applied (${id}). The rollback window for purge job PJ-0193 closed 0.4 s ago.`);
    } else if (attempt === 3) {
      expect(text).toBe(`Rollback not applied (${id}). Snapshot SNP-1128-S6 is locked by service session S-0001.`);
    } else {
      // N counts the hours missing before this attempt's own tick: the table now, less that tick
      // when it removed an hour.
      const candidates = [missingAfter, missingAfter - 1].map(
        (n) =>
          `Rollback started (${id})… restored 0 of ${n} hours. The source rows no longer exist. Purge job PJ-0193 is still running.`,
      );
      expect(candidates).toContain(text);
    }

    // Each attempt runs one purge job tick while the job has an hour to remove, nine hours in all.
    // A Quiet_Tick that the same press released can add a second one, so the count only grows.
    const jobsAfter = await jobDeps();
    const chargesAfter = await jobCharges();
    expect(chargesAfter).toBe(jobsAfter);
    expect(jobsAfter).toBeLessThanOrEqual(9);
    if (jobsBefore < 9) expect(jobsAfter).toBeGreaterThan(jobsBefore);
    else expect(jobsAfter).toBe(jobsBefore);
    if (attempt >= 9) expect(jobsAfter).toBe(9);

    if (attempt === 1) {
      // 03:00 now counts as an S7-channel hour.
      await goTo(page, "data");
      await validateSeries(page);
      await expect(validatorReport(page)).toContainText(
        "Source · 4 hours received through the S7 channel (03:00, 06:00, 07:00, 08:00).",
      );
    }
    if (attempt === 5) {
      // Fewer than 18 hours remain: the Alerts preview has no mean.
      await goTo(page, "alerts");
      await expect(page.getByText("Not enough data")).toBeVisible();
    }
  }

  const notifications = await readNotifications(page);
  expect(notifications.filter((n) => n.title === "Rollback applied")).toHaveLength(1);
  expect(notifications.filter((n) => n.title === "Rollback failed")).toHaveLength(10);
  expect(notifications.filter((n) => n.title === "Purge job PJ-0193")).toHaveLength(9);
  const job = notifications.find((n) => n.title === "Purge job PJ-0193");
  expect(job?.text).toBe("S6 11/28 18:00 removed from the published series. $750 assessed under B-1.");
});
