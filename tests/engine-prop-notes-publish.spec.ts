import fc from "fast-check";
import { test, expect } from "./fixtures";
import {
  advance,
  countNotifications,
  dismissHandoff,
  exportCsv,
  publishAlert,
  readCompliance,
  readNotes,
  resultBlock,
  saveNote,
  startStory,
} from "./helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

const RELEASE_CODE = "RL-2811";
const NOTE_SUFFIX = " I never logged out. I didn't dare.";

// ---------------------------------------------------------------- Property 7: publish gating

type StationName = "S1" | "S2" | "S3" | "S4" | "S5" | "S6";

/** Release codes: the right one in several spellings, and strings that are not it. */
const codeArb: fc.Arbitrary<string> = fc.oneof(
  {
    weight: 4,
    arbitrary: fc
      .record({
        pad: fc.constantFrom("", " ", "  "),
        padAfter: fc.constantFrom("", " ", "  "),
        flips: fc.array(fc.boolean(), { minLength: RELEASE_CODE.length, maxLength: RELEASE_CODE.length }),
      })
      .map(
        ({ pad, padAfter, flips }) =>
          pad + [...RELEASE_CODE].map((c, i) => (flips[i] ? c.toLowerCase() : c)).join("") + padAfter,
      ),
  },
  { weight: 3, arbitrary: fc.string({ maxLength: 10 }) },
  { weight: 1, arbitrary: fc.constantFrom("", " ", "RL-2810", "RL2811", "RL-28111", "rl 2811") },
);

function codeAccepted(code: string): boolean {
  return code.trim().toUpperCase() === RELEASE_CODE;
}

// ---------------------------------------------------------------- Property 11: the note rewrite

/** Text without a space at either end, so the stored text has one unambiguous form. */
const noteTextArb: fc.Arbitrary<string> = fc.stringMatching(/^[A-Za-z0-9]([A-Za-z0-9 ,.!?;:]{0,18}[A-Za-z0-9,.!?;:])?$/);

/** The stored text the requirement describes: final punctuation set to ".", then the sentence. */
function expectedRewrite(text: string): string {
  const base = /[,.!?;:]$/.test(text) ? text.slice(0, -1) : text;
  return `${base}.${NOTE_SUFFIX}`;
}

test.describe("publish and note properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("Property 7: an alert is blocked if and only if S6 needs the release code and the code is not RL-2811", async ({
    page,
  }) => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            station: fc.constantFrom<StationName>("S1", "S2", "S3", "S4", "S5", "S6"),
            code: codeArb,
          }),
          { minLength: 1, maxLength: 3 },
        ),
        async (alerts) => {
          await startStory(page);
          let charged = 0;
          let published = 0;
          for (const alert of alerts) {
            await publishAlert(page, alert.station, alert.code);
            const text = await resultBlock(page, "Publish result").innerText();
            const blocked = alert.station === "S6" && !codeAccepted(alert.code);
            if (blocked) {
              expect(text).toContain("Alert not sent (");
            } else {
              published += 1;
              expect(text).toContain("Alert published (");
              expect(text).toContain("A sent alert cannot be recalled.");
              if (alert.station === "S6") {
                charged += 1;
                expect(text).toContain("$10,000 assessed under B-4.");
              } else {
                expect(text).not.toContain("assessed under B-4");
              }
            }
            const compliance = await readCompliance(page);
            expect(compliance.rows.filter((r) => r.item === "B-4" && r.amount === 10000)).toHaveLength(charged);
            // Only a published alert raises the Notification of the same name.
            expect(await countNotifications(page, "Alert published")).toBe(published);
          }
        },
      ),
      engineParams("property7"),
    );
  });

  test("Property 11: the note ends with the added sentence if and only if Tension was already 2 or more", async ({
    page,
  }) => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 0, max: 4 }), noteTextArb, async (earlier, text) => {
        await startStory(page);
        // Each recorded action adds one to Tension, and nothing else moves it while the clock is still.
        for (let i = 0; i < earlier; i += 1) await exportCsv(page, "2026-11-22", "ALL");
        await saveNote(page, text);

        const stored = (await readNotes(page)).find((n) => n.key === "s0013");
        expect(stored?.text).toBe(earlier >= 2 ? expectedRewrite(text) : text);

        // The later copy under S-0007 carries exactly the stored text.
        for (let period = 0; period < 9; period += 1) {
          if ((await countNotifications(page, "Note replaced another user's record")) > 0) break;
          await dismissHandoff(page);
          await advance(page, 20);
        }
        expect(await countNotifications(page, "Note replaced another user's record")).toBe(1);
        const notes = await readNotes(page);
        expect(notes.find((n) => n.key === "s0013")?.text).toBe(stored?.text);
        expect(notes.find((n) => n.key === "s0007-ghost")?.text).toBe(stored?.text);
      }),
      engineParams("property11"),
    );
  });
});
