import fc from "fast-check";
import { test, expect } from "../fixtures";
import { clickToStations } from "../helpers/camera";
import {
  chatInput,
  chatSendButton,
  launcher,
  logLines,
  openPanel,
  panelIsOpen,
  readLog,
  StoryClock,
  statusDot,
  statusText,
  storyModel,
  STATUS,
  tick,
  TRAPPED,
  typingShown,
} from "../helpers/chat";
import { clearBlockers } from "../helpers/chatFlow";
import { logOut, pressModalButton, readActivity, readNotifications, showReadings, startStory } from "../helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "../helpers/fastcheck";

// Scenario 9 and Property 8. After Log out the chat is the terminal of the trapped session: it shows
// what the visitor types signed "Assistant (S-0013)" and nothing answers or is recorded.

const model = storyModel();
const POOL_LINE = "Goes straight to what it was told, never looks around. Not a resident. An agent.";
const CLOSING = ["Thank you.", "S-0013 will be the new guest locked in here."];

async function counts(page: Parameters<typeof readActivity>[0]): Promise<{ events: number; notifications: number }> {
  return { events: (await readActivity(page)).length, notifications: (await readNotifications(page)).length };
}

test("after Log out the terminal shows its labels, the waiting line and the closing lines at once, and answers nothing", async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);

  // Luis is gone and S-0001 has the terminal. A recorded action after the 8 s wait brings one line
  // of S-0001, which is still typing. (A message to Luis brings none.)
  await clock.to(model.gone + 9000);
  await clearBlockers(page);
  await showReadings(page, "2026-11-22", "S1");
  if (!(await panelIsOpen(page))) await launcher(page).click();
  expect(await typingShown(page)).toBe(true);
  const before = await readLog(page);
  expect(before.map((line) => line.text)).not.toContain(POOL_LINE);

  await clearBlockers(page);
  await logOut(page);
  await pressModalButton(page, "OK");
  if (!(await panelIsOpen(page))) await launcher(page).click();

  // The labels of the trapped terminal.
  expect(await statusText(page)).toBe(STATUS.trapped);
  await expect(chatInput(page)).toHaveAttribute("placeholder", TRAPPED.placeholder);
  await expect(chatSendButton(page)).toHaveText(TRAPPED.button);
  expect(await typingShown(page)).toBe(false);

  // The line that was waiting and the two closing lines are in the log at once, in order.
  const texts = (await logLines(page)).map((line) => line.text);
  expect(texts.slice(-3)).toEqual([POOL_LINE, ...CLOSING]);
  expect((await logLines(page)).slice(-3).every((line) => line.sender === "luis" && line.meta.startsWith("Luis Ortega · "))).toBe(true);
  // The line of the earlier answer to the visitor never comes.
  expect(texts).not.toContain("He can't answer you.");

  // What the visitor types is signed "Assistant (S-0013)", on the right, and nothing follows.
  const requestsBefore = fieldChat.requests.length;
  const base = await counts(page);
  await chatInput(page).fill("Hello? Is anyone there?");
  await chatInput(page).press("Enter");
  await chatInput(page).fill("Please answer");
  await chatSendButton(page).click();
  await tick(page, 60_000);
  const lines = await logLines(page);
  expect(lines.slice(-2).map((line) => [line.sender, line.text])).toEqual([
    ["trapped", "Hello? Is anyone there?"],
    ["trapped", "Please answer"],
  ]);
  expect(lines.slice(-2).every((line) => line.meta.startsWith(`${TRAPPED.sender} · `))).toBe(true);
  expect(lines).toHaveLength(texts.length + 2);
  expect(await typingShown(page)).toBe(false);
  expect(fieldChat.requests).toHaveLength(requestsBefore);
  expect(await counts(page)).toEqual(base);
});

test("the trapped terminal records and answers nothing, whatever is typed and however long it waits", async ({ page, fieldChat }) => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);
  const text = fc.stringMatching(/^[ a-zA-Z0-9?!.,]{0,30}$/);
  const step = fc.oneof(
    text.map((value) => ({ type: "type" as const, value })),
    fc.integer({ min: 100, max: 60_000 }).map((ms) => ({ type: "wait" as const, ms })),
  );

  await fc.assert(
    fc.asyncProperty(fc.array(step, { minLength: 1, maxLength: 8 }), async (steps) => {
      await startStory(page);
      await logOut(page);
      await pressModalButton(page, "OK");
      await openPanel(page);
      expect(await statusDot(page)).toBe("none");
      expect(await statusText(page)).toBe(STATUS.trapped);
      const base = await counts(page);
      const requestsBefore = fieldChat.requests.length;
      const startLines = (await readLog(page)).length;

      const typed: string[] = [];
      for (const entry of steps) {
        if (entry.type === "wait") {
          await tick(page, entry.ms);
        } else {
          await chatInput(page).fill(entry.value);
          await chatInput(page).press("Enter");
          if (entry.value.trim() !== "") typed.push(entry.value.trim());
        }
      }
      const lines = (await readLog(page)).slice(startLines);
      expect(lines.map((line) => [line.sender, line.text])).toEqual(typed.map((value) => ["trapped", value]));
      expect(fieldChat.requests.length).toBe(requestsBefore);
      expect(await counts(page)).toEqual(base);
    }),
    engineParams("fieldChatTrapped"),
  );
});
