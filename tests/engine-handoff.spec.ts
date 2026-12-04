import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  advance,
  notificationTitles,
  pressModalButton,
  readActivity,
  readNotifications,
  showReadings,
  startStory,
} from "./helpers/engine";

const DIALOG = { title: "Session handoff requested" };
const BODY =
  "Service session S-0001 is requesting control of session S-0013 to finish pending jobs (PJ-0193, EXP, PUB draft). Requested 03/14/2019 03:00 · expires in 30 s.";

/** The Notifications of the ladder steps, the handoff and the runbook scare. */
const LADDER_TITLES = [
  "New inquiry #2041",
  "Review hold closed",
  "Note replaced another user's record",
  "Data integrity incident DI-2026-0193",
  "Session summary sent",
  "Compliance updated",
  "Handoff accepted",
  "Runbook updated",
];

async function ladderTitles(page: Page): Promise<string[]> {
  return (await notificationTitles(page)).filter((t) => LADDER_TITLES.includes(t));
}

/** Four recorded actions bring Tension to 4, and the fourth releases the handoff. */
async function reachHandoff(page: Page): Promise<void> {
  await startStory(page);
  for (let i = 0; i < 4; i += 1) await showReadings(page, "2026-11-22", "S1");
}

for (const button of ["Deny", "Allow"] as const) {
  test(`the handoff dialog and the answer "${button}"`, { tag: "@core" }, async ({ page }) => {
    await reachHandoff(page);

    const dialog = page.getByRole("dialog", { name: DIALOG.title });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(BODY);
    await expect(dialog.getByRole("button")).toHaveText(["Deny", "Allow"]);
    // Focus is inside the dialog, and Escape does not close it.
    expect(await page.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();

    // While the dialog is open the Heartbeat has no effect.
    // (A dialog does not pause the other timers, so the scares and the Self_Act may still speak.)
    const titlesBefore = await ladderTitles(page);
    await advance(page, 40);
    expect(await ladderTitles(page)).toEqual(titlesBefore);

    await pressModalButton(page, button);
    await expect(dialog).toHaveCount(0);

    const hnd = (await readActivity(page)).find((r) => r.code === "HND");
    expect(hnd).toMatchObject({ session: "S-0013", detail: `S-0013 → S-0001 · granted · ${button.toLowerCase()}` });
    const accepted = (await readNotifications(page)).find((n) => n.title === "Handoff accepted");
    expect(accepted?.text).toBe(
      `Control of session S-0013 is now shared with S-0001 (${hnd?.id}). Pending jobs will run under your session.`,
    );

    await expect(page.getByRole("button", { name: "Session S-0013 · shared" })).toBeVisible();
    await expect(page).toHaveTitle("DataOps · S-0001");

    // The Runbook updated scare follows 5 s after the answer, and not before.
    await advance(page, 4.9);
    expect(await notificationTitles(page)).not.toContain("Runbook updated");
    await advance(page, 0.2);
    expect(await notificationTitles(page)).toContain("Runbook updated");
  });
}

test("a reload while the handoff dialog is open shows it again, and the answer is written once", async ({ page }) => {
  await reachHandoff(page);
  await expect(page.getByRole("dialog", { name: DIALOG.title })).toBeVisible();
  const eventsBefore = (await readActivity(page)).length;
  const notificationsBefore = await ladderTitles(page);

  await page.reload();
  const dialog = page.getByRole("dialog", { name: DIALOG.title });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(BODY);
  await expect(dialog.getByRole("button")).toHaveText(["Deny", "Allow"]);
  expect((await readActivity(page)).filter((r) => r.code === "HND")).toHaveLength(0);
  expect((await readActivity(page)).length).toBe(eventsBefore);
  expect(await ladderTitles(page)).toEqual(notificationsBefore);

  // 20 s while it stays open: no ladder effect and no Runbook updated.
  await advance(page, 20);
  expect(await ladderTitles(page)).toEqual(notificationsBefore);

  await pressModalButton(page, "Allow");
  expect((await readActivity(page)).filter((r) => r.code === "HND")).toHaveLength(1);
  expect((await readNotifications(page)).filter((n) => n.title === "Handoff accepted")).toHaveLength(1);

  await advance(page, 4.9);
  expect(await notificationTitles(page)).not.toContain("Runbook updated");
  await advance(page, 0.2);
  expect(await notificationTitles(page)).toContain("Runbook updated");

  // A further reload does not open the dialog again.
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
