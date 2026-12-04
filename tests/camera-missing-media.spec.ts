import { test, expect } from "./fixtures";
import {
  alertLines,
  ALERT_LINES_STAGE4,
  ALERT_LINES_STAGE5,
  cameraAlert,
  clickToStations,
  expectLines,
  LIVE_CAPTION,
  liveTile,
  NOTE_STAGE4,
  NOTE_STAGE5,
  notifications,
  openStations,
  pressInletClear,
  stationsShowStage5,
  titleCount,
} from "./helpers/camera";
import { keepLuisTalking } from "./helpers/chatFlow";
import { advance, startStory } from "./helpers/engine";

// The one scenario that intercepts the network: the manifest and every clip file are blocked.
// Every stage, line, notification, alert and table entry must still come at the same clock times
// as with the media present, and nothing may raise an error.

test("with the manifest and every clip blocked, the story runs at the same times", async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.route("**/cam/manifest.json", (route) => route.abort());
  await page.route(/\/cam\/[a-z0-9_]+\.mp4/, (route) => route.abort());

  await startStory(page);
  await clickToStations(page);

  // The tile stays with its badge and caption, and the first line is there.
  await expect(liveTile(page).getByText("LIVE", { exact: true })).toBeVisible();
  await expect(liveTile(page).getByText(LIVE_CAPTION, { exact: true })).toBeVisible();
  await expectLines(page, 0);

  // Stage 1 at 6 s after the first visit.
  await advance(page, 5.9);
  await expectLines(page, 0);
  await advance(page, 0.1);
  await expectLines(page, 1);
  await expect(liveTile(page).getByText(LIVE_CAPTION, { exact: true })).toBeVisible();

  // The sequence from the visual check, as in the other scenarios.
  await pressInletClear(page);
  // Luis keeps typing past 90 s, so only the 90 s timer brings stage 5.
  await keepLuisTalking(page, fieldChat);
  await expectLines(page, 3);
  await advance(page, 4.9);
  await expectLines(page, 3);
  await expect(cameraAlert(page)).toHaveCount(0);
  await advance(page, 0.1);
  await expectLines(page, 4);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE4);
  expect(titleCount(await notifications(page), NOTE_STAGE4.title)).toBe(1);
  await expect(liveTile(page).getByText("Live view open in camera alert", { exact: true })).toBeVisible();

  await advance(page, 84.9);
  await expectLines(page, 4);
  expect(titleCount(await notifications(page), NOTE_STAGE5.title)).toBe(0);
  await advance(page, 0.1);
  await expectLines(page, 5);
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE5);
  expect(titleCount(await notifications(page), NOTE_STAGE5.title)).toBe(1);
  await openStations(page);
  expect(await stationsShowStage5(page)).toBe(true);

  expect(problems).toEqual([]);
});
