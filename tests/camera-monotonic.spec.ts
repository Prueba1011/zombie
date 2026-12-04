import fc from "fast-check";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  analyticsTexts,
  camDetails,
  cameraAlert,
  liveTile,
  stationsShowStage5,
  visit,
  visualCheckResult,
} from "./helpers/camera";
import { currentHash, dismissHandoff, dismissToasts, reload, startStory } from "./helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

// Property 1 (nothing seen earlier goes away), Property 2 (the frame number and the end of Refresh
// frame) and Property 3 (the sequence starts once). The scenario drives the console with random
// presses, page changes, clock advances and reloads. The clock is paused, so the model keeps the
// time exactly. Chat messages go in only when the chat launcher exists.

const PAGES = [
  "#/overview",
  "#/runbook",
  "#/stations",
  "#/data",
  "#/notes",
  "#/alerts",
  "#/inbox",
  "#/compliance",
  "#/activity",
  "#/notifications",
] as const;

type Step =
  | { type: "refresh" }
  | { type: "inlet" }
  | { type: "obstruct" }
  | { type: "ack" }
  | { type: "navigate"; hash: (typeof PAGES)[number] }
  | { type: "clock"; ms: number }
  | { type: "reload" }
  | { type: "chat"; text: string };

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  { weight: 4, arbitrary: fc.constant<Step>({ type: "refresh" }) },
  { weight: 2, arbitrary: fc.constant<Step>({ type: "inlet" }) },
  { weight: 1, arbitrary: fc.constant<Step>({ type: "obstruct" }) },
  { weight: 1, arbitrary: fc.constant<Step>({ type: "ack" }) },
  { weight: 3, arbitrary: fc.constantFrom(...PAGES).map((hash): Step => ({ type: "navigate", hash })) },
  {
    weight: 5,
    arbitrary: fc
      .oneof(fc.integer({ min: 100, max: 40_000 }), fc.constantFrom(1500, 5000, 6000, 13_000, 85_000, 90_000))
      .map((ms): Step => ({ type: "clock", ms })),
  },
  { weight: 2, arbitrary: fc.constant<Step>({ type: "reload" }) },
  { weight: 1, arbitrary: fc.constantFrom("Is anyone there?", "Check the pole").map((text): Step => ({ type: "chat", text })) },
);

/** What the model expects, and what the page has shown so far. */
class CameraModel {
  /** Controlled clock time since the start of the run, in ms. */
  clock = 0;
  firstVisit: number | null = null;
  sequenceStart: number | null = null;
  /** Refresh frame presses that wrote a row. */
  refreshes = 0;
  /** Times at which a press of Acknowledge closed an open alert. */
  acks: number[] = [];
  seenLines: string[] = [];
  seenStage5Table = false;
  maxAlertLines = 0;
  /** With a chat on the page the story has more triggers, so only the monotonic checks stay. */
  chatInvolved = false;

  get feedStarted(): boolean {
    return this.firstVisit !== null;
  }
}

async function chatLauncherExists(page: Page): Promise<boolean> {
  return (await page.getByRole("button", { name: /field chat/i }).count()) > 0;
}

/** Opens the Stations Page by its address and notes the first visit. */
async function ensureStations(page: Page, model: CameraModel): Promise<void> {
  if ((await currentHash(page)) !== "#/stations") await visit(page, "#/stations");
  await liveTile(page).waitFor();
  if (model.firstVisit === null) model.firstVisit = model.clock;
}

async function readLines(page: Page): Promise<string[]> {
  return analyticsTexts(page);
}

async function alertIsOpen(page: Page): Promise<boolean> {
  return (await cameraAlert(page).count()) > 0;
}

function frameText(linesBefore: number): string {
  return String(Math.min(linesBefore, 3) + 1).padStart(4, "0");
}

async function pressRefresh(page: Page, model: CameraModel): Promise<void> {
  await ensureStations(page, model);
  if (await alertIsOpen(page)) return;
  await dismissHandoff(page);
  await dismissToasts(page);
  const linesBefore = (await readLines(page)).length;
  const before = await camDetails(page);
  await ensureStations(page, model);
  await liveTile(page).getByRole("button", { name: "Refresh frame", exact: true }).click();
  const after = await camDetails(page);
  await ensureStations(page, model);

  if (model.sequenceStart !== null) {
    // Once the sequence has started, Refresh frame writes nothing.
    expect(after).toEqual(before);
    return;
  }
  // Before it, each press writes one row, and its number is min(stage + 1, 3) + 1.
  expect(after.length).toBe(before.length + 1);
  const expected = `S6 site camera · frame ${Number(frameText(linesBefore))}`;
  expect(after[0]).toBe(expected);
  model.refreshes += 1;
  if (after[0].endsWith("frame 4")) model.sequenceStart = model.clock;
}

