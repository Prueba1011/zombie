import fc from "fast-check";
import { test, expect } from "./fixtures";
import {
  advance,
  countNotifications,
  goTo,
  readActivity,
  reload,
  showReadings,
  startStory,
} from "./helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

type Visit = "inbox" | "data" | "runbook" | "overview" | "notes" | "stations";

type Step =
  | { type: "visit"; page: Visit }
  | { type: "show" }
  | { type: "reload" }
  | { type: "wait"; seconds: number };

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  {
    weight: 5,
    arbitrary: fc
      .constantFrom<Visit>("inbox", "data", "runbook", "overview", "notes", "stations")
      .map((page): Step => ({ type: "visit", page })),
  },
  { weight: 2, arbitrary: fc.constant<Step>({ type: "show" }) },
  { weight: 2, arbitrary: fc.constant<Step>({ type: "reload" }) },
  { weight: 5, arbitrary: fc.integer({ min: 1, max: 8 }).map((tenths): Step => ({ type: "wait", seconds: tenths / 2 })) },
);

interface Shown {
  sessionOpened: number;
  draftRestored: number;
  runbookUpdated: number;
  draftRows: number;
  echoRows: number;
}

async function shown(page: Parameters<typeof readActivity>[0]): Promise<Shown> {
  const rows = await readActivity(page);
  return {
    sessionOpened: await countNotifications(page, "Session opened"),
    draftRestored: await countNotifications(page, "Draft restored"),
    runbookUpdated: await countNotifications(page, "Runbook updated"),
    draftRows: rows.filter((r) => r.id === "EV-000213").length,
    echoRows: rows.filter((r) => r.id === "EV-000214").length,
  };
}

test.describe("mini-scare properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("Property 4: each mini-scare appears at most once, only after its page was visited, and stays", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(stepArb, { minLength: 4, maxLength: 12 }), async (steps) => {
        await startStory(page);
        const visited = new Set<Visit>(["overview"]);
        let previous: Shown = { sessionOpened: 0, draftRestored: 0, runbookUpdated: 0, draftRows: 0, echoRows: 0 };
        let showPresses = 0;

        for (const step of steps) {
          if (step.type === "visit") {
            await goTo(page, step.page);
            visited.add(step.page);
          } else if (step.type === "show") {
            await showReadings(page, "2026-11-22", "S1");
            visited.add("data");
            showPresses += 1;
          } else if (step.type === "reload") {
            await reload(page);
          } else {
            await advance(page, step.seconds);
          }

          const now = await shown(page);
          // Once only.
          for (const value of Object.values(now)) expect(value).toBeLessThanOrEqual(1);
          // The restored draft note and its Notification come together.
          expect(now.draftRows).toBe(now.draftRestored);
          // Nothing disappears, not even across a reload.
          for (const key of Object.keys(now) as Array<keyof Shown>) expect(now[key]).toBeGreaterThanOrEqual(previous[key]);
          // A scare needs the visit that starts it.
          if (now.sessionOpened > 0) expect(visited.has("inbox")).toBe(true);
          if (now.draftRestored > 0) expect(visited.has("data")).toBe(true);
          // The echo of S-0007 needs a press of Show readings.
          if (now.echoRows > 0) expect(showPresses).toBeGreaterThan(0);
          previous = now;
        }
      }),
      engineParams("property4"),
    );
  });
});
