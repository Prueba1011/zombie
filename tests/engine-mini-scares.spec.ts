import { test, expect } from "./fixtures";
import {
  advance,
  goTo,
  readActivity,
  readNotifications,
  showReadings,
  startStory,
} from "./helpers/engine";

async function count(page: Parameters<typeof readNotifications>[0], title: string): Promise<number> {
  return (await readNotifications(page)).filter((n) => n.title === title).length;
}

test("the Inbox visit raises Session opened 2.5 s later", async ({ page }) => {
  await startStory(page);
  await goTo(page, "inbox");
  await advance(page, 2.4);
  expect(await count(page, "Session opened")).toBe(0);
  await advance(page, 0.2);
  const note = (await readNotifications(page)).find((n) => n.title === "Session opened");
  expect(note?.text).toBe("Session S-0013 opened from terminal WV-03.");
  expect(note?.stamp).toBe("03:00");
});

test("the Data review visit restores a draft note of S-0007 2.5 s later", async ({ page }) => {
  await startStory(page);
  await goTo(page, "data");
  await advance(page, 2.4);
  let rows = await readActivity(page);
  expect(rows.some((r) => r.id === "EV-000213")).toBe(false);
  await advance(page, 0.2);
  rows = await readActivity(page);
  const draft = rows.find((r) => r.id === "EV-000213");
  expect(draft).toMatchObject({ code: "NOT", session: "S-0007", time: "03/14/2019 03:00" });
  expect(draft?.detail).toBe("S6 · draft · 1 line");

  const note = (await readNotifications(page)).find((n) => n.title === "Draft restored");
  expect(note?.text).toBe("A draft note on S6 from session S-0007 (03/14/2019) was restored to your Notes.");
  expect(note?.stamp).toBe("03:00");

  await goTo(page, "notes");
  await expect(page.getByText("S6 · 03:00 36.8 · 04:00 36.8 · 05:00 36.8")).toBeVisible();
  await expect(page.getByText("03/14/2019 · 03:00 · draft")).toBeVisible();
});

test("Runbook updated follows a Runbook visit after the Data review scare, and step 9 shows as done", async ({ page }) => {
  await startStory(page);
  // A Runbook visit before the Data review scare has run starts nothing.
  await goTo(page, "runbook");
  await advance(page, 5);
  expect(await count(page, "Runbook updated")).toBe(0);

  await goTo(page, "data");
  await advance(page, 2.6);
  await goTo(page, "runbook");
  await advance(page, 1.4);
  expect(await count(page, "Runbook updated")).toBe(0);
  await advance(page, 0.2);
  const note = (await readNotifications(page)).find((n) => n.title === "Runbook updated");
  expect(note?.text).toBe("SOP-07 was edited by service session S-0001. Step 9 (Log out) is marked complete.");
  expect(note?.stamp).toBe("03:00");

  await goTo(page, "runbook");
  await expect(page.getByText("Completed by service session S-0001 · 03/14/2019 03:00")).toBeVisible();
});

test("the first Show readings also writes the echo of S-0007, once", async ({ page }) => {
  await startStory(page);
  await showReadings(page, "2026-11-25", "S3");
  let rows = await readActivity(page);
  const echo = rows.find((r) => r.id === "EV-000214");
  expect(echo).toMatchObject({ code: "QRY", session: "S-0007", time: "03/14/2019 03:00" });
  expect(echo?.detail).toBe("S3 11/25 · same query, same parameters");
  expect(rows.filter((r) => r.code === "QRY" && r.session === "S-0013")).toHaveLength(1);

  await showReadings(page, "2026-11-25", "S3");
  rows = await readActivity(page);
  expect(rows.filter((r) => r.id === "EV-000214")).toHaveLength(1);
});

test("a scare still runs when the Visitor leaves the Page, and never repeats", async ({ page }) => {
  await startStory(page);
  await goTo(page, "inbox");
  await goTo(page, "overview");
  await advance(page, 3);
  expect(await count(page, "Session opened")).toBe(1);

  await goTo(page, "inbox");
  await advance(page, 10);
  expect(await count(page, "Session opened")).toBe(1);
});

test("no scare changes the activity of the ladder or the contract", async ({ page }) => {
  await startStory(page);
  await goTo(page, "inbox");
  await goTo(page, "data");
  await advance(page, 3);
  // Both scares ran. No assessment and no ladder effect followed.
  const titles = (await readNotifications(page)).map((n) => n.title);
  expect(titles).toEqual(expect.arrayContaining(["Session opened", "Draft restored"]));
  expect(titles).not.toContain("New inquiry #2041");
});
