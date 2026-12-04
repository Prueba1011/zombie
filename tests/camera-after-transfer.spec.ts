import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  ackRows,
  analyticsTexts,
  camDetails,
  cameraAlert,
  clickToStations,
  liveTile,
  notifications,
  openStations,
  pressInletClear,
  pressRefreshFrame,
  pressReportObstruction,
  stationsShowStage5,
  titleCount,
  visDetails,
  visit,
} from "./helpers/camera";
import { advance, currentHash, logOut, pressModalButton, readActivity, reload, startStory } from "./helpers/engine";

// After the Transfer the camera is still: nothing appears, nothing moves, and what the camera
// could write is refused or skipped.

async function logOutOverAlert(page: Page): Promise<void> {
  // The open alert covers the top bar, so the two menu buttons get their click as DOM events.
  await page.getByRole("button", { name: /^Session S-0013/ }).dispatchEvent("click");
  await page.getByRole("button", { name: "Log out", exact: true }).dispatchEvent("click");
  await expect(page.getByRole("dialog", { name: "Logged out" })).toBeVisible();
  await pressModalButton(page, "OK");
  await expect(page.getByRole("dialog", { name: "Logged out" })).toHaveCount(0);
}

async function tileClipName(page: Page): Promise<string | null> {
  return page.evaluate(() => document.querySelector("[data-live-tile] video")?.getAttribute("data-clip") ?? null);
}

test("after the Transfer nothing in the camera appears or changes, and its actions are refused", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  // t = 1 s: the sequence is at stage 3 and the motion notification is still due.
  await advance(page, 1);
  await logOut(page);
  await pressModalButton(page, "OK");

  await visit(page, "#/stations");
  await expect(liveTile(page)).toBeVisible();
  const lines = await analyticsTexts(page);
  expect(lines).toHaveLength(3);
  const notes = await notifications(page);
  const rows = await readActivity(page);
  const camBefore = await camDetails(page);
  const visBefore = await visDetails(page);
  await visit(page, "#/stations");

  // 120 s later: no line, no notification, no row, no override, no alert.
  await advance(page, 120);
  await expect(liveTile(page)).toBeVisible();
  expect(await analyticsTexts(page)).toEqual(lines);
  expect((await notifications(page)).length).toBe(notes.length);
  expect((await readActivity(page)).length).toBe(rows.length);
  await visit(page, "#/stations");
  await expect(cameraAlert(page)).toHaveCount(0);
  expect(await stationsShowStage5(page)).toBe(false);
  expect(titleCount(await notifications(page), "CAM-S6-01 · motion at lens")).toBe(0);
  expect(titleCount(await notifications(page), "CAM-S6-01 · object detected")).toBe(0);

  // The three camera actions are refused: no row, no result, no camera notification.
  await visit(page, "#/stations");
  await pressRefreshFrame(page);
  await pressInletClear(page);
  await pressReportObstruction(page);
  expect(await camDetails(page)).toEqual(camBefore);
  expect(await visDetails(page)).toEqual(visBefore);
  const after = await notifications(page);
  expect(titleCount(after, "Obstruction reported")).toBe(0);
  expect(titleCount(after, "Visual check recorded")).toBe(1);
  expect(titleCount(after, "Session transferred")).toBeGreaterThan(0);
  await visit(page, "#/stations");
  expect(await analyticsTexts(page)).toEqual(lines);

  // The hold clip of the current stage loops, also after a reload, and the reload starts nothing.
  expect(await tileClipName(page)).toBe("night_4");
  await reload(page);
  await visit(page, "#/stations");
  await expect(liveTile(page)).toBeVisible();
  expect(await tileClipName(page)).toBe("night_4");
  await advance(page, 120);
  expect(await analyticsTexts(page)).toEqual(lines);
  await expect(cameraAlert(page)).toHaveCount(0);
});

test("Acknowledge on an alert that is open at the Transfer closes it and writes nothing", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 5);
  await expect(cameraAlert(page)).toBeVisible();

  await logOutOverAlert(page);
  await expect(cameraAlert(page)).toBeVisible();
  const rows = (await readActivity(page)).length;
  const notes = (await notifications(page)).length;
  const acks = (await ackRows(page)).length;

  await cameraAlert(page).getByRole("button", { name: "Acknowledge", exact: true }).click();
  await expect(cameraAlert(page)).toHaveCount(0);
  expect((await readActivity(page)).length).toBe(rows);
  expect((await notifications(page)).length).toBe(notes);
  expect((await ackRows(page)).length).toBe(acks);
});

test("Open Stations on an alert that is open at the Transfer closes it, opens Stations and writes nothing", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await pressInletClear(page);
  await advance(page, 5);
  await expect(cameraAlert(page)).toBeVisible();

  await logOutOverAlert(page);
  await expect(cameraAlert(page)).toBeVisible();
  const rows = (await readActivity(page)).length;
  const notes = (await notifications(page)).length;

  await cameraAlert(page).getByRole("button", { name: "Open Stations", exact: true }).click();
  await expect(cameraAlert(page)).toHaveCount(0);
  expect(await currentHash(page)).toBe("#/stations");
  await expect(liveTile(page)).toBeVisible();
  // The hold clip of stage 4 loops in the tile.
  expect(await tileClipName(page)).toBe("night_6");
  expect((await readActivity(page)).length).toBe(rows);
  expect((await notifications(page)).length).toBe(notes);

  // Nothing comes later: stage 5 does not arrive.
  await openStations(page);
  await advance(page, 120);
  await expect(cameraAlert(page)).toHaveCount(0);
  expect(await stationsShowStage5(page)).toBe(false);
});
