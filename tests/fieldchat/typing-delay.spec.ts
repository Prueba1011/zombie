import { test, expect } from "../fixtures";
import { goTo, startStory } from "../helpers/engine";
import { BEATS, luisTexts, openPanel, readLog, sendMessage, StoryClock, tick, typingMs, typingShown } from "../helpers/chat";

// Scenario 2 and Property 2. A line is not in the log, and the typing state is shown, 1 ms before
// 1100 ms plus 40 ms per character have passed since its turn began. It is in the log at that time.

test("each line of the beat hello takes 1100 ms plus 40 ms per character", async ({ page }) => {
  await startStory(page);
  await openPanel(page);
  await goTo(page, "stations");
  const clock = new StoryClock(page);

  // The first line starts 1.5 s after the first visit, with no typing state before that.
  await clock.to(1499);
  expect(await typingShown(page)).toBe(false);
  expect(await luisTexts(page)).toEqual([]);
  await clock.to(1500);
  expect(await typingShown(page)).toBe(true);

  let turnStart = 1500;
  const shown: string[] = [];
  for (const line of BEATS.hello) {
    const delay = typingMs(line);
    await clock.to(turnStart + delay - 1);
    expect(await luisTexts(page)).toEqual(shown);
    expect(await typingShown(page)).toBe(true);
    await clock.to(turnStart + delay);
    shown.push(line);
    expect(await luisTexts(page)).toEqual(shown);
    turnStart += delay;
  }
});

test("live replies of several lengths take 1100 ms plus 40 ms per character", async ({ page, fieldChat }) => {
  await startStory(page);
  const replies = ["ok", "on my way, like 5 min out", "copy that ".repeat(12).trim(), "ok 👍"];

  for (const [index, reply] of replies.entries()) {
    fieldChat.respond(reply);
    await sendMessage(page, `question ${index + 1}`);
    // The reply comes over the network, which the controlled clock does not move.
    await expect.poll(() => typingShown(page)).toBe(true);
    const before = (await readLog(page)).filter((line) => line.sender === "luis");
    expect(before.map((line) => line.text)).not.toContain(reply);

    // A character counts as one code point, so "ok 👍" is four characters long.
    const delay = typingMs(reply);
    await tick(page, delay - 1);
    expect((await luisTexts(page)).filter((text) => text === reply)).toHaveLength(0);
    expect(await typingShown(page)).toBe(true);
    await tick(page, 1);
    expect((await luisTexts(page)).filter((text) => text === reply)).toHaveLength(1);
    expect(await typingShown(page)).toBe(false);
  }
});
