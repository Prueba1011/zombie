import fc from "fast-check";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { DAY_VALUES, STATION_LIST, type Station } from "./helpers/dataReview";
import {
  advance,
  dismissHandoff,
  dismissToasts,
  exportCsv,
  goTo,
  logOut,
  publishAlert,
  readActivity,
  readCompliance,
  readNotes,
  saveNote,
  shownLadderMarkers,
  showReadings,
  startStory,
  validateSeries,
  type ActivityRow,
} from "./helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

// ---------------------------------------------------------------- Property 1

type LadderStep =
  | { type: "show" }
  | { type: "validate"; station: Station }
  | { type: "note" }
  | { type: "export" }
  | { type: "period" };

const ladderStepArb: fc.Arbitrary<LadderStep> = fc.oneof(
  { weight: 2, arbitrary: fc.constant<LadderStep>({ type: "show" }) },
  {
    weight: 2,
    arbitrary: fc.constantFrom<Station>("S1", "S3", "S6", "S6").map((station): LadderStep => ({ type: "validate", station })),
  },
  { weight: 1, arbitrary: fc.constant<LadderStep>({ type: "note" }) },
  { weight: 2, arbitrary: fc.constant<LadderStep>({ type: "export" }) },
  { weight: 5, arbitrary: fc.constant<LadderStep>({ type: "period" }) },
);

// ---------------------------------------------------------------- Property 2

const RECORDED_CODES = ["QRY", "VAL", "EXP", "PUB"];
const DAY_LABEL: Record<string, string> = Object.fromEntries(DAY_VALUES.map((d) => [d, `${d.slice(5, 7)}/${d.slice(8, 10)}`]));

type RecordedAction =
  | { type: "show"; station: Station; day: string }
  | { type: "validate"; station: Station; day: string }
  | { type: "export"; station: Station | "ALL"; day: string }
  | { type: "publish"; station: "S1" | "S2" | "S3" | "S4" | "S5" | "S6"; code: string }
  | { type: "quiet"; what: "navigate" | "toasts" | "menu" };

const dayArb = fc.constantFrom(...DAY_VALUES);
const recordedArb: fc.Arbitrary<RecordedAction> = fc.oneof(
  fc.record({ station: fc.constantFrom(...STATION_LIST), day: dayArb }).map((r): RecordedAction => ({ type: "show", ...r })),
  fc.record({ station: fc.constantFrom(...STATION_LIST), day: dayArb }).map((r): RecordedAction => ({ type: "validate", ...r })),
  fc
    .record({ station: fc.constantFrom<Station | "ALL">(...STATION_LIST, "ALL"), day: dayArb })
    .map((r): RecordedAction => ({ type: "export", ...r })),
  fc
    .record({
      station: fc.constantFrom<"S1" | "S2" | "S3" | "S4" | "S5" | "S6">("S1", "S2", "S3", "S4", "S5", "S6"),
      code: fc.constantFrom("", "RL-2811", "nope", " rl-2811 "),
    })
    .map((r): RecordedAction => ({ type: "publish", ...r })),
  fc.constantFrom<"navigate" | "toasts" | "menu">("navigate", "toasts", "menu").map((what): RecordedAction => ({ type: "quiet", what })),
);

function recordedRows(rows: ActivityRow[]): ActivityRow[] {
  return rows.filter((r) => r.session === "S-0013" && RECORDED_CODES.includes(r.code));
}

// ---------------------------------------------------------------- Property 5

type LedgerStep =
  | { type: "validate" }
  | { type: "note"; text: string }
  | { type: "publish"; station: "S1" | "S6"; code: string }
  | { type: "export"; day: string }
  | { type: "undo" }
  | { type: "wait"; seconds: number };

const ledgerStepArb: fc.Arbitrary<LedgerStep> = fc.oneof(
  { weight: 2, arbitrary: fc.constant<LedgerStep>({ type: "validate" }) },
  { weight: 2, arbitrary: fc.constantFrom("First note", "Second note.").map((text): LedgerStep => ({ type: "note", text })) },
  {
    weight: 2,
    arbitrary: fc
      .record({ station: fc.constantFrom<"S1" | "S6">("S1", "S6"), code: fc.constantFrom("", "RL-2811") })
      .map((r): LedgerStep => ({ type: "publish", ...r })),
  },
  { weight: 2, arbitrary: dayArb.map((day): LedgerStep => ({ type: "export", day })) },
  { weight: 2, arbitrary: fc.constant<LedgerStep>({ type: "undo" }) },
  { weight: 4, arbitrary: fc.integer({ min: 1, max: 25 }).map((seconds): LedgerStep => ({ type: "wait", seconds })) },
);

async function checkLedger(page: Page): Promise<number> {
  const compliance = await readCompliance(page);
  const rows = await readActivity(page);
  expect(compliance.total).toBe(compliance.rows.reduce((sum, row) => sum + row.amount, 0));
  const ldaIds = new Set(rows.filter((r) => r.code === "LDA" && r.session === "S-0013").map((r) => r.id));
  for (const row of compliance.rows) expect(ldaIds.has(row.id), `LDA row for ${row.id}`).toBe(true);
  expect(ldaIds.size).toBe(compliance.rows.length);
  return compliance.total;
}

