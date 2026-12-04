import { test, expect } from "../fixtures";
import { luisTexts, openPanel, StoryClock } from "../helpers/chat";
import { sendAndSettle } from "../helpers/chatFlow";
import { startStory } from "../helpers/engine";

// A question of Luis that gets no answer: 14 s after the reply arrives he writes once more. An
// answer of the visitor before that keeps him from insisting.

const NUDGE = "u there?? pls check the cam, i cant see him from here";

test("Luis insists once when his question gets no answer", async ({ page, fieldChat }) => {
  await startStory(page);
  fieldChat.respond("can u see anyone by the pole?");
  await openPanel(page);
  await sendAndSettle(page, fieldChat, "hi luis, I'm on the console");
  const clock = new StoryClock(page);

  await clock.to(13_500);
  expect(await luisTexts(page)).not.toContain(NUDGE);
  await clock.to(21_000);
  expect((await luisTexts(page)).filter((text) => text === NUDGE)).toHaveLength(1);
  await clock.to(40_000);
  expect((await luisTexts(page)).filter((text) => text === NUDGE)).toHaveLength(1);
});

test("an answer of the visitor keeps Luis from insisting", async ({ page, fieldChat }) => {
  await startStory(page);
  fieldChat.respond("can u see anyone by the pole?");
  await openPanel(page);
  await sendAndSettle(page, fieldChat, "hi luis, I'm on the console");
  const clock = new StoryClock(page);

  await clock.to(5_000);
  fieldChat.respond("ok thanks");
  await sendAndSettle(page, fieldChat, "nobody at the pole yet");
  await clock.to(25_000);
  expect(await luisTexts(page)).not.toContain(NUDGE);
});
