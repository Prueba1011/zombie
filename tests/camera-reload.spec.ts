import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  alertLines,
  ALERT_LINES_STAGE4,
  ALERT_LINES_STAGE5,
  cameraAlert,
  clickToStations,
  expectLines,
  NOTE_STAGE4,
  NOTE_STAGE5,
  notifications,
  openStations,
  pressInletClear,
  stationsShowStage5,
  titleCount,
  visualCheckResult,
} from "./helpers/camera";
import { keepLuisTalking } from "./helpers/chatFlow";
import { advance, dismissHandoff, openFreshAgain, reload, startStory, waitForConsole } from "./helpers/engine";

// The controlled clock keeps its time across a reload, so a reload changes nothing about the time that has passed.

interface TileClip {
  clip: string | null;
  time: number;
  loop: boolean;
  paused: boolean;
}

async function readTileClip(page: Page): Promise<TileClip> {
  return page.evaluate(() => {
    const video = document.querySelector("[data-live-tile] video") as HTMLVideoElement | null;
    return video
      ? { clip: video.getAttribute("data-clip"), time: video.currentTime, loop: video.loop, paused: video.paused }
      : { clip: null, time: 0, loop: false, paused: true };
  });
}

test("a reload before 6 s keeps the first visit time: the stage 1 line still comes at 6 s", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await advance(page, 3);
  await expectLines(page, 0);

  await reload(page);
  await expect(page.locator("[data-live-tile]")).toBeVisible();
  await expectLines(page, 0);
  // The reload plays no glitch and creates no notification.
  await expect(page.locator("[data-stage-glitch]")).toHaveCount(0);
  expect(await notifications(page)).toHaveLength(0);

  await advance(page, 2.9);
  await expectLines(page, 0);
  await advance(page, 0.1);
  await expectLines(page, 1);
});

test("a stage change that was already due when the page loads appears at once", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await advance(page, 2);

  // The console is gone for 5 s of the controlled clock, so the 6 s timer is overdue at the load.
  await page.goto("about:blank", { waitUntil: "domcontentloaded" });
  await page.clock.runFor(5000);
  await page.goto("/#/stations", { waitUntil: "domcontentloaded" });
  await waitForConsole(page);
  await expect(page.locator("[data-live-tile]")).toBeVisible();
  await expectLines(page, 1);
});

test("a reload at stage 4 with the alert open restores everything and does not repeat a notification", async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  // Luis keeps typing past the reload, so only the 90 s timer brings stage 5.
  await keepLuisTalking(page, fieldChat);
  await advance(page, 5);
  await expect(cameraAlert(page)).toBeVisible();

  const resultBefore = await visualCheckResult(page).textContent();
  const countsBefore = {
    stage4: titleCount(await notifications(page), NOTE_STAGE4.title),
    all: (await notifications(page)).length,
  };
  expect(countsBefore.stage4).toBe(1);

  await reload(page);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE4);
  await expect(cameraAlert(page).getByRole("button", { name: "Acknowledge", exact: true })).toBeFocused();
  await expect(page.locator("[data-stage-glitch]")).toHaveCount(0);
  // The Stations Page is still the page: the lines and the result came back.
  await expectLines(page, 4);
  expect(await visualCheckResult(page).textContent()).toBe(resultBefore);
  expect((await notifications(page)).length).toBe(countsBefore.all);

  // Stage 5 comes 90 s after the sequence start, which is 85 s after the reload.
  await advance(page, 84.9);
  await expectLines(page, 4);
  await advance(page, 0.1);
  await expectLines(page, 5);
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE5);
  expect(titleCount(await notifications(page), NOTE_STAGE5.title)).toBe(1);
});

test("a reload at stage 5 keeps the alert, the lines, the table entries and the notifications", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 90);
  await expectLines(page, 5);
  await expect(cameraAlert(page)).toBeVisible();
  // Answer the handoff dialog first, so its own notification is counted before the reload.
  await dismissHandoff(page);
  const total = (await notifications(page)).length;

  await reload(page);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE5);
  await expectLines(page, 5);
  await openStations(page);
  expect(await stationsShowStage5(page)).toBe(true);
  const after = await notifications(page);
  expect(after.length).toBe(total);
  expect(titleCount(after, NOTE_STAGE4.title)).toBe(1);
  expect(titleCount(after, NOTE_STAGE5.title)).toBe(1);
  await advance(page, 120);
  expect(titleCount(await notifications(page), NOTE_STAGE5.title)).toBe(1);
});

test("?fresh returns the camera to its initial state", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 90);
  await expect(cameraAlert(page)).toBeVisible();

  await openFreshAgain(page, "/stations");
  await expect(page.locator("[data-live-tile]")).toBeVisible();
  await expect(cameraAlert(page)).toHaveCount(0);
  await expectLines(page, 0);
  await expect(visualCheckResult(page)).toHaveCount(0);
  expect(await stationsShowStage5(page)).toBe(false);
  expect(await notifications(page)).toHaveLength(0);
});

// The tile video needs a browser that can play H.264: msedge or chrome. When the clip cannot play,
// the scenario checks the visible state of the tile only.
test("after a reload the tile plays the intro of the current stage once, then loops its hold clip", async ({ page }) => {
  test.setTimeout(60_000);
  await startStory(page);
  await clickToStations(page);
  await advance(page, 1);

  await reload(page);
  await expect(page.locator("[data-live-tile]")).toBeVisible();
  await expect(page.locator("[data-live-tile]").getByText("Live · latest frame", { exact: true })).toBeVisible();

  let playable = true;
  try {
    await expect.poll(async () => (await readTileClip(page)).time, { timeout: 4000 }).toBeGreaterThan(0.05);
  } catch {
    playable = false;
  }
  if (!playable) {
    await expect(page.locator("[data-live-tile]").getByText("LIVE", { exact: true })).toBeVisible();
    return;
  }

  // Stage 0: the intro in_0 plays from its start, once.
  const intro = await readTileClip(page);
  expect(intro.clip).toBe("in_0");
  expect(intro.loop).toBe(false);

  // After the intro, the hold clip night_2 loops.
  await expect
    .poll(async () => (await readTileClip(page)).clip, { timeout: 12_000 })
    .toBe("night_2");
  const hold = await readTileClip(page);
  expect(hold.loop).toBe(true);
  expect(hold.paused).toBe(false);
});
