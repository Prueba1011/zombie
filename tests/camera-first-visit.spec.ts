import { test, expect } from "./fixtures";
import {
  analyticsLocator,
  camDetails,
  clickToStations,
  expectLines,
  LIVE_CAPTION,
  liveTile,
  notifications,
  openStations,
  pressInletClear,
  pressRefreshFrame,
  visualCheckResult,
} from "./helpers/camera";
import { advance, goTo, startStory } from "./helpers/engine";

// The clock starts paused on the Overview, so the first Stations visit happens at one exact time
// and every duration below is measured from it.

test("nothing of the camera shows before the first Stations visit; the tile and the first line show at the visit", async ({
  page,
}) => {
  await startStory(page);
  await expect(page.locator("[data-video-analytics]")).toHaveCount(0);
  await expect(liveTile(page)).toHaveCount(0);

  await clickToStations(page);
  await expect(liveTile(page).getByText("LIVE", { exact: true })).toBeVisible();
  await expect(liveTile(page).getByText(LIVE_CAPTION, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Video analytics · CAM-S6-01" })).toBeVisible();
  await expectLines(page, 0);
});

test("the stage 1 line appears 6 s after the first visit and not before", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await expectLines(page, 0);

  await advance(page, 5.9);
  await expectLines(page, 0);
  await advance(page, 0.1);
  await expectLines(page, 1);
});

test("the stage 1 line appears on the clock when the visitor waits on another page after the first visit", async ({
  page,
}) => {
  await startStory(page);
  await clickToStations(page);
  await goTo(page, "overview");

  await advance(page, 5.9);
  await clickToStations(page);
  await expectLines(page, 0);

  await goTo(page, "overview");
  await advance(page, 0.1);
  await clickToStations(page);
  await expectLines(page, 1);
});

test("the story waits for the first Stations visit, and the timer counts from that visit", async ({ page }) => {
  await startStory(page);
  // Ten seconds on another page start nothing.
  await advance(page, 10);
  await clickToStations(page);
  await expectLines(page, 0);

  await advance(page, 5.9);
  await expectLines(page, 0);
  await advance(page, 0.1);
  await expectLines(page, 1);
});

test("each Refresh frame press adds one CAM row and reveals the lines of the new stage", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  expect(await camDetails(page)).toEqual([]);

  await pressRefreshFrame(page);
  expect(await camDetails(page)).toEqual(["S6 site camera · frame 2"]);
  await expectLines(page, 1);

  await pressRefreshFrame(page);
  expect(await camDetails(page)).toEqual(["S6 site camera · frame 3", "S6 site camera · frame 2"]);
  await expectLines(page, 2);

  // The third press reaches stage 3, which shows what stage 2 shows, and starts the sequence.
  await pressRefreshFrame(page);
  expect(await camDetails(page)).toEqual([
    "S6 site camera · frame 4",
    "S6 site camera · frame 3",
    "S6 site camera · frame 2",
  ]);
  await expectLines(page, 3);
  expect(await analyticsLocator(page).count()).toBe(3);

  // Once the sequence has started, a press writes no row, no Notification and no line.
  const before = (await notifications(page)).length;
  await pressRefreshFrame(page);
  expect(await camDetails(page)).toHaveLength(3);
  expect((await notifications(page)).length).toBe(before);
  await expectLines(page, 3);
});

test("a line that appeared stays, and the lines keep their order", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  let seen: string[] = await analyticsLocator(page).allTextContents();
  // Two presses and the 6 s timer stay below the stage 3 sequence, so no dialog covers the page.
  for (let step = 0; step < 2; step += 1) {
    await pressRefreshFrame(page);
    await advance(page, 7);
    await openStations(page);
    const now = await analyticsLocator(page).allTextContents();
    expect(now.length).toBeGreaterThanOrEqual(seen.length);
    expect(now.slice(0, seen.length)).toEqual(seen);
    seen = now;
  }
  expect(seen).toHaveLength(3);
});

// The frame number is one formula for both buttons: min(stage + 1, 3) + 1.
const FRAME_BY_STAGE: Array<{ stage: number; frame: number }> = [
  { stage: 0, frame: 2 },
  { stage: 1, frame: 3 },
  { stage: 2, frame: 4 },
];

for (const { stage, frame } of FRAME_BY_STAGE) {
  test(`at stage ${stage} Refresh frame writes "frame ${frame}"`, async ({ page }) => {
    await startStory(page);
    await clickToStations(page);
    for (let reached = 0; reached < stage; reached += 1) await pressRefreshFrame(page);
    await pressRefreshFrame(page);
    expect((await camDetails(page))[0]).toBe(`S6 site camera · frame ${frame}`);
  });

  test(`at stage ${stage} the visual check shows frame ${String(frame).padStart(4, "0")}`, async ({ page }) => {
    await startStory(page);
    await clickToStations(page);
    for (let reached = 0; reached < stage; reached += 1) await pressRefreshFrame(page);
    await pressInletClear(page);
    await expect(visualCheckResult(page)).toContainText(`inlet clear · frame ${String(frame).padStart(4, "0")} · signed by session S-0013.`);
  });
}
