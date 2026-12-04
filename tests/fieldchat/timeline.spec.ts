import { test, expect } from "../fixtures";
import { cameraAlert, clickToStations, expectLines } from "../helpers/camera";
import {
  ALL_BEAT_LINES,
  BEATS,
  luisTexts,
  openPanel,
  StoryClock,
  statusDot,
  statusText,
  storyModel,
  STATUS,
  TAKEOVER,
  typingShown,
} from "../helpers/chat";
import { buildForcedTakeover } from "../helpers/chatFlow";
import { startStory } from "../helpers/engine";

// Scenario 6. The whole story with no click after the first visit to Stations: the beats in order,
// each line at its time, the silence step, the Takeover and the camera in the same run. The times
// come from the brief: hello 1.5 s after the visit, dark 6 s after the last panic line, the typing
// state 7 s after the last dark line for 6 s, "Check the sensors." 2.5 s after "I did it.".

test("from the first visit to the Takeover the chat and the camera follow their timers with no click", { tag: "@core" }, async ({ page }) => {
  test.setTimeout(240_000);
  const model = storyModel();
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);

  type Check = { at: number; run: () => Promise<void> };
  const checks: Check[] = [];
  const at = (time: number, run: () => Promise<void>) => checks.push({ at: time, run });

  // hello: nothing for 1.5 s, then the typing state.
  at(1499, async () => {
    expect(await typingShown(page)).toBe(false);
    expect(await statusText(page)).toBe(STATUS.normal);
    expect(await statusDot(page)).toBe("green");
    expect(await luisTexts(page)).toEqual([]);
  });
  at(1500, async () => {
    expect(await typingShown(page)).toBe(true);
  });

  // The camera: stage 1 at 6 s, stage 2 nine seconds after the last line of walk.
  at(5999, () => expectLines(page, 0));
  at(6000, () => expectLines(page, 1));
  at(model.stage2 - 1, () => expectLines(page, 1));
  at(model.stage2, () => expectLines(page, 2));

  // Every line, one millisecond before and at its time.
  model.lines.forEach((line, index) => {
    const expected = model.lines.slice(0, index).map((entry) => entry.text);
    at(line.at - 1, async () => expect(await luisTexts(page)).toEqual(expected));
    at(line.at, async () => expect(await luisTexts(page)).toEqual([...expected, line.text]));
  });

  // The sequence: the Camera_Alert at stage 4, 5 s after it starts, 12 s after the last line of who.
  at(model.stage4 - 1, async () => expect(await cameraAlert(page).count()).toBe(0));
  at(model.stage4, async () => {
    expect(await cameraAlert(page).count()).toBe(1);
    await expectLines(page, 4);
  });

  // dark comes 6 s after the last line of panic: until then the typing state is off.
  at(model.darkRelease - 1, async () => {
    expect((await luisTexts(page)).slice(-1)).toEqual([BEATS.panic[6]]);
    expect(await typingShown(page)).toBe(false);
  });
  at(model.darkRelease, async () => expect(await typingShown(page)).toBe(true));

  // The silence: 7 s with no typing state, then the typing state for 6 s with no new line.
  const lineCountAtDarkEnd = ALL_BEAT_LINES.length;
  at(model.silenceTypingStart - 1, async () => {
    expect(await typingShown(page)).toBe(false);
    expect(await luisTexts(page)).toHaveLength(lineCountAtDarkEnd);
  });
  at(model.silenceTypingStart, async () => {
    expect(await typingShown(page)).toBe(true);
    expect(await luisTexts(page)).toHaveLength(lineCountAtDarkEnd);
  });
  at(model.gone - 1, async () => {
    expect(await typingShown(page)).toBe(true);
    expect(await luisTexts(page)).toHaveLength(lineCountAtDarkEnd);
    expect(await statusText(page)).toBe(STATUS.typing);
  });

  // The Takeover: the header turns, "I did it." appears with no typing state, the camera is at stage 5.
  at(model.gone, async () => {
    expect(await statusText(page)).toBe(STATUS.takeover);
    expect(await statusDot(page)).toBe("red");
    expect(await typingShown(page)).toBe(false);
    expect((await luisTexts(page)).slice(lineCountAtDarkEnd)).toEqual([TAKEOVER.first]);
    await expectLines(page, 5);
  });
  at(model.gone + 2499, async () => {
    expect((await luisTexts(page)).slice(lineCountAtDarkEnd)).toEqual([TAKEOVER.first]);
    expect(await typingShown(page)).toBe(false);
  });
  at(model.gone + 2500, async () => {
    expect((await luisTexts(page)).slice(lineCountAtDarkEnd)).toEqual([TAKEOVER.first, TAKEOVER.second]);
    expect(await typingShown(page)).toBe(false);
  });

  // Run the checks in the order of their times, a check at a time.
  checks.sort((a, b) => a.at - b.at);
  for (const check of checks) {
    await clock.to(check.at);
    await check.run();
  }
});

// The forced Takeover (Requirement 13.3, 13.4, 13.7). A long queue keeps Luis typing when the 90 s path
// brings stage 5. The queued beat lines vanish, the lines already shown stay, the queued reply vanishes,
// and "I did it." follows.
test("stage 5 by the 90 s path ends Luis's dialogue: queued beat lines and replies vanish, shown lines stay", async ({ page, fieldChat }) => {
  test.setTimeout(240_000);
  await startStory(page);
  const { clock, luisBefore } = await buildForcedTakeover(page, fieldChat);

  // One millisecond before: stage 4, Luis typing, the last lines of panic still queued.
  await expectLines(page, 4);
  expect(await typingShown(page)).toBe(true);
  expect(luisBefore).not.toContain(BEATS.panic[6]);

  await clock.to(90_000);
  await expectLines(page, 5);
  expect(await luisTexts(page)).toEqual([...luisBefore, TAKEOVER.first]);
  expect(await typingShown(page)).toBe(false);
  expect(await statusText(page)).toBe(STATUS.takeover);

  await clock.to(92_500);
  await clock.to(200_000);
  const texts = await luisTexts(page);
  expect(texts.slice(0, luisBefore.length)).toEqual(luisBefore);
  // None of the queued beat lines came back, and no reply was added.
  for (const line of [BEATS.panic[4], BEATS.panic[5], BEATS.panic[6], ...BEATS.dark]) expect(texts).not.toContain(line);
  expect(texts).toContain(TAKEOVER.second);
});