async function pressVisualCheck(page: Page, model: CameraModel, button: "Inlet clear" | "Report obstruction"): Promise<void> {
  await ensureStations(page, model);
  if (await alertIsOpen(page)) return;
  await dismissHandoff(page);
  await dismissToasts(page);
  const linesBefore = (await readLines(page)).length;
  await page.getByRole("button", { name: button, exact: true }).click();
  if (model.sequenceStart === null) model.sequenceStart = model.clock;
  if (button === "Inlet clear") {
    await expect(visualCheckResult(page)).toContainText(`inlet clear · frame ${frameText(linesBefore)} · signed by session S-0013.`);
  } else {
    await expect(visualCheckResult(page)).toContainText("S6 flagged as obstructed");
  }
}

async function pressAcknowledge(page: Page, model: CameraModel): Promise<void> {
  if (!(await alertIsOpen(page))) return;
  await dismissHandoff(page);
  await cameraAlert(page).getByRole("button", { name: "Acknowledge", exact: true }).click();
  model.acks.push(model.clock);
}

async function sendChat(page: Page, text: string): Promise<void> {
  const launcher = page.getByRole("button", { name: /field chat/i });
  if ((await launcher.count()) === 0) return;
  try {
    await launcher.first().click({ timeout: 1500 });
    const box = page.getByRole("textbox", { name: /message luis/i });
    if ((await box.count()) === 0) return;
    await box.fill(text, { timeout: 1500 });
    await page.getByRole("button", { name: "Send", exact: true }).click({ timeout: 1500 });
  } catch {
    // The chat is covered or closed: the press does nothing.
  }
}

async function perform(page: Page, model: CameraModel, step: Step): Promise<void> {
  switch (step.type) {
    case "refresh":
      await pressRefresh(page, model);
      return;
    case "inlet":
      await pressVisualCheck(page, model, "Inlet clear");
      return;
    case "obstruct":
      await pressVisualCheck(page, model, "Report obstruction");
      return;
    case "ack":
      await pressAcknowledge(page, model);
      return;
    case "navigate":
      await visit(page, step.hash);
      if (step.hash === "#/stations") {
        await liveTile(page).waitFor();
        if (model.firstVisit === null) model.firstVisit = model.clock;
      }
      return;
    case "clock":
      await page.clock.runFor(step.ms);
      await page.waitForTimeout(40);
      model.clock += step.ms;
      return;
    case "reload":
      await reload(page);
      return;
    case "chat":
      if (await chatLauncherExists(page)) {
        model.chatInvolved = true;
        await sendChat(page, step.text);
      }
      return;
  }
}

/** Reads the camera from the Stations Page and checks every property that holds at this step. */
async function check(page: Page, model: CameraModel): Promise<void> {
  if (!model.feedStarted) {
    // Nothing of the camera has started, so nothing shows.
    await expect(cameraAlert(page)).toHaveCount(0);
    return;
  }
  const previous = await currentHash(page);
  if (previous !== "#/stations") await visit(page, "#/stations");
  await liveTile(page).waitFor();
  const lines = await readLines(page);
  const stage5Table = await stationsShowStage5(page);
  const alertLines = await cameraAlert(page).locator("[data-alert-line]").count();
  if (previous !== "#/stations") await visit(page, previous);

  // Property 1: what was shown stays shown, and the lines come in their fixed order.
  expect(lines.slice(0, model.seenLines.length)).toEqual(model.seenLines);
  expect([1, 2, 3, 4, 6]).toContain(lines.length);
  model.seenLines = lines;
  if (model.seenStage5Table) expect(stage5Table).toBe(true);
  if (stage5Table) model.seenStage5Table = true;
  expect([0, 1, 4]).toContain(alertLines);
  if (alertLines > 0) {
    expect(alertLines).toBeGreaterThanOrEqual(model.maxAlertLines);
    model.maxAlertLines = alertLines;
  }
  // The stage 5 effects come together.
  expect(lines.length === 6).toBe(stage5Table);

  if (model.chatInvolved) return;

  // Property 3 and the timer values: from one first visit and one sequence start.
  const sinceFirst = model.clock - (model.firstVisit ?? model.clock);
  if (sinceFirst >= 6000) expect(lines.length).toBeGreaterThanOrEqual(2);
  if (model.refreshes === 0 && model.sequenceStart === null && sinceFirst < 6000) expect(lines.length).toBe(1);

  if (model.sequenceStart === null) {
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(alertLines).toBe(0);
    return;
  }
  const since = model.clock - model.sequenceStart;
  expect(lines.length >= 4).toBe(since >= 5000);
  expect(lines.length === 6).toBe(since >= 90_000);
  expect(stage5Table).toBe(since >= 90_000);

  // The alert is open from each of its stages until an Acknowledge that came after that stage.
  const lastChange = since >= 90_000 ? model.sequenceStart + 90_000 : since >= 5000 ? model.sequenceStart + 5000 : null;
  if (lastChange === null) {
    expect(alertLines).toBe(0);
  } else if (!model.acks.some((time) => time >= lastChange)) {
    expect(alertLines).toBeGreaterThan(0);
  }
}

test.describe("camera properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("what the camera showed never goes back, and its numbers and times hold", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(stepArb, { minLength: 3, maxLength: 10 }), async (steps) => {
        await startStory(page);
        const model = new CameraModel();
        model.chatInvolved = false;
        for (const step of steps) {
          await perform(page, model, step);
          await check(page, model);
        }
      }),
      engineParams("cameraMonotonic"),
    );
  });
});
