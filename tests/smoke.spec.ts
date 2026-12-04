import { test, expect } from "./fixtures";

const PAGES: Array<{ item: string; heading: string }> = [
  { item: "Overview", heading: "Network overview" },
  { item: "Runbook", heading: "SOP-07 · Daily air quality alert" },
  { item: "Stations", heading: "Stations" },
  { item: "Data review", heading: "Data review" },
  { item: "Notes", heading: "Analyst notes" },
  { item: "Alerts", heading: "Daily alert" },
  { item: "Inbox", heading: "Inbox" },
  { item: "Compliance", heading: "Compliance" },
  { item: "Activity log", heading: "Activity log" },
  { item: "Notifications", heading: "Notifications" },
];

test("fresh start removes the parameter, keeps the hash and walks every sidebar item", { tag: "@core" }, async ({ page, clock }) => {
  await clock.install();
  await page.goto("/?fresh#/overview", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { level: 1, name: "Network overview" })).toBeVisible();
  const url = new URL(page.url());
  expect(url.search).toBe("");
  expect(url.hash).toBe("#/overview");

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  let previous = PAGES[0].heading;
  for (const entry of PAGES.slice(1)) {
    await nav.getByRole("link", { name: new RegExp(`^${entry.item}`) }).click();
    await expect(page.getByRole("heading", { level: 1, name: entry.heading, exact: true })).toBeVisible();
    if (previous !== entry.heading) {
      await expect(page.getByRole("heading", { level: 1, name: previous, exact: true })).toHaveCount(0);
    }
    await expect(nav.getByRole("link", { name: new RegExp(`^${entry.item}`) })).toHaveAttribute("aria-current", "page");
    previous = entry.heading;
  }
});

test("an unknown hash shows the overview", async ({ page, clock }) => {
  await clock.install();
  await page.goto("/?fresh#/nowhere", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1, name: "Network overview" })).toBeVisible();
});
