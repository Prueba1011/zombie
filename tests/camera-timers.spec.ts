import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  cameraAlert,
  clickToStations,
  expectLines,
  NOTE_MOTION,
  notifications,
  pressInletClear,
  stationsShowStage5,
  titleCount,
  openStations,
} from "./helpers/camera";
import { keepLuisTalking } from "./helpers/chatFlow";
import { advance, startStory } from "./helpers/engine";

// Each Story_Timer that the camera can run without Field_Chat: nothing happens a hundredth of a
// second before its duration, and its effect shows exactly at it. The two timers that Luis starts
// ("camera-walk-stage-2" and "camera-who-sequence") and "camera-stage-5-earliest", which needs Luis
// to go silent, belong to the full timeline scenario that Field_Chat owns.

/** The one video of the feed is in the tile, or in the alert while the alert is open. */
async function feedClipName(page: Page): Promise<string | null> {
  return page.evaluate(() => document.querySelector("video")?.getAttribute("data-clip") ?? null);
}

async function feedTime(page: Page): Promise<number> {
  return page.evaluate(() => (document.querySelector("video") as HTMLVideoElement | null)?.currentTime ?? 0);
}

test('"camera-stage-1" lands 6 s after the first visit', async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await advance(page, 5.99);
  await expectLines(page, 0);
  await advance(page, 0.01);
  await expectLines(page, 1);
});

test('"camera-stage-4" lands 5 s after the sequence start', async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 4.99);
  await expectLines(page, 3);
  await expect(cameraAlert(page)).toHaveCount(0);
  await advance(page, 0.01);
  await expectLines(page, 4);
  await expect(cameraAlert(page)).toBeVisible();
});

test('"camera-motion-notification" lands 1.5 s after a press', async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 1.49);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(0);
  await advance(page, 0.01);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(1);
});

test('"camera-stage-5-forced" lands 90 s after the sequence start', async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  // Luis keeps typing, so only the 90 s timer can bring stage 5.
  await keepLuisTalking(page, fieldChat);
  await advance(page, 89.99);
  await expectLines(page, 4);
  await openStations(page);
  expect(await stationsShowStage5(page)).toBe(false);
  await advance(page, 0.01);
  await expectLines(page, 5);
  expect(await stationsShowStage5(page)).toBe(true);
});

test('"camera-intro-safety" ends an intro at its duration plus 1.5 s', async ({ page }) => {
  // (The clip duration, 8120 ms, comes from the manifest that the clip builder wrote.)
  test.setTimeout(60_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  // Stage 4 starts the intro in_4 5 s later. It lasts 8.12 s in the manifest, so its safety timer
  // is 9.62 s, long before the clip itself could end in real time.
  await advance(page, 5);
  await expectLines(page, 4);
  await expect(cameraAlert(page)).toBeVisible();

  // The clip plays in msedge or chrome. When it cannot play, the video ends the intro by itself.
  let playable = true;
  try {
    await expect.poll(() => feedTime(page), { timeout: 3000 }).toBeGreaterThan(0);
  } catch {
    playable = false;
  }
  test.skip(!playable, "The video cannot play in this browser, so the intro ends without the timer.");

  expect(await feedClipName(page)).toBe("in_4");
  await advance(page, 9.61);
  expect(await feedClipName(page)).toBe("in_4");
  await advance(page, 0.01);
  expect(await feedClipName(page)).toBe("night_6");
});
