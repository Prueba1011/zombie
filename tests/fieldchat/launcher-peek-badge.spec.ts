import fc from "fast-check";
import { test, expect } from "../fixtures";
import { clickToStations } from "../helpers/camera";
import {
  badge,
  BEATS,
  chatInput,
  closePanel,
  launcher,
  openPanel,
  panel,
  panelIsOpen,
  peek,
  StoryClock,
  storyModel,
  typingMs,
} from "../helpers/chat";
import { startStory } from "../helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "../helpers/fastcheck";

// Scenario 11 and Property 9. The Launcher, the Peek_Card and the Unread_Badge on a wide and a
// narrow viewport, and the badge and the card across opening and closing.

test("on a wide viewport the launcher shows its text, and a new line shows the badge and the peek card", async ({ page }) => {
  await startStory(page);
  await expect(launcher(page)).toBeVisible();
  await expect(launcher(page).getByText("Field chat", { exact: true })).toBeVisible();
  await expect(badge(page)).toHaveCount(0);
  await expect(peek(page)).toHaveCount(0);

  await clickToStations(page);
  const clock = new StoryClock(page);
  await clock.to(1500);
  // Typing: no badge yet, and the peek card shows the typing state under the name line.
  await expect(badge(page)).toHaveCount(0);
  await expect(peek(page)).toBeVisible();
  await expect(page.locator("[data-chat-peek-text]")).toHaveText("typing…");
  await expect(page.locator("[data-chat-peek-name]")).toHaveText(/^Luis Ortega · \d\d:\d\d$/);

  // The first line arrives while the panel is closed: badge 1 and its text on the card.
  await clock.to(1500 + typingMs(BEATS.hello[0]));
  await expect(badge(page)).toHaveText("1");
  await expect(badge(page)).toHaveAttribute("aria-label", "1 unread message");
  await expect(page.locator("[data-chat-peek-text]")).toHaveText(BEATS.hello[0]);

  // Pressing the card opens the panel, clears the badge and hides the card.
  await peek(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(badge(page)).toHaveCount(0);
  await expect(peek(page)).toHaveCount(0);
  await expect(chatInput(page)).toBeFocused();
  // Measured once the opening animation has settled.
  await expect.poll(async () => (await panel(page).boundingBox())?.width).toBe(410);
});

test("a line that arrives while the panel is open leaves the badge off, and closing starts the count again", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);
  await clock.to(1500 + typingMs(BEATS.hello[0]));
  await expect(badge(page)).toHaveCount(0);
  await expect(peek(page)).toHaveCount(0);

  await closePanel(page);
  await expect(badge(page)).toHaveCount(0);
  // The next line arrives while the panel is closed.
  await clock.to(1500 + typingMs(BEATS.hello[0]) + typingMs(BEATS.hello[1]));
  await expect(badge(page)).toHaveText("1");
  await launcher(page).click();
  await expect(badge(page)).toHaveCount(0);
  expect(await panelIsOpen(page)).toBe(true);
});

test("on an 820 px viewport the launcher shows only the avatar and the panel is full width at 70vh", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 800 });
  await startStory(page);
  await expect(launcher(page)).toBeVisible();
  await expect(launcher(page).getByText("Field chat", { exact: true })).toBeHidden();
  await expect(launcher(page).getByText("LO", { exact: true })).toBeVisible();

  await launcher(page).click();
  // Measured once the opening animation has settled.
  await expect.poll(async () => Math.round((await panel(page).boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(0.7 * 800 - 2);
  const box = await panel(page).boundingBox();
  expect(box).not.toBeNull();
  // Full width: the whole viewport, less a vertical scrollbar when the page has one.
  expect(box!.width).toBeGreaterThanOrEqual(820 - 16);
  expect(box!.width).toBeLessThanOrEqual(820);
  expect(Math.abs(box!.height - 0.7 * 800)).toBeLessThanOrEqual(2);
});

test("the unread count and the peek card follow the lines that arrived while the panel was closed", async ({ page }) => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);
  const model = storyModel();
  // Before stage 4 the camera alert is not open, so the launcher can always be pressed.
  const LIMIT = 46_000;
  const typingIntervals: Array<[number, number]> = [
    [model.helloRelease, model.walkEnd],
    [model.stage2, model.whoEnd],
  ];
  const linesAt = (t: number) => model.lines.filter((line) => line.at <= t);
  const typingAt = (t: number) => typingIntervals.some(([from, to]) => t >= from && t < to);

  type Step = { type: "advance"; ms: number } | { type: "open" } | { type: "close" };
  const stepArb: fc.Arbitrary<Step> = fc.oneof(
    { weight: 5, arbitrary: fc.integer({ min: 200, max: 8000 }).map((ms): Step => ({ type: "advance", ms })) },
    { weight: 2, arbitrary: fc.constant<Step>({ type: "open" }) },
    { weight: 2, arbitrary: fc.constant<Step>({ type: "close" }) },
  );

  await fc.assert(
    fc.asyncProperty(fc.array(stepArb, { minLength: 3, maxLength: 10 }), async (steps) => {
      await startStory(page);
      await clickToStations(page);
      const clock = new StoryClock(page);
      let seen = 0;

      for (const step of steps) {
        if (step.type === "advance") {
          const target = Math.min(LIMIT, clock.elapsed + step.ms);
          if (await panelIsOpen(page)) seen = linesAt(target).length;
          await clock.to(target);
        } else if (step.type === "open" && !(await panelIsOpen(page))) {
          await launcher(page).click();
          seen = linesAt(clock.elapsed).length;
        } else if (step.type === "close" && (await panelIsOpen(page))) {
          await launcher(page).click();
          seen = linesAt(clock.elapsed).length;
        }

        const open = await panelIsOpen(page);
        const lines = linesAt(clock.elapsed);
        const unread = open ? 0 : lines.length - seen;
        const typing = typingAt(clock.elapsed);

        if (unread > 0) await expect(badge(page)).toHaveText(String(unread));
        else await expect(badge(page)).toHaveCount(0);

        const peekShown = !open && (unread > 0 || typing);
        if (peekShown) {
          await expect(peek(page)).toBeVisible();
          // An unread line keeps its text on the card; "typing…" shows only when nothing is unread.
          await expect(page.locator("[data-chat-peek-text]")).toHaveText(unread > 0 ? lines[lines.length - 1].text : "typing…");
        } else {
          await expect(peek(page)).toHaveCount(0);
        }
      }
    }),
    engineParams("fieldChatBadge"),
  );
});
