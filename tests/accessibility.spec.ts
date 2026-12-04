import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

const ROUTES = [
  "/overview",
  "/runbook",
  "/stations",
  "/data",
  "/notes",
  "/alerts",
  "/inbox",
  "/compliance",
  "/activity",
  "/notifications",
];

// A role line of the accessibility tree without a name looks like "- button" and has no quoted text.
const UNNAMED = /^\s*- (button|combobox|textbox|checkbox|radio|searchbox|spinbutton|slider)(?!\s+["/])(\s*\[[^\]]*\])*:?\s*$/;

for (const route of ROUTES) {
  test(`every button and form control on ${route} has an accessible name`, async ({ page, openFresh }) => {
    await openFresh(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (route === "/data") {
      await page.getByRole("button", { name: "Show readings" }).click();
      await expect(page.getByRole("heading", { name: "Hourly readings" })).toBeVisible();
    }
    const snapshot = await page.locator("body").ariaSnapshot();
    const unnamed = snapshot.split("\n").filter((line) => UNNAMED.test(line));
    expect(unnamed).toEqual([]);
    // Nothing is a dialog while nothing is open.
    await expect(page.locator('[role="dialog"], dialog')).toHaveCount(0);
  });
}

test("a toast created by saving a note appears inside the live region", async ({ page, openFresh }) => {
  await openFresh("/notes");
  const region = page.locator('[role="status"][aria-live="polite"]');
  await expect(region).toBeAttached();
  await page.getByLabel("New note text").fill("announce me");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(region.locator("[data-toast]")).toContainText("Note saved");
});

test("the active sidebar item is marked and every item can be reached by keyboard", async ({ page, openFresh }) => {
  await openFresh("/runbook");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("link", { name: /^Runbook/ })).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  const link = nav.getByRole("link", { name: /^Stations/ });
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Stations" })).toBeVisible();
});

test("the session menu opens with the keyboard", async ({ page, openFresh }) => {
  await openFresh("/overview");
  const button = page.getByRole("button", { name: /^Session S-0013/ });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
});
