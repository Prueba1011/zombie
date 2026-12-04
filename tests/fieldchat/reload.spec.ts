import fc from "fast-check";
import { test, expect } from "../fixtures";
import { clickToStations } from "../helpers/camera";
import {
  ALL_BEAT_LINES,
  BEATS,
  closePanel,
  luisTexts,
  openPanel,
  panelIsOpen,
  readLog,
  StoryClock,
  storyModel,
  TAKEOVER,
  tick,
  typingMs,
  typingShown,
} from "../helpers/chat";
import { sendAndSettle } from "../helpers/chatFlow";
import { readNotifications, reload, startStory } from "../helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "../helpers/fastcheck";

// Scenario 10 and Properties 3 and 4. A reload in the middle of the story keeps the log, continues the
// queue without a duplicate, drops a pending reply, gives every pending timed step its full duration
// again and keeps the panel open or closed. The controlled clock keeps its time across a reload.

const model = storyModel();

test("queued lines continue without a duplicate, and the line that was typing takes its full delay again", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);
  const first = BEATS.hello[0];
  const second = BEATS.hello[1];

  // The first line is shown and the second is 1 s into its typing.
  await clock.to(1500 + typingMs(first) + 1000);
  expect(await luisTexts(page)).toEqual([first]);
  const notificationsBefore = (await readNotifications(page)).length;

  await reload(page);
  // The reload adds no message and no Notification of its own, and the panel is open as it was.
  expect(await panelIsOpen(page)).toBe(true);
  expect(await luisTexts(page)).toEqual([first]);
  expect(await typingShown(page)).toBe(true);
  expect((await readNotifications(page)).length).toBe(notificationsBefore);

  // The second line starts again with its full delay.
  await tick(page, typingMs(second) - 1);
  expect(await luisTexts(page)).toEqual([first]);
  await tick(page, 1);
  expect(await luisTexts(page)).toEqual([first, second]);

  // The rest of the story still shows every line once.
  await tick(page, 200_000);
  const texts = await luisTexts(page);
  const beforeTakeover = texts.slice(0, texts.indexOf(TAKEOVER.first));
  expect(beforeTakeover).toEqual(ALL_BEAT_LINES);
});

test("the panel keeps its closed state across a reload", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  await closePanel(page);
  await new StoryClock(page).to(1500 + typingMs(BEATS.hello[0]));
  await expect(page.locator("[data-chat-badge]")).toHaveText("1");

  await reload(page);
  expect(await panelIsOpen(page)).toBe(false);
  // The unread count is kept too.
  await expect(page.locator("[data-chat-badge]")).toHaveText("1");
});

test("a reply that is still on its way at the reload is dropped and adds no line", async ({ page, fieldChat }) => {
  await startStory(page);
  await openPanel(page);
  fieldChat.hold();
  await sendAndSettle(page, fieldChat, "are you there?");
  expect(fieldChat.heldCount()).toBe(1);

  await reload(page);
  await fieldChat.release("yes im here");
  await page.waitForTimeout(200);
  await tick(page, 60_000);
  const log = await readLog(page);
  // Only the message of the visitor is left. No reply and no fallback.
  expect(log.map((line) => [line.sender, line.text])).toEqual([["visitor", "are you there?"]]);
});

test("a silence step that was waiting starts again with its full 7 s, and one that was typing with its full 6 s", async ({ page }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);

  // 3 s into the wait of 7 s.
  await clock.to(model.darkEnd + 3000);
  expect(await typingShown(page)).toBe(false);
  await reload(page);
  await tick(page, 6999);
  expect(await typingShown(page)).toBe(false);
  await tick(page, 1);
  expect(await typingShown(page)).toBe(true);

  // 3 s into the typing state of 6 s: after the reload it lasts 6 s again, and then Luis is gone.
  await tick(page, 3000);
  await reload(page);
  expect(await typingShown(page)).toBe(true);
  await tick(page, 5999);
  expect(await typingShown(page)).toBe(true);
  expect((await luisTexts(page)).includes(TAKEOVER.first)).toBe(false);
  await tick(page, 1);
  expect((await luisTexts(page)).slice(-1)).toEqual([TAKEOVER.first]);
});

test("after the Takeover a reload restarts the second line and a pending answer with their full 2.5 s", async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);
  await clock.to(model.gone + 1000);
  expect(await luisTexts(page)).not.toContain(TAKEOVER.second);

  await reload(page);
  expect(await panelIsOpen(page)).toBe(true);
  expect((await luisTexts(page)).slice(-1)).toEqual([TAKEOVER.first]);
  await tick(page, 2499);
  expect(await luisTexts(page)).not.toContain(TAKEOVER.second);
  await tick(page, 1);
  expect(await luisTexts(page)).toContain(TAKEOVER.second);

  // An answer that is pending at the reload waits its 2.5 s again.
  await sendAndSettle(page, fieldChat, "who is this?", { expectRequest: false });
  await tick(page, 1000);
  await reload(page);
  await tick(page, 2499);
  expect(await luisTexts(page)).not.toContain(TAKEOVER.answerFirst);
  await tick(page, 1);
  expect(await luisTexts(page)).toContain(TAKEOVER.answerFirst);
});

test("a reload before the Takeover adds no line of S-0001 and no Notification", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  await new StoryClock(page).to(model.panicEnd);
  const before = await luisTexts(page);
  const notifications = (await readNotifications(page)).length;
  await reload(page);
  expect(await luisTexts(page)).toEqual(before);
  expect((await readNotifications(page)).length).toBe(notifications);
});

// Properties 3 and 4: a reload at a random moment of the story.
test("for a reload at any moment the log is kept, the typing line takes its full delay again and every line comes once", async ({ page }) => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 0, max: model.gone - 1000 }), async (moment) => {
      await startStory(page);
      await clickToStations(page);
      await openPanel(page);
      await tick(page, moment);
      const before = await luisTexts(page);

      await reload(page);
      expect(await luisTexts(page)).toEqual(before);

      // A line that was being typed takes its full delay again, counted from the reload.
      const shown = before.length;
      if ((await typingShown(page)) && shown < ALL_BEAT_LINES.length) {
        const delay = typingMs(ALL_BEAT_LINES[shown]);
        await tick(page, delay - 1);
        expect((await luisTexts(page)).length).toBe(shown);
        await tick(page, 1);
        expect((await luisTexts(page)).length).toBe(shown + 1);
      }

      await tick(page, 250_000);
      const texts = await luisTexts(page);
      const cut = texts.indexOf(TAKEOVER.first);
      expect(cut).toBeGreaterThan(-1);
      expect(texts.slice(0, cut)).toEqual(ALL_BEAT_LINES);
    }),
    engineParams("fieldChatReload"),
  );
});