test.describe("ladder and ledger properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("Property 1: one action or one Heartbeat period brings at most one ladder effect", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(ladderStepArb, { minLength: 4, maxLength: 12 }), async (steps) => {
        await startStory(page);
        let seen: string[] = [];
        for (const step of steps) {
          if (step.type === "show") await showReadings(page, "2026-11-22", "S1");
          else if (step.type === "validate") await validateSeries(page, "2026-11-28", step.station);
          else if (step.type === "note") await saveNote(page, "A note");
          else if (step.type === "export") await exportCsv(page, "2026-11-22", "ALL");
          else {
            await dismissHandoff(page);
            await advance(page, 20);
          }
          const now = await shownLadderMarkers(page);
          const fresh = now.filter((id) => !seen.includes(id));
          expect(fresh.length, `new effects after ${JSON.stringify(step)}: ${fresh.join(", ")}`).toBeLessThanOrEqual(1);
          for (const id of seen) expect(now).toContain(id);
          seen = now;
        }
      }),
      engineParams("property1"),
    );
  });

  test("Property 2: each recorded action writes one row with its fields, and nothing else does", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(recordedArb, { minLength: 1, maxLength: 5 }), async (actions) => {
        await startStory(page);
        for (const action of actions) {
          const before = recordedRows(await readActivity(page));
          if (action.type === "show") await showReadings(page, action.day, action.station);
          else if (action.type === "validate") await validateSeries(page, action.day, action.station);
          else if (action.type === "export") await exportCsv(page, action.day, action.station);
          else if (action.type === "publish") await publishAlert(page, action.station, action.code);
          else if (action.what === "navigate") await goTo(page, "runbook");
          else if (action.what === "toasts") await dismissToasts(page);
          else {
            // Open the Session menu and close it again.
            const menuButton = page.getByRole("button", { name: /^Session S-0013/ });
            await menuButton.click();
            await menuButton.click();
          }
          const after = recordedRows(await readActivity(page));

          if (action.type === "quiet") {
            // Navigation, a menu and a dismissed Toast add no row.
            expect(after.length).toBe(before.length);
            continue;
          }
          expect(after.length).toBe(before.length + 1);
          const row = after[0];
          const day = action.type === "publish" ? "11/28" : DAY_LABEL[action.day];
          if (action.type === "show") {
            expect(row.code).toBe("QRY");
            expect(row.detail.startsWith(`${action.station} ${day}`)).toBe(true);
          } else if (action.type === "validate") {
            expect(row.code).toBe("VAL");
            expect(row.detail.startsWith(`${action.station} ${day}`)).toBe(true);
          } else if (action.type === "export") {
            expect(row.code).toBe("EXP");
            expect(row.detail.startsWith(`${action.station === "ALL" ? "*" : action.station} ${day}`)).toBe(true);
          } else {
            expect(row.code).toBe("PUB");
            expect(row.detail.startsWith(`${action.station} 11/28`)).toBe(true);
            const needsCode = action.station === "S6" && action.code.trim().toUpperCase() !== "RL-2811";
            expect(row.detail.endsWith("blocked")).toBe(needsCode);
          }
        }
      }),
      engineParams("property2"),
    );
  });

  test("Property 5: every assessment has its LDA row, the total is the sum, and the end result shows both", async ({
    page,
  }) => {
    await fc.assert(
      fc.asyncProperty(fc.array(ledgerStepArb, { minLength: 3, maxLength: 10 }), async (steps) => {
        await startStory(page);
        await checkLedger(page);
        for (const step of steps) {
          if (step.type === "validate") await validateSeries(page);
          else if (step.type === "note") await saveNote(page, step.text);
          else if (step.type === "publish") await publishAlert(page, step.station, step.code);
          else if (step.type === "export") await exportCsv(page, step.day, "ALL");
          else if (step.type === "undo") {
            await goTo(page, "data");
            const undo = page.getByRole("group", { name: "Purge result" }).getByRole("button", { name: "Undo purge" });
            if ((await undo.count()) > 0) await undo.click();
          } else {
            await dismissHandoff(page);
            await advance(page, step.seconds);
          }
          await checkLedger(page);
        }

        // The Endgame releases what is pending, so the total can still grow. The result shows the final one.
        await dismissHandoff(page);
        const notes = await readNotes(page);
        const expectedNotes = notes.some((n) => n.key === "s0013") ? 2 : notes.length;
        await logOut(page);
        const total = await checkLedger(page);
        const result = await page.locator("main").innerText();
        expect(result).toContain(`Contract WV-2025-0417 closed with $${total.toLocaleString("en-US")} in assessments.`);
        expect(result).toContain(`${expectedNotes} saved note(s)`);
      }),
      engineParams("property5"),
    );
  });
});
