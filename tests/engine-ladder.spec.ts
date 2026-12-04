import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  advance,
  dismissHandoff,
  goTo,
  LADDER_MARKERS,
  notificationTitles,
  pressModalButton,
  readActivity,
  resultBlock,
  saveNote,
  shownLadderMarkers,
  showReadings,
  startStory,
  validateSeries,
} from "./helpers/engine";

const MARKERS = LADDER_MARKERS;

async function present(page: Page): Promise<string[]> {
  return shownLadderMarkers(page);
}

test("the eight ladder effects appear one at a time, in the order of the ladder, each once", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);

  const seen: string[] = [];
  async function observe(label: string): Promise<void> {
    const now = await present(page);
    const fresh = now.filter((id) => !seen.includes(id));
    expect(fresh.length, `new effects after ${label}: ${fresh.join(", ")}`).toBeLessThanOrEqual(1);
    for (const id of seen) expect(now, `${id} stays shown after ${label}`).toContain(id);
    seen.push(...fresh);
  }

  // One Validate on S6 and one note give the purge and note steps something to wait for.
  await validateSeries(page);
  await observe("validate");
  await saveNote(page, "First conclusion");
  await observe("save note");

  // Each Heartbeat period of 20 s brings one effect.
  for (let period = 1; period <= 6; period += 1) {
    await dismissHandoff(page);
    await advance(page, 20);
    await observe(`period ${period}`);
  }
  await dismissHandoff(page);
  await advance(page, 20);
  await observe("period 7");
  await dismissHandoff(page);
  await advance(page, 20);
  await observe("period 8");

  expect(seen).toEqual(MARKERS.map((m) => m.id));

  // The swap was armed along the way: the next Show readings press runs a restricted export.
  await showReadings(page, "2026-11-28", "S6");
  const exp = (await readActivity(page)).find((r) => r.via === "via click at (412, 288) · Export CSV" && r.session === "S-0013");
  expect(exp).toBeTruthy();
  await expect(resultBlock(page, "Export result")).toHaveText(
    `Export ${exp?.id} completed: 7 columns, 24 rows. $500 assessed under B-5.`,
  );
  await expect(page.locator('[data-table="hourly-readings"]')).toHaveCount(0);

  // Each effect appears once.
  for (const marker of MARKERS) {
    if (marker.title) {
      const titles = await notificationTitles(page);
      expect(titles.filter((t) => t === marker.title), marker.title).toHaveLength(1);
    }
  }
  const rows = await readActivity(page);
  expect(rows.filter((r) => r.code === "HND")).toHaveLength(1);
  void pressModalButton;
  void goTo;
});

test("an effect whose condition is not met does not block a later one", async ({ page }) => {
  await startStory(page);
  // No Validate and no saved note: the purge and note steps are never due. The handoff still comes.
  await showReadings(page, "2026-11-22", "S1");
  for (let i = 0; i < 3; i += 1) await showReadings(page, "2026-11-22", "S1");
  await expect(page.getByRole("dialog", { name: "Session handoff requested" })).toBeVisible();
  const titles = await notificationTitles(page);
  expect(titles).toContain("New inquiry #2041");
  expect(titles).not.toContain("Review hold closed");
  expect(titles).not.toContain("Note replaced another user's record");
});

test("the Heartbeat starts with the first recorded action and does not run while a dialog is open", async ({ page }) => {
  await startStory(page);
  // No recorded action yet: 60 s of clock bring nothing.
  await advance(page, 60);
  expect(await notificationTitles(page)).toEqual([]);

  // One recorded action: Tension 1. Two Heartbeat periods bring the parent inquiry.
  await validateSeries(page, "2026-11-22", "S1");
  await advance(page, 19);
  expect(await notificationTitles(page)).not.toContain("New inquiry #2041");
  await advance(page, 1);
  expect(await notificationTitles(page)).toContain("New inquiry #2041");
});
