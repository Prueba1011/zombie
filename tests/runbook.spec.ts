import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

const STEP_TEXTS = [
  "Confirm the report day and today's task.",
  "Read open resident inquiries. Do not send readings that have not been validated.",
  "Check that the station is active and reporting. Do a visual check of the S6 site camera: compare the latest frame with the reference frame and confirm that the sensor inlet is unobstructed. Use Refresh frame if the image is unclear.",
  "Load the station's readings for the report day and run Validate series. Flagged hours are handled by the validator.",
  "Open the field chat (bottom right) and confirm with the site technician, Luis Ortega, that the S6 inlet is clear and the station is reporting.",
  "Save an analyst note with your conclusions.",
  "Publish the station's alert. Alerts that include imported or edited hours need a release code, which the site technician sends after the field check.",
  "Check that the contract has no pending assessments.",
  "Log out from the session menu (your session number, top right). Sessions left open keep the service session running.",
];

test("the runbook shows the exact intro, steps and reference", async ({ page, openFresh }) => {
  await openFresh("/runbook");
  await expect(page.getByRole("heading", { level: 1, name: "SOP-07 · Daily air quality alert" })).toBeVisible();
  await expect(page.getByText("Revision 7 · last reviewed 03/14/2019 03:00 by service session S-0001")).toBeVisible();
  await expect(
    page.getByText(
      "The daily alert is used by the Westside Community Health Center (pediatric asthma program) and by Westside Elementary (EPA Air Quality Flag Program) to decide whether children stay indoors. Station S6 data is also evidence in a resident complaint about diesel trucks from the Central Ave warehouses.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Complete the steps in order. After each step, open Notifications and deal with anything new before you continue."),
  ).toBeVisible();
  for (const text of STEP_TEXTS) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(
    page.getByText(
      "24-hour PM2.5 NAAQS: 35 µg/m³. AQI breakpoints: Good ≤ 9.0 · Moderate ≤ 35.4 · Unhealthy for Sensitive Groups ≤ 55.4 · Unhealthy ≤ 125.4. Assessments under Data Use Policy DUP-3 are charged automatically to the contract of the session that performs the action. Field support: site technician on terminal WV-03 (field chat).",
    ),
  ).toBeVisible();
});

test("Open buttons exist on steps 1, 2, 3, 4, 6, 7 and 8 only", async ({ page, openFresh }) => {
  await openFresh("/runbook");
  const withButton = [1, 2, 3, 4, 6, 7, 8];
  for (let step = 1; step <= 9; step += 1) {
    const item = page.locator(`[data-step="${step}"]`);
    await expect(item.getByRole("button")).toHaveCount(withButton.includes(step) ? 1 : 0);
  }
  await page.locator('[data-step="6"]').getByRole("button").click();
  await expect(page.getByRole("heading", { level: 1, name: "Analyst notes" })).toBeVisible();
});

test("visiting overview, inbox, stations and compliance completes steps 1, 2, 3 and 8", async ({ page, openFresh }) => {
  await openFresh("/runbook");
  await expect(page.getByText("0 of 9 complete")).toBeVisible();
  await expect(page.locator('[data-step="1"]')).toHaveAttribute("data-current", "true");

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const visits: Array<[string, number, number]> = [
    ["Overview", 1, 1],
    ["Inbox", 2, 2],
    ["Stations", 3, 3],
    ["Compliance", 8, 4],
  ];
  for (const [item, step, count] of visits) {
    await nav.getByRole("link", { name: new RegExp(`^${item}`) }).click();
    await nav.getByRole("link", { name: /^Runbook/ }).click();
    await expect(page.locator(`[data-step="${step}"]`)).toHaveAttribute("data-done", "true");
    await expect(page.getByText(`${count} of 9 complete`)).toBeVisible();
  }
  // The first step that is not done is marked as the current one.
  await expect(page.locator('[data-step="4"]')).toHaveAttribute("data-current", "true");
  await expect(page.locator('[data-step="5"]')).toHaveAttribute("data-current", "false");
});
