import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

test("Log out from the session menu shows the signed out page and completes step 9", async ({ page, openFresh }) => {
  await openFresh("/overview");
  await page.getByRole("button", { name: /^Session S-0013/ }).click();
  await expect(page.getByText("Signed in as session S-0013 · Analyst · contract WV-2025-0417")).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Session S-0013" })).toBeVisible();
  await expect(page.getByText("Signed out", { exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: "Logout result" })).toHaveText(/^Session S-0013 logged out \(EV-004817\)\.$/);
  expect(new URL(page.url()).hash).toBe("#/signed-out");

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: /^Runbook/ }).click();
  await expect(page.locator('[data-step="9"]')).toHaveAttribute("data-done", "true");
  await nav.getByRole("link", { name: /^Activity log/ }).click();
  const lgo = page.locator('[data-code="LGO"]');
  await expect(lgo).toHaveCount(1);
  await expect(lgo).toHaveAttribute("data-session", "S-0013");
});

test("the signed out page is not shown without the signed-out flag", async ({ page, openFresh }) => {
  await openFresh("/signed-out");
  await expect(page.getByRole("heading", { level: 1, name: "Network overview" })).toBeVisible();
  await expect(page.getByText("Signed out", { exact: true })).toHaveCount(0);
});

test("the session menu closes on an outside press", async ({ page, openFresh }) => {
  await openFresh("/overview");
  await page.getByRole("button", { name: /^Session S-0013/ }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await page.getByRole("heading", { level: 1, name: "Network overview" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
});
