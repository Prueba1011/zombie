import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  advance,
  goTo,
  logOut,
  notificationTitles,
  openFreshAgain,
  pressModalButton,
  readActivity,
  readCompliance,
  readNotifications,
  reload,
  showReadings,
  startStory,
  validateSeries,
} from "./helpers/engine";

async function parentMessages(page: Page): Promise<number> {
  await goTo(page, "inbox");
  return page.evaluate(() => {
    const card = document.querySelector('[data-ticket="#2041"]');
    if (!card) return 0;
    return [...card.querySelectorAll("div")].filter(
      (d) => d.children.length === 2 && String(d.children[0].className).includes("bubbleMeta"),
    ).length;
  });
}

test("a reload in the middle of the story keeps what was shown and restarts the pending timers", { tag: "@core" }, async ({ page }) => {
  await startStory(page);
  await showReadings(page, "2026-11-22", "S1");
  await showReadings(page, "2026-11-22", "S1");
  // Tension 2: the inquiry has started, the first message and a Self_Act are pending.
  expect(await notificationTitles(page)).toContain("New inquiry #2041");

  await reload(page);
  const titles = await notificationTitles(page);
  expect(titles.filter((t) => t === "New inquiry #2041")).toHaveLength(1);
  expect((await readCompliance(page)).total).toBe(0);

  // The first message comes 3 s after the reload.
  await advance(page, 2.9);
  expect(await parentMessages(page)).toBe(0);
  await advance(page, 0.2);
  expect(await parentMessages(page)).toBe(1);

  // The Self_Act that was pending at the reload was dropped.
  await advance(page, 3);
  expect((await readActivity(page)).filter((r) => r.via !== "")).toHaveLength(0);

  // The Heartbeat restarted with a full period: its effect lands 20 s after the reload, not before.
  await advance(page, 13.8);
  expect(await parentMessages(page)).toBe(1);
  await advance(page, 0.2);
  expect(await parentMessages(page)).toBe(2);

  // The next recorded action arms the Self_Act again.
  await showReadings(page, "2026-11-22", "S1");
  await advance(page, 3.1);
  expect((await readActivity(page)).filter((r) => r.via !== "")).toHaveLength(1);

  // No ladder effect repeats.
  await advance(page, 60);
  const after = await notificationTitles(page);
  expect(after.filter((t) => t === "New inquiry #2041")).toHaveLength(1);
});

test("a scare that was pending at the reload runs after its full duration", async ({ page }) => {
  await startStory(page);
  await goTo(page, "inbox");
  await advance(page, 2);
  await reload(page);
  await advance(page, 2.4);
  expect(await notificationTitles(page)).not.toContain("Session opened");
  await advance(page, 0.2);
  expect(await notificationTitles(page)).toContain("Session opened");
  await advance(page, 30);
  expect((await notificationTitles(page)).filter((t) => t === "Session opened")).toHaveLength(1);
});

test("the review hold and the assessments persist across a reload", async ({ page }) => {
  await startStory(page);
  await validateSeries(page);
  await advance(page, 40);
  expect(await notificationTitles(page)).toContain("Review hold closed");
  const before = await readCompliance(page);

  await reload(page);
  const after = await readCompliance(page);
  expect(after.total).toBe(before.total);
  expect(after.rows.map((r) => r.id)).toEqual(before.rows.map((r) => r.id));
  await goTo(page, "data");
  await expect(page.getByRole("group", { name: "Purge result" })).toContainText("Review hold HLD closed");

  await advance(page, 60);
  expect((await notificationTitles(page)).filter((t) => t === "Review hold closed")).toHaveLength(1);
  expect((await readCompliance(page)).rows.filter((r) => r.item === "B-1" && r.amount === 1500)).toHaveLength(1);
});

test("after the Transfer a reload starts no timer and every action is refused", async ({ page }) => {
  await startStory(page);
  await showReadings(page, "2026-11-22", "S1");
  await logOut(page);
  await pressModalButton(page, "OK");

  await reload(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const events = (await readActivity(page)).length;
  const notifications = (await readNotifications(page)).length;
  await advance(page, 120);
  expect((await readActivity(page)).length).toBe(events);
  expect((await readNotifications(page)).length).toBe(notifications);

  await showReadings(page, "2026-11-22", "S1");
  await expect(page.locator("[data-toast]").filter({ hasText: "Session transferred" })).toBeVisible();
  expect((await readActivity(page)).length).toBe(events);
});

test("opening the console with ?fresh returns to the initial state", { tag: "@core" }, async ({ page }) => {
  await startStory(page);
  await validateSeries(page);
  await showReadings(page, "2026-11-22", "S1");
  await showReadings(page, "2026-11-22", "S1");
  await advance(page, 25);
  expect((await readNotifications(page)).length).toBeGreaterThan(0);
  expect((await readCompliance(page)).total).toBeGreaterThan(0);

  await openFreshAgain(page);
  expect(page.url()).not.toContain("fresh");
  expect(await readNotifications(page)).toEqual([]);
  const compliance = await readCompliance(page);
  expect(compliance.total).toBe(0);
  expect(compliance.rows).toEqual([]);
  expect((await readActivity(page)).map((r) => r.id)).toEqual(["EV-004812"]);

  // 60 s without a recorded action bring no ladder effect.
  await advance(page, 60);
  expect(await readNotifications(page)).toEqual([]);
  expect((await readActivity(page)).map((r) => r.id)).toEqual(["EV-004812"]);
});
