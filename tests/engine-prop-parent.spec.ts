import fc from "fast-check";
import { test, expect } from "./fixtures";
import {
  advance,
  readLiveValues,
  RESIDENT_LAST_VALUES,
  showReadings,
  startStory,
} from "./helpers/engine";
import { clearBlockers } from "./helpers/chatFlow";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

const STATIONS = Object.keys(RESIDENT_LAST_VALUES);

test.describe("resident value properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("Property 9: S1 to S5 never decrease and stop at their last step value", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 3 }),
        fc.array(fc.integer({ min: 1, max: 30 }), { minLength: 3, maxLength: 12 }),
        async (actions, periods) => {
          await startStory(page);
          // A few recorded actions start the Heartbeat and bring the parent inquiry.
          for (let i = 0; i < actions; i += 1) await showReadings(page, "2026-11-22", "S1");

          let previous = await readLiveValues(page);
          for (const seconds of periods) {
            // The handoff dialog and, once the camera reaches stage 4, the camera alert cover the page.
            await clearBlockers(page);
            await advance(page, seconds);
            const now = await readLiveValues(page);
            for (const code of STATIONS) {
              expect(now[code], `${code} after ${seconds} s`).toBeGreaterThanOrEqual(previous[code]);
              expect(now[code], `${code} after ${seconds} s`).toBeLessThanOrEqual(RESIDENT_LAST_VALUES[code]);
            }
            previous = now;
          }
        },
      ),
      // Each run reads the Stations table after every period, and the camera story runs alongside,
      // so a single run can take longer than the usual time limit.
      { ...engineParams("property9"), interruptAfterTimeLimit: BROWSER_PROPERTY_TEST_TIMEOUT * 2 - 20_000 },
    );
  });
});
