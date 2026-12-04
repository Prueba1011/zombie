import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

test("an empty list says the visitor is all caught up", async ({ page, openFresh }) => {
  await openFresh("/notifications");
  await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
  await expect(page.getByText("Everything that happened in your session, newest first")).toBeVisible();
  await expect(page.getByText("You're all caught up.")).toBeVisible();
});

test("saving a note adds an entry and a badge, and opening the page clears the badges", async ({ page, openFresh }) => {
  await openFresh("/notes");
  await page.getByLabel("New note text").fill("badge check");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.locator('[data-badge="notifications"]')).toHaveText("1");
  await expect(page.locator('[data-badge="top-notifications"]')).toHaveText("1");

  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
  const item = page.locator("[data-notification]");
  await expect(item).toHaveCount(1);
  await expect(item).toContainText("Note saved");
  await expect(item).toContainText("Note EV-004817 saved to the analyst notes.");
  await expect(item).toContainText(/\d\d:\d\d/);
  await expect(page.locator('[data-badge="notifications"]')).toHaveCount(0);
  await expect(page.locator('[data-badge="top-notifications"]')).toHaveCount(0);
  await expect(page.getByText("You're all caught up.")).toHaveCount(0);
});
