import fc from "fast-check";
import type { Page } from "@playwright/test";
import { test, expect, FIELD_CHAT_STUB_REPLY } from "../fixtures";
import { cameraAlert, liveTile, pressInletClear, pressRefreshFrame, pressReportObstruction, visit } from "../helpers/camera";
import { ALL_BEAT_LINES, launcher, readLog, sendMessage, tick, TAKEOVER } from "../helpers/chat";
import { dismissHandoff, dismissToasts, reload, startStory } from "../helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "../helpers/fastcheck";

// Property 1 (scenario 3). For random navigation, messages, Refresh frame, visual checks, opening and
// closing the panel, clock advances and reloads, the beat lines in the log are a prefix, in order, of
// the lines of the five beats, and none appears twice.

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
  | { type: "navigate"; hash: (typeof PAGES)[number] }
  | { type: "message"; text: string }
  | { type: "refresh" }
  | { type: "inlet" }
  | { type: "obstruct" }
  | { type: "toggle" }
  | { type: "clock"; ms: number }
  | { type: "reload" };

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom(...PAGES).map((hash): Step => ({ type: "navigate", hash })) },
  {
    weight: 3,
    arbitrary: fc.constantFrom("Is anyone there?", "Check the pole", "What do you see?", "ok").map((text): Step => ({ type: "message", text })),
  },
  { weight: 2, arbitrary: fc.constant<Step>({ type: "refresh" }) },
  { weight: 1, arbitrary: fc.constant<Step>({ type: "inlet" }) },
  { weight: 1, arbitrary: fc.constant<Step>({ type: "obstruct" }) },
  { weight: 3, arbitrary: fc.constant<Step>({ type: "toggle" }) },
  {
    weight: 7,
    arbitrary: fc
      .oneof(fc.integer({ min: 100, max: 30_000 }), fc.constantFrom(1500, 2200, 6000, 9000, 12_000))
      .map((ms): Step => ({ type: "clock", ms })),
  },
  { weight: 2, arbitrary: fc.constant<Step>({ type: "reload" }) },
);

/** Clears what could cover the chat: the handoff dialog, toasts and the camera alert. */
async function clear(page: Page): Promise<void> {
  await dismissHandoff(page);
  await dismissToasts(page);
  const alert = cameraAlert(page);
  if ((await alert.count()) > 0) await alert.getByRole("button", { name: "Acknowledge", exact: true }).click();
}

async function onStations(page: Page): Promise<void> {
  await visit(page, "#/stations");
  await liveTile(page).waitFor();
}

async function perform(page: Page, step: Step): Promise<void> {
  await clear(page);
  switch (step.type) {
    case "navigate":
      await visit(page, step.hash);
      return;
    case "message":
      await sendMessage(page, step.text);
      return;
    case "refresh":
      await onStations(page);
      await pressRefreshFrame(page);
      return;
    case "inlet":
      await onStations(page);
      await pressInletClear(page);
      return;
    case "obstruct":
      await onStations(page);
      await pressReportObstruction(page);
      return;
    case "toggle":
      await launcher(page).click();
      return;
    case "clock":
      await tick(page, step.ms);
      return;
    case "reload":
      await reload(page);
      return;
  }
}

/** The beat lines of the log, without replies and without anything from the Takeover on. */
async function beatLinesOf(page: Page): Promise<string[]> {
  await clear(page);
  const texts = (await readLog(page)).filter((line) => line.sender === "luis").map((line) => line.text);
  const takeover = texts.indexOf(TAKEOVER.first);
  const beforeTakeover = takeover === -1 ? texts : texts.slice(0, takeover);
  return beforeTakeover.filter((text) => text !== FIELD_CHAT_STUB_REPLY);
}

test("the beat lines appear in beat order, each once, whatever the visitor does", async ({ page }) => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);
  await fc.assert(
    fc.asyncProperty(fc.array(stepArb, { minLength: 3, maxLength: 9 }), async (steps) => {
      // Every run starts on the Stations Page, so the story has started.
      await startStory(page, { hash: "/stations" });
      await liveTile(page).waitFor();
      for (const step of steps) {
        await perform(page, step);
        const lines = await beatLinesOf(page);
        expect(lines).toEqual(ALL_BEAT_LINES.slice(0, lines.length));
        expect(new Set(lines).size).toBe(lines.length);
      }
    }),
    engineParams("fieldChatBeatOrder"),
  );
});
