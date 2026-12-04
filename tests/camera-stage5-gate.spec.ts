import { test, expect } from "./fixtures";
import {
  alertLines,
  ALERT_LINES_STAGE4,
  ALERT_LINES_STAGE5,
  cameraAlert,
  clickToStations,
  expectLines,
  NOTE_STAGE5,
  notifications,
  openStations,
  pressInletClear,
  stationsShowStage5,
  titleCount,
} from "./helpers/camera";
import { keepLuisTalking } from "./helpers/chatFlow";
import { advance, startStory } from "./helpers/engine";

// Placeholder note for the full timeline scenario that Field_Chat owns: the check that stage 5
// comes no earlier than 13 s after the sequence start and no earlier than the end of the typing
// indicator after the beat `dark` needs Luis in the chat, and is written there. Nothing here fakes
// the chat. In this scenario Luis never reaches the end of the beat `dark`, so only the 90 s path
// can bring stage 5.

test("without Luis going silent, no stage 5 effect shows at 13 s and all of them show at 90 s", async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  // Three long replies keep Luis typing past 90 s, so the beat `dark` never ends.
  await keepLuisTalking(page, fieldChat);

  // t = 13 s: stage 4 holds.
  await advance(page, 12.9);
  await expectLines(page, 4);
  await advance(page, 0.1);
  await expectLines(page, 4);
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE4);
  expect(titleCount(await notifications(page), NOTE_STAGE5.title)).toBe(0);
  await openStations(page);
  expect(await stationsShowStage5(page)).toBe(false);

  // t = 60 s: still nothing.
  await advance(page, 47);
  await expectLines(page, 4);
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE4);

  // t = 89.9 s: still nothing. t = 90 s: stage 5 arrives on its own.
  await advance(page, 29.9);
  await expectLines(page, 4);
  expect(await stationsShowStage5(page)).toBe(false);
  await advance(page, 0.1);
  await expectLines(page, 5);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE5);
  expect(titleCount(await notifications(page), NOTE_STAGE5.title)).toBe(1);
  await openStations(page);
  expect(await stationsShowStage5(page)).toBe(true);
});
