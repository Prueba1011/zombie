import fc from "fast-check";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { DAY_VALUES, STATION_LIST } from "./helpers/dataReview";
import {
  advance,
  countNotifications,
  dismissHandoff,
  dismissToasts,
  exportCsv,
  goTo,
  logOut,
  notificationTitles,
  pressModalButton,
  publishAlert,
  readActivity,
  readCompliance,
  revokeSharedAccess,
  saveNote,
  showReadings,
  startStory,
  validateSeries,
} from "./helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "./helpers/fastcheck";

// ---------------------------------------------------------------- Property 8: after the Transfer

type After =
  | { type: "show"; station: (typeof STATION_LIST)[number]; day: string }
  | { type: "validate"; station: (typeof STATION_LIST)[number]; day: string }
  | { type: "export"; station: (typeof STATION_LIST)[number]; day: string }
  | { type: "note"; text: string }
  | { type: "publish"; station: string; code: string }
  | { type: "wait"; seconds: number }
  | { type: "toasts" }
  | { type: "navigate"; page: "overview" | "runbook" | "stations" | "inbox" | "compliance" | "activity" | "notifications" };

const seriesArb = fc.record({ station: fc.constantFrom(...STATION_LIST), day: fc.constantFrom(...DAY_VALUES) });

const afterArb: fc.Arbitrary<After> = fc.oneof(
  seriesArb.map((r): After => ({ type: "show", ...r })),
  seriesArb.map((r): After => ({ type: "validate", ...r })),
  seriesArb.map((r): After => ({ type: "export", ...r })),
  fc.string({ minLength: 1, maxLength: 20 }).map((text): After => ({ type: "note", text: `n${text}` })),
  fc
    .record({ station: fc.constantFrom("S1", "S2", "S3", "S4", "S5", "S6"), code: fc.string({ maxLength: 8 }) })
    .map((r): After => ({ type: "publish", ...r })),
  fc.integer({ min: 1, max: 60 }).map((seconds): After => ({ type: "wait", seconds })),
  fc.constant<After>({ type: "toasts" }),
  fc
    .constantFrom<"overview" | "runbook" | "stations" | "inbox" | "compliance" | "activity" | "notifications">(
      "overview",
      "runbook",
      "stations",
      "inbox",
      "compliance",
      "activity",
      "notifications",
    )
    .map((page): After => ({ type: "navigate", page })),
);

interface Snapshot {
  events: number;
  total: number;
  assessments: number;
  /** Every Notification except the refusal itself. */
  titles: string[];
}

async function snapshot(page: Page): Promise<Snapshot> {
  const compliance = await readCompliance(page);
  return {
    events: (await readActivity(page)).length,
    total: compliance.total,
    assessments: compliance.rows.length,
    titles: (await notificationTitles(page)).filter((t) => t !== "Session transferred"),
  };
}

async function perform(page: Page, action: After): Promise<boolean> {
  switch (action.type) {
    case "show":
      await showReadings(page, action.day, action.station);
      return true;
    case "validate":
      await validateSeries(page, action.day, action.station);
      return true;
    case "export":
      await exportCsv(page, action.day, action.station);
      return true;
    case "note":
      await saveNote(page, action.text);
      return true;
    case "publish":
      await publishAlert(page, action.station, action.code);
      return true;
    case "wait":
      await advance(page, action.seconds);
      return false;
    case "toasts":
      await dismissToasts(page);
      return false;
    case "navigate":
      await goTo(page, action.page);
      return false;
  }
}

// ---------------------------------------------------------------- Property 10: the relaxed release

type Prefix = "validate" | "note" | "export";

test.describe("endgame properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT * 2);

  test("Property 8: after the Transfer every action is refused and nothing but the refusal changes", async ({ page }) => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom<"logout" | "revoke">("logout", "revoke"),
        fc.array(afterArb, { minLength: 2, maxLength: 7 }),
        async (exit, actions) => {
          await startStory(page);
          if (exit === "logout") {
            await exportCsv(page, "2026-11-22", "ALL");
            await logOut(page);
          } else {
            for (let i = 0; i < 4; i += 1) await showReadings(page, "2026-11-22", "S1");
            await pressModalButton(page, "Allow");
            await revokeSharedAccess(page);
          }
          await pressModalButton(page, "OK");

          let before = await snapshot(page);
          for (const action of actions) {
            const refused = await perform(page, action);
            const after = await snapshot(page);
            expect(after, JSON.stringify(action)).toEqual(before);
            if (refused) {
              // The Visitor is told once per refused action.
              expect(await countNotifications(page, "Session transferred")).toBeGreaterThan(0);
            }
            before = after;
          }

          // Navigation still works after everything above.
          await goTo(page, "compliance");
          await expect(page.getByRole("heading", { level: 1, name: "Compliance", exact: true })).toBeVisible();
        },
      ),
      engineParams("property8"),
    );
  });

  test("Property 10: Log out releases every due step with its relaxed condition, once, and never the handoff, ghost or swap", async ({
    page,
  }) => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom<Prefix>("validate", "note", "export"), { maxLength: 3 }),
        async (prefix) => {
          await startStory(page);
          for (const step of prefix) {
            if (step === "validate") await validateSeries(page);
            else if (step === "note") await saveNote(page, "A note");
            else await exportCsv(page, "2026-11-22", "ALL");
          }
          await dismissHandoff(page);
          await logOut(page);

          const hasValidate = prefix.includes("validate");
          const hasNote = prefix.includes("note");
          const hasCharge = hasValidate || hasNote || prefix.includes("export");
          const expected: Array<[string, number]> = [
            ["New inquiry #2041", 1],
            ["Review hold closed", hasValidate ? 1 : 0],
            ["Note replaced another user's record", hasNote ? 1 : 0],
            ["Session summary sent", hasCharge ? 1 : 0],
            // The list is released always, with or without an assessment.
            ["Compliance updated", 1],
            // Three recorded actions at most: the ghost step is never normally due, and the
            // Endgame never releases it.
            ["Data integrity incident DI-2026-0193", 0],
          ];
          for (const [title, times] of expected) {
            expect(await countNotifications(page, title), title).toBe(times);
          }
          // No handoff dialog, no HND row, and Maria's three messages arrive together.
          expect((await readActivity(page)).filter((r) => r.code === "HND")).toHaveLength(0);
          expect(await countNotifications(page, "Inquiry #2041 · Maria Ramírez")).toBe(3);
        },
      ),
      engineParams("property10"),
    );
  });
});
