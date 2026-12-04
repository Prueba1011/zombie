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
import { advance, startStory } from "./helpers/engine";

// Each Story_Timer that the camera can run without Field_Chat: nothing happens a hundredth of a
// second before its duration, and its effect shows exactly at it. The two timers that Luis starts
// ("camera-walk-stage-2" and "camera-who-sequence") and "camera-stage-5-earliest", which needs Luis
// to go silent, belong to the full timeline scenario that Field_Chat owns.

async function tileClipName(page: Page): Promise<string | null> {
  return page.evaluate(() => document.querySelector("[data-live-tile] video")?.getAttribute("data-clip") ?? null);
}

async function tileTime(page: Page): Promise<number> {
  return page.evaluate(() => (document.querySelector("[data-live-tile] video") as HTMLVideoElement | null)?.currentTime ?? 0);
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

test('"camera-stage-5-forced" lands 90 s after the sequence start', async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 89.99);
  await expectLines(page, 4);
  await openStations(page);
  expect(await stationsShowStage5(page)).toBe(false);
  await advance(page, 0.01);
  await expectLines(page, 5);
  expect(await stationsShowStage5(page)).toBe(true);
});

test('"camera-intro-safety" ends an intro at its duration plus 1.5 s', async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  // Stage 1 starts the intro in_1 at 6 s; the manifest gives it 2440 ms, so its safety timer is 3.94 s.
  await advance(page, 6);
  await expectLines(page, 1);

  // The clip plays in msedge or chrome. When it cannot play, the video ends the intro by itself.
  let playable = true;
  try {
    await expect.poll(() => tileTime(page), { timeout: 2000 }).toBeGreaterThan(0);
  } catch {
    playable = false;
  }
  test.skip(!playable, "The tile video cannot play in this browser, so the intro ends without the timer.");

  expect(await tileClipName(page)).toBe("in_1");
  await advance(page, 3.93);
  expect(await tileClipName(page)).toBe("in_1");
  await advance(page, 0.01);
  expect(await tileClipName(page)).toBe("night_3");
});
