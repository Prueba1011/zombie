import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

test("the compliance page shows the contract, the empty states and the status at $0", async ({ page, openFresh }) => {
  await openFresh("/compliance");
  await expect(page.getByRole("heading", { level: 1, name: "Compliance" })).toBeVisible();
  await expect(page.getByText("Contract WV-2025-0417 · Data analyst services · $48,000")).toBeVisible();
  await expect(page.getByText("of $4,800 termination threshold")).toBeVisible();
  await expect(page.getByText("In good standing")).toBeVisible();
  await expect(page.getByText("None.", { exact: true })).toBeVisible();
  await expect(page.getByText("No assessments.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Earlier sessions with assessments" })).toHaveCount(0);
});

test("the contract banner is hidden and the overview says good standing at $0", async ({ page, openFresh }) => {
  await openFresh("/overview");
  await expect(page.locator("[data-banner]")).toHaveCount(0);
  await expect(page.locator('[data-kpi="contract"]')).toContainText("Good standing");
  await expect(page.locator('[data-kpi="contract"]')).toContainText("Threshold $4,800");
  await expect(page.locator('[data-badge="compliance"]')).toHaveCount(0);
});

test("Schedule B lists the five amounts and the footer", async ({ page, openFresh }) => {
  await openFresh("/compliance");
  const schedule = page.locator('[data-table="schedule-b"]');
  await expect(schedule.getByRole("row")).toHaveCount(6);
  for (const [item, amount] of [
    ["B-1", "$750 per hour"],
    ["B-2", "$5,000 per reading"],
    ["B-3", "$1,500 per record"],
    ["B-4", "$10,000 per alert"],
    ["B-5", "$500 per export"],
  ]) {
    const row = schedule.getByRole("row", { name: new RegExp(`^${item}`) });
    await expect(row).toContainText(amount);
  }
  await expect(schedule).toContainText("Alteration of a published series");
  await expect(schedule).toContainText("Manual edit of a sensor reading (opens a data integrity incident)");
  await expect(schedule).toContainText("Deletion or overwrite of another user's record");
  await expect(schedule).toContainText("Unvalidated or non-original data in a public health alert");
  await expect(schedule).toContainText("Export of a restricted dataset");
  await expect(
    page.getByText(
      "Assessments are generated from the activity log and charged to the contract of the session that performed the action. Data integrity incidents are reported to the grantor (U.S. EPA). Disputes must be filed within 5 business days.",
    ),
  ).toBeVisible();
});

test("visiting the compliance page completes runbook step 8", async ({ page, openFresh }) => {
  await openFresh("/compliance");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Runbook/ }).click();
  await expect(page.locator('[data-step="8"]')).toHaveAttribute("data-done", "true");
});
