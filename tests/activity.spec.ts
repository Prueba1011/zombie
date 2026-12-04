import { test, expect } from "./fixtures";
import { choose, press } from "./helpers/dataReview";
import { dismissToasts } from "./helpers/engine";

test.beforeEach(async ({ clock }) => {
  await clock.install();
});

const LEGEND =
  "QRY query · VAL validation · HLD review hold · DEP purge · RBK rollback · EXP export · NOT note · AST field chat · PUB publication · SMS reply · IMP import · EDT edit · HND session handoff · CAM camera refresh · VIS visual check · ACK alert acknowledged · LDA assessment · LGO log out · DEL deletion.";

test("the log starts with the import by S-0001, the default subtitle and the legend", async ({ page, openFresh }) => {
  await openFresh("/activity");
  await expect(page.getByRole("heading", { level: 1, name: "Activity log" })).toBeVisible();
  await expect(
    page.getByText("S-0001 service · open · S-0002 to S-0012 open, none ever logged out · S-0013 open · 0 events"),
  ).toBeVisible();
  const rows = page.locator("[data-event]");
  await expect(rows).toHaveCount(1);
  const first = rows.first();
  await expect(first).toHaveAttribute("data-event", "EV-004812");
  await expect(first).toHaveAttribute("data-code", "IMP");
  await expect(first).toHaveAttribute("data-session", "S-0001");
  await expect(first).toContainText("11/28 08:14");
  await expect(first).toContainText("S6 · 11/28 · 3 h · S7 channel");
  await expect(page.getByText(LEGEND, { exact: true })).toBeVisible();
});

test("actions add one row each under S-0013, newest first, and navigation adds none", async ({ page, openFresh }) => {
  await openFresh("/data");
  // The session acts on its own after a few actions, on the story timers. Pause the clock so that
  // only the visitor's own actions reach the log.
  await page.getByRole("heading", { level: 1, name: "Data review" }).waitFor();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 2000);
  await choose(page, "2026-11-28", "S6");
  await press(page, "Show readings");
  await press(page, "Validate series");
  await press(page, "Export CSV");

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("link", { name: /^Notes/ }).click();
  await page.getByLabel("New note text").fill("a note");
  await page.getByRole("button", { name: "Save note" }).click();
  await dismissToasts(page);

  await nav.getByRole("link", { name: /^Activity log/ }).click();
  const rows = page.locator("[data-event]");
  const before = await rows.count();
  await nav.getByRole("link", { name: /^Overview/ }).click();
  await nav.getByRole("link", { name: /^Activity log/ }).click();
  // Navigation adds no row.
  await expect(rows).toHaveCount(before);

  // Each of the four actions added one row under S-0013, newest first. The purge and the charges
  // that follow from them are also logged under S-0013, so only the action codes are compared.
  const own = page.locator('[data-session="S-0013"]');
  const actions = ["NOT", "EXP", "VAL", "QRY"];
  const codes = (await own.evaluateAll((list) => list.map((row) => row.getAttribute("data-code")))).filter(
    (code): code is string => code !== null && actions.includes(code),
  );
  expect(codes).toEqual(actions);
  const owned = await own.count();
  await expect(page.getByText(`S-0013 open · ${owned} events`)).toBeVisible();
  await expect(page.locator('[data-session="S-0013"][data-code="VAL"]')).toContainText("S6 11/28");
});
