import { test, expect } from "./fixtures";
import {
  alertLines,
  ALERT_LINES_STAGE4,
  cameraAlert,
  clickToStations,
  expectLines,
  NOTE_MOTION,
  NOTE_STAGE4,
  notifications,
  OBSTRUCTION_LINE_1,
  OBSTRUCTION_LINE_2,
  pressReportObstruction,
  rowsOf,
  titleCount,
  visualCheckResult,
} from "./helpers/camera";
import { advance, readActivity, startStory } from "./helpers/engine";

// Path "Report obstruction". The clock is paused, so every duration is measured from the press.

test("Report obstruction: the record, the two-line result, the notification and the same alert", { tag: "@core" }, async ({ page }) => {
  await startStory(page);
  await clickToStations(page);

  await pressReportObstruction(page);

  const vis = rowsOf(await readActivity(page), "VIS");
  expect(vis).toHaveLength(1);
  expect(vis[0].detail).toBe("S6 site camera · obstructed");
  const eventId = vis[0].id;

  // The result block has two lines with a line break between them.
  const line1 = `Obstruction reported (${eventId}) · ${OBSTRUCTION_LINE_1}`;
  expect(await visualCheckResult(page).textContent()).toBe(`${line1}\n${OBSTRUCTION_LINE_2}`);

  // The Notification holds the first line only, and it exists while the result shows the second one.
  const notes = await notifications(page);
  const reported = notes.find((n) => n.title === "Obstruction reported");
  expect(reported?.text).toBe(line1);
  expect(reported?.text).not.toContain("Acknowledged by service session");
  expect(await visualCheckResult(page).textContent()).toContain(OBSTRUCTION_LINE_2);

  // The sequence started at once, from stage 0.
  await expectLines(page, 3);

  // The same motion notification 1.5 s later, and not before.
  await advance(page, 1.4);
  expect(titleCount(await notifications(page), NOTE_MOTION.title)).toBe(0);
  await advance(page, 0.1);
  const motion = (await notifications(page)).find((n) => n.title === NOTE_MOTION.title);
  expect(motion?.text).toBe(NOTE_MOTION.text);
  expect(motion?.stamp).toBe("03:00");

  // The same alert 5 s after the press, with focus on Acknowledge.
  await advance(page, 3.4);
  await expect(cameraAlert(page)).toHaveCount(0);
  await advance(page, 0.1);
  await expect(cameraAlert(page)).toBeVisible();
  expect(await alertLines(page)).toEqual(ALERT_LINES_STAGE4);
  await expect(cameraAlert(page).getByRole("button", { name: "Acknowledge", exact: true })).toBeFocused();
  expect(titleCount(await notifications(page), NOTE_STAGE4.title)).toBe(1);
});
