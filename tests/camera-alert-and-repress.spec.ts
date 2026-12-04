import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  ackRows,
  alertLines,
  ALERT_LINES_STAGE4,
  ALERT_LINES_STAGE5,
  camDetails,
  cameraAlert,
  clickToStations,
  expectLines,
  IN_ALERT_TEXT,
  LIVE_CAPTION,
  liveTile,
  NOTE_MOTION,
  notifications,
  pressInletClear,
  pressRefreshFrame,
  pressReportObstruction,
  rowsOf,
  tileVideo,
  titleCount,
  visDetails,
} from "./helpers/camera";
import { advance, goTo, pressModalButton, readActivity, showReadings, startStory } from "./helpers/engine";

// The clock is paused, so every duration is measured from the press that starts the sequence.

test("Acknowledge at stage 4 does not stop the alert from reopening at stage 5", { tag: "@core" }, async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);

  await advance(page, 5);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE4);
  await cameraAlert(page).getByRole("button", { name: "Acknowledge", exact: true }).click();
  await expect(cameraAlert(page)).toHaveCount(0);

  await advance(page, 85);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE5);
  // Only the one acknowledgement is on the log.
  expect(await ackRows(page)).toHaveLength(1);
});

test("Open Stations writes no row, and the alert still reopens at stage 5", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await goTo(page, "runbook");

  // The alert opens over the page the visitor is on.
  await advance(page, 5);
  await expect(page.getByRole("heading", { level: 1, name: "SOP-07 · Daily air quality alert" })).toBeVisible();
  await expect(cameraAlert(page)).toBeVisible();

  const before = (await readActivity(page)).length;
  await cameraAlert(page).getByRole("button", { name: "Open Stations", exact: true }).click();
  await expect(cameraAlert(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Site camera · S6", exact: true })).toBeVisible();
  const rows = await readActivity(page);
  expect(rows.length).toBe(before);
  expect(rowsOf(rows, "ACK")).toHaveLength(0);

  await advance(page, 85);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE5);
});

test("a second press adds a VIS row and a motion notification, and does not move the stage 4 time", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);

  // t = 0 s
  await pressInletClear(page);
  // t = 2 s: the first motion notification is there, the second press follows.
  await advance(page, 2);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(1);
  await pressReportObstruction(page);
  expect(await visDetails(page)).toEqual(["S6 site camera · obstructed", "S6 site camera · clear"]);

  // t = 3.5 s: the second press owes its own motion notification 1.5 s after it.
  await advance(page, 1.4);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(1);
  await advance(page, 0.1);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(2);

  // t = 4.9 s and 5.0 s: stage 4 comes 5 s after the first press, not after the second.
  await advance(page, 1.4);
  await expectLines(page, 3);
  await expect(cameraAlert(page)).toHaveCount(0);
  await advance(page, 0.1);
  await expectLines(page, 4);
  await expect(cameraAlert(page)).toBeVisible();
});

test("two presses within 1.5 s each owe a motion notification", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 0.5);
  await pressInletClear(page);
  expect(await visDetails(page)).toHaveLength(2);

  await advance(page, 1.0);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(1);
  await advance(page, 0.5);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(2);
});

test("Refresh frame after the sequence started writes nothing", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  const rowsBefore = (await readActivity(page)).length;
  const notesBefore = (await notifications(page)).length;
  await pressRefreshFrame(page);
  await pressRefreshFrame(page);
  expect((await readActivity(page)).length).toBe(rowsBefore);
  expect((await notifications(page)).length).toBe(notesBefore);
  expect(await camDetails(page)).toEqual([]);
  await expectLines(page, 3);
});

test("the Shared_Modal paints above the Camera_Alert and keeps the focus until it closes", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  // Three recorded actions bring Tension to 3; the visual check makes it 4, which opens the handoff dialog.
  for (let i = 0; i < 3; i += 1) await showReadings(page, "2026-11-22", "S1");
  await clickToStations(page);
  await pressInletClear(page);
  const handoff = page.getByRole("dialog", { name: "Session handoff requested" });
  await expect(handoff).toBeVisible();

  await advance(page, 5);
  await expect(cameraAlert(page)).toBeVisible();
  // The alert opened while the Shared_Modal was open: the focus stays in the Shared_Modal.
  await expect(handoff.getByRole("button", { name: "Allow", exact: true })).toBeFocused();
  // The modal is the top layer at its own center.
  const topTitle = await page.evaluate(() => {
    const modal = document.querySelector('[data-shared-modal] [role="dialog"]') as HTMLElement | null;
    if (!modal) return null;
    const box = modal.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit?.closest('[role="dialog"]')?.querySelector("h2")?.textContent ?? null;
  });
  expect(topTitle).toBe("Session handoff requested");

  // When the modal closes, the focus moves to Acknowledge.
  await pressModalButton(page, "Deny");
  await expect(handoff).toHaveCount(0);
  await expect(cameraAlert(page).getByRole("button", { name: "Acknowledge", exact: true })).toBeFocused();
});

// ---------------------------------------------------------------- the video

interface TileClip {
  clip: string | null;
  time: number;
}

async function readTileClip(page: Page): Promise<TileClip> {
  return page.evaluate(() => {
    const video = document.querySelector("[data-live-tile] video") as HTMLVideoElement | null;
    return video ? { clip: video.getAttribute("data-clip"), time: video.currentTime } : { clip: null, time: 0 };
  });
}

test("the move from stage 2 to stage 3 leaves the tile video on the same clip, still playing", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await pressRefreshFrame(page);
  await pressRefreshFrame(page);
  await expectLines(page, 2);
  await expect(tileVideo(page)).toHaveCount(1);

  // The clip plays in msedge or chrome. When it cannot play, only the visible state of the tile is checked.
  let playable = true;
  try {
    await expect.poll(async () => (await readTileClip(page)).time, { timeout: 3000 }).toBeGreaterThan(0.1);
  } catch {
    playable = false;
  }
  if (!playable) {
    await expect(liveTile(page).getByText(LIVE_CAPTION, { exact: true })).toBeVisible();
    await expect(liveTile(page).getByText("LIVE", { exact: true })).toBeVisible();
    await pressRefreshFrame(page);
    await expectLines(page, 3);
    return;
  }

  const before = await readTileClip(page);
  await pressRefreshFrame(page);
  await expectLines(page, 3);
  const after = await readTileClip(page);
  // The same video element goes on: no new intro, and a clip that was running did not restart.
  expect(after.clip).toBe(before.clip);
  if (before.clip === "in_2") expect(after.time).toBeGreaterThanOrEqual(before.time);
  await expect(tileVideo(page)).toHaveCount(1);
});

test("one video is in the document, in the tile or in the alert, and it goes back to the tile", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await expect(page.locator("video")).toHaveCount(1);
  await expect(liveTile(page).locator("video")).toHaveCount(1);

  await pressInletClear(page);
  await advance(page, 5);
  await expect(cameraAlert(page)).toBeVisible();
  await expect(page.locator("video")).toHaveCount(1);
  await expect(cameraAlert(page).locator("video")).toHaveCount(1);
  await expect(liveTile(page).getByText(IN_ALERT_TEXT, { exact: true })).toBeVisible();

  await cameraAlert(page).getByRole("button", { name: "Acknowledge", exact: true }).click();
  await expect(page.locator("video")).toHaveCount(1);
  await expect(liveTile(page).locator("video")).toHaveCount(1);
  await expect(liveTile(page).getByText(IN_ALERT_TEXT)).toHaveCount(0);
});
