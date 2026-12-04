import { test, expect } from "./fixtures";
import {
  advance,
  exportCsv,
  readActivity,
  readCompliance,
  readNotifications,
  showReadings,
  startStory,
  validateSeries,
  publishAlert,
} from "./helpers/engine";

test("the session performs three actions by itself, one at a time, in a fixed order", async ({ page }) => {
  await startStory(page);

  // Three recorded actions bring Tension to 3.
  await showReadings(page);
  await validateSeries(page);
  await exportCsv(page);

  // Nothing happens before 3 s have passed.
  await advance(page, 2.5);
  let rows = await readActivity(page);
  expect(rows.filter((r) => r.via !== "")).toHaveLength(0);

  // The first Self_Act is the export.
  await advance(page, 0.6);
  rows = await readActivity(page);
  const exports = rows.filter((r) => r.via === "via click at (412, 288) · Export CSV");
  expect(exports).toHaveLength(1);
  expect(exports[0].code).toBe("EXP");
  expect(exports[0].session).toBe("S-0013");
  expect(exports[0].detail).toContain("* 11/28");

  const notifications = await readNotifications(page);
  const completed = notifications.find((n) => n.title === "Export completed");
  expect(completed?.text).toBe(
    `Restricted export ${exports[0].id} (* 11/28) ran under session S-0013. $500 assessed under B-5.`,
  );
  const compliance = await readCompliance(page);
  expect(compliance.rows.some((r) => r.item === "B-5" && r.amount === 500)).toBe(true);

  // No further Self_Act without another recorded action.
  await advance(page, 10);
  rows = await readActivity(page);
  expect(rows.filter((r) => r.via !== "")).toHaveLength(1);

  // The next recorded action arms the second one: a query of S7.
  await showReadings(page, "2026-11-22", "S1");
  await advance(page, 3.1);
  rows = await readActivity(page);
  const queries = rows.filter((r) => r.via === "via click at (230, 214) · Show readings");
  expect(queries).toHaveLength(1);
  expect(queries[0].code).toBe("QRY");
  expect(queries[0].detail).toContain("S7 11/28");

  // The third is a draft alert that sends nothing and charges nothing.
  const before = (await readCompliance(page)).total;
  await publishAlert(page, "S1", "");
  await advance(page, 3.1);
  rows = await readActivity(page);
  const drafts = rows.filter((r) => r.via === "via click at (518, 176) · Publish alert");
  expect(drafts).toHaveLength(1);
  expect(drafts[0].code).toBe("PUB");
  expect(drafts[0].detail).toContain("S6 11/28");
  expect(drafts[0].detail).toContain("draft");
  // The visitor's own alert for S1 charges nothing, and neither does the draft.
  expect((await readCompliance(page)).total).toBe(before);

  // Exactly three Self_Acts in all.
  await exportCsv(page);
  await advance(page, 10);
  rows = await readActivity(page);
  expect(rows.filter((r) => r.via !== "")).toHaveLength(3);
});

test("a Self_Act does not count as the Show readings echo", async ({ page }) => {
  await startStory(page);
  await exportCsv(page);
  await exportCsv(page);
  await advance(page, 3.1);
  const rows = await readActivity(page);
  expect(rows.some((r) => r.via !== "")).toBe(true);
  // The echo of S-0007 has not been written: the visitor has not pressed Show readings yet.
  expect(rows.some((r) => r.id === "EV-000214")).toBe(false);
});
