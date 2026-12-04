import fc from "fast-check";
import { test, expect } from "./fixtures";
import { DAY_VALUES } from "./helpers/dataReview";
import { advance, exportCsv, publishAlert, readActivity, startStory, validateSeries } from "./helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

/** The three signed lines of the session, in the fixed order. */
const SELF_ACT_VIA = [
  "via click at (412, 288) · Export CSV",
  "via click at (230, 214) · Show readings",
  "via click at (518, 176) · Publish alert",
];

type Step =
  | { type: "export"; day: string }
  | { type: "validate"; station: "S1" | "S2" | "S3" | "S4" | "S5" | "S7"; day: string }
  | { type: "publish"; station: "S1" | "S2" | "S3" | "S4" | "S5" }
  | { type: "wait"; seconds: number };

// Show readings stays out of the sequence: once the Swap is armed that button also writes a signed EXP row.
const stepArb: fc.Arbitrary<Step> = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom(...DAY_VALUES).map((day): Step => ({ type: "export", day })) },
  {
    weight: 2,
    arbitrary: fc
      .record({
        station: fc.constantFrom("S1" as const, "S2" as const, "S3" as const, "S4" as const, "S5" as const, "S7" as const),
        day: fc.constantFrom(...DAY_VALUES),
      })
      .map((r): Step => ({ type: "validate", ...r })),
  },
  {
    weight: 2,
    arbitrary: fc
      .constantFrom("S1" as const, "S2" as const, "S3" as const, "S4" as const, "S5" as const)
      .map((station): Step => ({ type: "publish", station })),
  },
  { weight: 4, arbitrary: fc.integer({ min: 1, max: 4 }).map((seconds): Step => ({ type: "wait", seconds })) },
);

async function signedLines(page: Parameters<typeof readActivity>[0]): Promise<string[]> {
  const rows = await readActivity(page);
  // Newest first on the page, so reverse into the order in which they happened.
  return rows
    .filter((r) => r.session === "S-0013" && r.via !== "")
    .map((r) => r.via)
    .reverse();
}

test.describe("self-act properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("Property 3: the three signed rows appear in order, each at most once, one pending at a time", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(stepArb, { minLength: 3, maxLength: 9 }), async (steps) => {
        await startStory(page);
        let previous = 0;
        for (const step of steps) {
          if (step.type === "export") await exportCsv(page, step.day, "ALL");
          else if (step.type === "validate") await validateSeries(page, step.day, step.station);
          else if (step.type === "publish") await publishAlert(page, step.station, "");
          else await advance(page, step.seconds);

          const lines = await signedLines(page);
          // In the fixed order, none repeated, none beyond the third.
          expect(lines).toEqual(SELF_ACT_VIA.slice(0, lines.length));
          // Only the 3 s timer writes a signed row, and one timer is pending at most.
          expect(lines.length - previous).toBeLessThanOrEqual(step.type === "wait" ? 1 : 0);
          previous = lines.length;
        }
        // Enough time and enough actions end with all three.
        for (let i = 0; i < 4; i += 1) {
          await exportCsv(page, "2026-11-22", "ALL");
          await advance(page, 3.1);
        }
        expect(await signedLines(page)).toEqual(SELF_ACT_VIA);
      }),
      engineParams("property3"),
    );
  });
});
