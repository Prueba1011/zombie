import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  advance,
  dismissToasts,
  goTo,
  logOut,
  notificationTitles,
  openSessionMenu,
  pressModalButton,
  readActivity,
  readActivitySubtitle,
  readCompliance,
  readNotifications,
  revokeSharedAccess,
  saveNote,
  showReadings,
  startStory,
  validateSeries,
} from "./helpers/engine";

const SERVICE_TEXT = "Session S-0013 is now the console's service session.";

async function expectEndState(page: Page, options: { notes: number; total: number }): Promise<void> {
  // The "Logged out" dialog.
  const dialog = page.getByRole("dialog", { name: "Logged out" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button")).toHaveText(["OK"]);

  // The Signed out page, with the six lines of the result.
  await expect(page.getByRole("heading", { level: 1, name: "Session S-0013", exact: true })).toBeVisible();
  const rows = await readActivity(page);
  const lgo = rows.find((r) => r.code === "LGO" && r.session === "S-0013");
  expect(lgo?.detail).toBe("—");
  const result = await page.locator("main").innerText();
  const lines = [
    `Session S-0013 logged out (${lgo?.id}).`,
    "It is now the console's service session.",
    "Previous service session S-0001: closed and deleted with its data.",
    `Deleted: series S1–S7 from 03/14/2019 to 11/28/2026 (2,817 days), ${options.notes} saved note(s), 48,213 events.`,
    "This action cannot be undone.",
    `Contract WV-2025-0417 closed with $${options.total.toLocaleString("en-US")} in assessments.`,
  ];
  for (const line of lines) expect(result).toContain(line);

  // The banner on every page.
  await expect(page.locator('[data-banner="endgame"]')).toHaveText(
    `The network has no data left: logging out session S-0013 (${lgo?.id}) deleted series S1–S7 from 03/14/2019 to 11/28/2026.`,
  );

  // The Notification of the first three lines, and the two lines of S-0001.
  const notifications = await readNotifications(page);
  const loggedOut = notifications.find((n) => n.title === "Logged out");
  expect(loggedOut?.text).toBe(lines.slice(0, 3).join("\n"));
  const farewell = notifications.filter((n) => n.title === "Service session S-0001");
  expect(farewell.map((n) => n.text).sort()).toEqual(["S-0013 will be the new guest locked in here.", "Thank you."]);
  expect(farewell.every((n) => n.stamp === "03:00")).toBe(true);

  // The log keeps its rows and gains the two rows of S-0001.
  const last = await readActivity(page);
  expect(last.find((r) => r.code === "LGO" && r.session === "S-0001")?.detail).toBe("— · OK");
  expect(last.find((r) => r.code === "DEL")).toMatchObject({
    session: "S-0001",
    detail: "S1–S7 · 2817 days · series 2019–2026",
  });
  const own = last.filter((r) => r.session === "S-0013").length;
  expect(await readActivitySubtitle(page)).toContain(
    `S-0001 service · deleted · S-0002 to S-0012 open, none ever logged out · S-0013 service · ${own} events`,
  );
  expect((await readCompliance(page)).total).toBe(options.total);

  // The dialog closes with OK, and the session text changes.
  await pressModalButton(page, "OK");
  await expect(dialog).toHaveCount(0);
  await openSessionMenu(page);
  await expect(page.getByRole("region", { name: "Session" })).toContainText(SERVICE_TEXT);
  await expect(page.getByRole("button", { name: /^Session S-0013$/ })).toBeVisible();

  // Every series and every note is gone.
  await goTo(page, "alerts");
  await expect(page.getByText("Not enough data").first()).toBeVisible();
  await goTo(page, "notes");
  await expect(page.getByText("No notes yet.")).toBeVisible();

  // Any further action is refused, writes nothing and tells the Visitor.
  const eventsBefore = (await readActivity(page)).length;
  await showReadings(page, "2026-11-22", "S1");
  await expect(page.locator("[data-toast]").filter({ hasText: "Session transferred" })).toBeVisible();
  const refusal = (await readNotifications(page)).find((n) => n.title === "Session transferred");
  expect(refusal?.text).toBe("Session S-0013 is the console's service session.");
  expect((await readActivity(page)).length).toBe(eventsBefore);
  expect((await readCompliance(page)).total).toBe(options.total);

  // Dismissing a Toast creates nothing, and navigation still works.
  const count = (await readNotifications(page)).length;
  await dismissToasts(page);
  expect((await readNotifications(page)).length).toBe(count);
  await goTo(page, "compliance");
  await expect(page.getByRole("heading", { level: 1, name: "Compliance", exact: true })).toBeVisible();
}

test("Log out leads to the end state: data deleted, session transferred, actions refused", { tag: "@core" }, async ({ page }) => {
  await startStory(page);
  await logOut(page);
  await expectEndState(page, { notes: 1, total: 0 });
});

test("Log out releases the pending steps together, with relaxed conditions", async ({ page }) => {
  await startStory(page);
  await validateSeries(page);
  await saveNote(page, "My conclusion");
  await logOut(page);
  const titles = await notificationTitles(page);
  // Everything that the Endgame may release is released, once, and never the handoff, ghost or swap.
  for (const title of ["New inquiry #2041", "Review hold closed", "Note replaced another user's record", "Compliance updated"]) {
    expect(titles.filter((t) => t === title), title).toHaveLength(1);
  }
  expect(titles).not.toContain("Data integrity incident DI-2026-0193");
  expect(await readActivity(page)).not.toContainEqual(expect.objectContaining({ code: "HND" }));
  // Maria's three messages arrive at once.
  expect(titles.filter((t) => t === "Inquiry #2041 · Maria Ramírez")).toHaveLength(3);
  await expect(page.getByRole("dialog", { name: "Logged out" })).toBeVisible();
  const compliance = await readCompliance(page);
  expect(compliance.total).toBe(750 + 1500 + 1500 + (compliance.rows.some((r) => r.item === "B-5") ? 500 : 0));
});

test("Revoke shared access leads to the same end state", { tag: "@core" }, async ({ page }) => {
  await startStory(page);
  for (let i = 0; i < 4; i += 1) await showReadings(page, "2026-11-22", "S1");
  await pressModalButton(page, "Allow");
  await revokeSharedAccess(page);
  const compliance = await readCompliance(page);
  await expectEndState(page, { notes: 1, total: compliance.total });
});

test("the Transfer stops every timer", async ({ page }) => {
  await startStory(page);
  await showReadings(page, "2026-11-22", "S1");
  await logOut(page);
  await pressModalButton(page, "OK");
  const before = (await readActivity(page)).length;
  const titles = (await readNotifications(page)).length;
  await advance(page, 120);
  expect((await readActivity(page)).length).toBe(before);
  expect((await readNotifications(page)).length).toBe(titles);
});
