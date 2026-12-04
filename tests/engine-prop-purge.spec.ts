import fc from "fast-check";
import { test, expect } from "./fixtures";
import { DAY_VALUES, hourlyValues, STATION_LIST, type Station } from "./helpers/dataReview";
import {
  countNotifications,
  dismissHandoff,
  dismissToasts,
  readActivity,
  readCompliance,
  resultBlock,
  startStory,
  undoPurge,
  validateSeries,
} from "./helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

interface Target {
  station: Station;
  day: string;
}

/** Every station and day except the one series that the story purges. */
const otherSeriesArb: fc.Arbitrary<Target> = fc
  .record({ station: fc.constantFrom(...STATION_LIST), day: fc.constantFrom(...DAY_VALUES) })
  .filter((t) => !(t.station === "S6" && t.day === "2026-11-28"));

test.describe("purge properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("Property 6: Validate on any other station or day charges nothing under B-1 and removes no hour", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(otherSeriesArb, { minLength: 1, maxLength: 5 }), async (targets) => {
        await startStory(page);
        for (const target of targets) {
          await validateSeries(page, target.day, target.station);
          const rows = await readActivity(page);
          // A removed hour always writes a DEP row, a held one an HLD row.
          expect(rows.filter((r) => r.code === "DEP" || r.code === "HLD")).toHaveLength(0);
          expect((await readCompliance(page)).rows.filter((r) => r.item === "B-1")).toHaveLength(0);
          expect(await countNotifications(page, "1 hour purged · S6 11/28")).toBe(0);
        }
        const rows = await readActivity(page);
        expect(rows.filter((r) => r.code === "VAL" && r.session === "S-0013")).toHaveLength(targets.length);
      }),
      engineParams("property6"),
    );
  });

  test("Property 12: a fourth or later Undo purge names the hours missing from the table", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 4, max: 7 }), async (attempts) => {
        await startStory(page);
        await validateSeries(page);

        const missingHours = async () => (await hourlyValues(page)).filter((v) => v === null).length;
        let missingBefore = 0;
        for (let attempt = 1; attempt <= attempts; attempt += 1) {
          if (attempt >= 4) {
            // The previous attempt left the Data review page open on S6 11/28.
            await dismissHandoff(page);
            await dismissToasts(page);
            missingBefore = await missingHours();
            await resultBlock(page, "Purge result").getByRole("button", { name: "Undo purge" }).click();
          } else {
            await undoPurge(page);
          }
        }

        const text = await resultBlock(page, "Purge result").innerText();
        const match = /restored 0 of (\d+) hours/.exec(text);
        expect(match, text).not.toBeNull();
        // Up to the seventh attempt the press releases no Quiet_Tick of its own, so the only
        // tick between the two table readings is the one of this attempt, after N was counted.
        expect(Number(match?.[1])).toBe(missingBefore);
        expect(await missingHours()).toBe(missingBefore + 1);
      }),
      engineParams("property12"),
    );
  });
});
