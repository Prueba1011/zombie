import { test, expect } from "./fixtures";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

// The reply path needs an open ticket, which only the haunt engine creates; its scenarios cover it.
test("the inbox shows the closed ticket #2033 without a reply box", async ({ page, openFresh }) => {
  await openFresh("/inbox");
  await expect(page.getByRole("heading", { level: 1, name: "Inbox" })).toBeVisible();
  await expect(
    page.getByText("Resident inquiries from the neighborhood text list · replies go out as SMS from the network's number"),
  ).toBeVisible();
  const ticket = page.locator('[data-ticket="#2033"]');
  await expect(ticket).toContainText("#2033 · Lupe Ortiz");
  await expect(ticket).toContainText("Host of S3");
  await expect(ticket).toContainText("Closed");
  await expect(ticket).toContainText("Lupe Ortiz · 11/27 18:02");
  await expect(ticket).toContainText("Battery on S3 replaced, it should be reporting again.");
  await expect(ticket.getByRole("button", { name: /Send/ })).toHaveCount(0);
  await expect(ticket.getByPlaceholder("Reply by SMS")).toHaveCount(0);
});

test("there is no inbox badge at the initial state and visiting the inbox completes step 2", async ({ page, openFresh }) => {
  await openFresh("/inbox");
  await expect(page.locator('[data-badge="inbox"]')).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Runbook/ }).click();
  await expect(page.locator('[data-step="2"]')).toHaveAttribute("data-done", "true");
});
