import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

async function saveNote(page: import("@playwright/test").Page, text: string) {
  await page.getByLabel("New note text").fill(text);
  await page.getByRole("button", { name: "Save note" }).click();
}

test("the notes page starts with the note of S-0012", async ({ page, openFresh }) => {
  await openFresh("/notes");
  await expect(page.getByRole("heading", { level: 1, name: "Analyst notes" })).toBeVisible();
  await expect(page.getByText("Notes stay next to the data they describe")).toBeVisible();
  const note = page.locator('[data-note="s0012"]');
  await expect(note).toContainText("Note · S-0012");
  await expect(note).toContainText("11/27 · 19:42 · EV-004811");
  await expect(note).toContainText("S6 was over 35 most of the 26th and 27th, worst at 07:00, 08:00 and 18:00 to 21:00.");
  await expect(note).toContainText("I never logged out. I didn't dare.");
  await expect(page.getByPlaceholder("Write your conclusions")).toBeVisible();
  await expect(page.getByText("1 note", { exact: true })).toBeVisible();
});

test("saving a note stores it, shows the result and the notification and completes step 6", async ({ page, openFresh }) => {
  await openFresh("/notes");
  await saveNote(page, "S6 needs a field check before the alert goes out");
  await expect(page.getByRole("group", { name: "Save result" })).toHaveText("Note EV-004817 saved.");
  const mine = page.locator('[data-note="s0013"]');
  await expect(mine).toContainText("Your note");
  await expect(mine).toContainText(/today · \d\d:\d\d · EV-004817/);
  await expect(mine).toContainText("S6 needs a field check before the alert goes out");
  await expect(page.locator("[data-toast]")).toContainText("Note saved");
  await expect(page.locator("[data-toast]")).toContainText("Note EV-004817 saved to the analyst notes.");

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Runbook/ }).click();
  await expect(page.locator('[data-step="6"]')).toHaveAttribute("data-done", "true");
});

test("a later save replaces the earlier note of S-0013", async ({ page, openFresh }) => {
  await openFresh("/notes");
  await saveNote(page, "first version");
  await saveNote(page, "second version");
  await expect(page.locator('[data-note="s0013"]')).toHaveCount(1);
  await expect(page.locator('[data-note="s0013"]')).toContainText("second version");
  await expect(page.getByText("first version")).toHaveCount(0);
  await expect(page.getByText("2 notes", { exact: true })).toBeVisible();
});

test("saving empty text does nothing", async ({ page, openFresh }) => {
  await openFresh("/notes");
  await page.getByRole("button", { name: "Save note" }).click();
  await page.getByLabel("New note text").fill("   ");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.locator('[data-note="s0013"]')).toHaveCount(0);
  await expect(page.locator("[data-toast]")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Activity log/ }).click();
  await expect(page.getByText("S-0013 open · 0 events")).toBeVisible();
});

test("at most three toasts show and the oldest leaves", async ({ page, openFresh }) => {
  await openFresh("/notes");
  for (let i = 1; i <= 4; i += 1) await saveNote(page, `note ${i}`);
  // The saves also release story notifications, so the three toasts are the three newest
  // notifications of any kind: the first note's toast has left.
  const toasts = page.locator('[role="status"] [data-toast]');
  await expect(toasts).toHaveCount(3);
  await expect(toasts.filter({ hasText: "Note EV-004817 saved" })).toHaveCount(0);
});

test("a toast hides after 9 seconds", async ({ page, clock, openFresh }) => {
  await openFresh("/notes");
  await saveNote(page, "timed note");
  await expect(page.locator("[data-toast]")).toHaveCount(1);
  await clock.runFor(8000);
  await expect(page.locator("[data-toast]")).toHaveCount(1);
  await clock.runFor(1500);
  await expect(page.locator("[data-toast]")).toHaveCount(0);
});

test("dismissing a toast keeps the notification, and the badges count it", async ({ page, openFresh }) => {
  await openFresh("/notes");
  await saveNote(page, "kept note");
  await expect(page.locator('[data-badge="notifications"]')).toHaveText("1");
  await expect(page.locator('[data-badge="top-notifications"]')).toHaveText("1");
  await page.locator("[data-toast]").getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator("[data-toast]")).toHaveCount(0);
  await expect(page.locator('[data-badge="notifications"]')).toHaveText("1");

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Notifications/ }).click();
  await expect(page.getByText("Note EV-004817 saved to the analyst notes.")).toBeVisible();
  await expect(page.locator('[data-badge="notifications"]')).toHaveCount(0);
});

test("the state survives a reload without toasts, and ?fresh starts over with the hash kept", async ({ page, openFresh }) => {
  await openFresh("/notes");
  await saveNote(page, "survives a reload");
  await expect(page.locator("[data-toast]")).toHaveCount(1);

  await page.reload();
  await expect(page.locator('[data-note="s0013"]')).toContainText("survives a reload");
  await expect(page.locator("[data-toast]")).toHaveCount(0);
  await expect(page.locator('[data-badge="notifications"]')).toHaveText("1");

  await page.goto("/?fresh#/notes", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1, name: "Analyst notes" })).toBeVisible();
  await expect(page.locator('[data-note="s0013"]')).toHaveCount(0);
  await expect(page.locator('[data-note="s0012"]')).toBeVisible();
  expect(new URL(page.url()).hash).toBe("#/notes");
  expect(new URL(page.url()).search).toBe("");
});
