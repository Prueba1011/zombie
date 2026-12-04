import fc from "fast-check";
import { test, expect } from "../fixtures";
import { clickToStations } from "../helpers/camera";
import { luisTexts, openPanel, StoryClock, storyModel, TAKEOVER, typingShown } from "../helpers/chat";
import { clearBlockers, sendAndSettle } from "../helpers/chatFlow";
import { readActivity, startStory } from "../helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "../helpers/fastcheck";

// Scenario 8 and Property 7. While Luis falls silent a message gets no answer and sends no request. After
// the Takeover the first message gets "He can't answer you." 2.5 s later and each further one "…".

const model = storyModel();

async function astRows(page: Parameters<typeof readActivity>[0]): Promise<number> {
  return (await readActivity(page)).filter((row) => row.code === "AST" && row.session === "S-0013").length;
}

test("a message in the silent window gets no answer and no request, and a reply that comes then is dropped", async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);

  // A question goes out during the last beat and the route holds it.
  await clock.to(model.darkEnd - 3000);
  fieldChat.hold();
  await sendAndSettle(page, fieldChat, "are you still there?");
  expect(fieldChat.requests).toHaveLength(1);
  expect(fieldChat.heldCount()).toBe(1);

  // The beat dark ends and the silent window opens. A message now sends nothing and is logged as AST.
  await clock.to(model.darkEnd + 1000);
  const linesAtStart = await luisTexts(page);
  expect(linesAtStart.slice(-3)).toEqual(["hes walking to the van", "the lot lights just went out", "i cant see him"]);
  await sendAndSettle(page, fieldChat, "hello?", { expectRequest: false });
  await sendAndSettle(page, fieldChat, "please answer", { expectRequest: false });
  expect(fieldChat.requests).toHaveLength(1);
  expect(await astRows(page)).toBe(3);

  // The held reply reaches the page inside the window: it is dropped, with no fallback either.
  await fieldChat.release("im here. is he gone?");
  await page.waitForTimeout(200);
  await clock.to(model.darkEnd + 6000);
  expect(await luisTexts(page)).toEqual(linesAtStart);

  // Still nothing just before Luis goes silent for good.
  await clock.to(model.darkEnd + 12_000);
  expect(await luisTexts(page)).toEqual(linesAtStart);
});

test("after the Takeover the first message gets one answer and every other message gets an ellipsis", async ({ page, fieldChat }) => {
  test.setTimeout(120_000);
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);
  await clock.to(model.gone);
  await clearBlockers(page);
  expect((await luisTexts(page)).slice(-1)).toEqual([TAKEOVER.first]);

  // Two texts less than 2.5 s apart each wait their own 2.5 s.
  await clock.to(model.gone + 1000);
  await sendAndSettle(page, fieldChat, "who is this?", { expectRequest: false });
  await clock.to(model.gone + 1500);
  await sendAndSettle(page, fieldChat, "can you hear me?", { expectRequest: false });
  expect(fieldChat.requests).toHaveLength(0);

  const count = async (text: string) => (await luisTexts(page)).filter((line) => line === text).length;
  await clock.to(model.gone + 3499);
  expect(await count(TAKEOVER.answerFirst)).toBe(0);
  // The answers are outside the typing queue: there is no typing state before or at the answer.
  expect(await typingShown(page)).toBe(false);
  await clock.to(model.gone + 3500);
  expect(await count(TAKEOVER.answerFirst)).toBe(1);
  expect(await typingShown(page)).toBe(false);
  expect(await count(TAKEOVER.answerOther)).toBe(0);
  await clock.to(model.gone + 3999);
  expect(await count(TAKEOVER.answerOther)).toBe(0);
  await clock.to(model.gone + 4000);
  expect(await count(TAKEOVER.answerOther)).toBe(1);

  // A later text gets an ellipsis, and the first answer never comes again.
  await clock.to(model.gone + 12_000);
  await sendAndSettle(page, fieldChat, "please", { expectRequest: false });
  await clock.to(model.gone + 14_499);
  expect(await count(TAKEOVER.answerOther)).toBe(1);
  await clock.to(model.gone + 14_500);
  expect(await count(TAKEOVER.answerOther)).toBe(2);
  expect(await count(TAKEOVER.answerFirst)).toBe(1);
  expect(fieldChat.requests).toHaveLength(0);
});

// Property 7: after the Takeover, for any sequence of texts, the first is answered with the sentence and the others with the ellipsis.
test("for any texts sent after the Takeover the first answer is the sentence and the others are ellipses", async ({ page, fieldChat }) => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);
  const gap = fc.integer({ min: 100, max: 4000 });
  const texts = fc.array(fc.tuple(fc.stringMatching(/^[a-z]{1,12}$/), gap), { minLength: 1, maxLength: 4 });

  await fc.assert(
    fc.asyncProperty(texts, async (messages) => {
      await startStory(page);
      await clickToStations(page);
      await openPanel(page);
      const clock = new StoryClock(page);
      const requestsBefore = fieldChat.requests.length;
      await clock.to(model.gone);
      await clearBlockers(page);
      const before = (await luisTexts(page)).length;
      let sendAt = model.gone;
      for (const [text, wait] of messages) {
        sendAt += wait;
        await clock.to(sendAt);
        await sendAndSettle(page, fieldChat, text, { expectRequest: false });
      }
      await clock.to(sendAt + 2600);
      const answers = (await luisTexts(page))
        .slice(before)
        .filter((line) => line === TAKEOVER.answerFirst || line === TAKEOVER.answerOther);
      expect(answers).toEqual(messages.map((_, index) => (index === 0 ? TAKEOVER.answerFirst : TAKEOVER.answerOther)));
      expect(fieldChat.requests.length).toBe(requestsBefore);
    }),
    engineParams("fieldChatTakeover"),
  );
});
