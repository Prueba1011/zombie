import fc from "fast-check";
import { test, expect } from "../fixtures";
import { cameraAlert, clickToStations, expectLines } from "../helpers/camera";
import { BEATS, openPanel, StoryClock, typingMs } from "../helpers/chat";
import { sendAndSettle } from "../helpers/chatFlow";
import { startStory } from "../helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "../helpers/fastcheck";

// Property 10 (scenario 3 of the brief, "the story moves on its own"). Whatever the visitor writes
// while the beats play, the camera reaches stage 2 9 s after the last line of walk appears and
// starts its sequence 12 s after the last line of who appears (the Camera_Alert comes 5 s after
// that). A message of the visitor brings either step to at most 4 s after it, and once the visitor
// has written, each step comes at most 4 s after its last line. The visitor's replies delay the
// lines, so the scenario follows the queue with a small model of its own: one line at a time, in
// the order of arrival, each for 1100 ms plus 40 ms per character. The model reads no state of the
// app.

const REPLY = "copy";
const HURRY_MS = 4000;

/** When a camera step lands: its full time after the last line, shortened by the visitor's messages. */
function hurried(lineEnd: number, ms: number, messageTimes: number[]): number {
  let end = lineEnd + (messageTimes.some((at) => at <= lineEnd) ? Math.min(ms, HURRY_MS) : ms);
  for (const at of messageTimes) if (at > lineEnd && at < end) end = Math.min(end, at + HURRY_MS);
  return end;
}

interface Arrival {
  at: number;
  lines: string[];
  tag: "hello" | "walk" | "who" | "panic" | "reply";
}

/** The times at which the camera should reach stage 2 and stage 4, from the times of the messages. */
function expectedCameraTimes(messageTimes: number[]): { stage2: number; stage4: number } {
  const pending: Arrival[] = [
    { at: 1500, lines: [...BEATS.hello], tag: "hello" },
    { at: 6000, lines: [...BEATS.walk], tag: "walk" },
    ...messageTimes.map((at): Arrival => ({ at, lines: [REPLY], tag: "reply" })),
  ];
  let free = 0;
  let stage2 = -1;
  let stage4 = -1;
  while (pending.length > 0) {
    // At the same instant a beat comes first: its timer ran before the visitor's message was sent.
    pending.sort((a, b) => a.at - b.at || Number(a.tag === "reply") - Number(b.tag === "reply"));
    const next = pending.shift()!;
    let end = Math.max(free, next.at);
    for (const line of next.lines) end += typingMs(line);
    free = end;
    if (next.tag === "walk") {
      stage2 = hurried(end, 9000, messageTimes);
      pending.push({ at: stage2, lines: [...BEATS.who], tag: "who" });
    } else if (next.tag === "who") {
      stage4 = hurried(end, 12_000, messageTimes) + 5000;
    }
  }
  return { stage2, stage4 };
}

test("the camera follows the last lines of walk and who, whatever the visitor writes", async ({ page, fieldChat }) => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);
  fieldChat.respond(REPLY);
  // The messages stay before 30 s, so the Camera_Alert (stage 4, from 33.5 s on) never covers the chat.
  const times = fc.array(fc.integer({ min: 0, max: 30_000 }), { minLength: 0, maxLength: 3 });

  await fc.assert(
    fc.asyncProperty(times, async (unsorted) => {
      const messageTimes = [...unsorted].sort((a, b) => a - b);
      const expected = expectedCameraTimes(messageTimes);

      await startStory(page);
      await clickToStations(page);
      await openPanel(page);
      const clock = new StoryClock(page);

      type Step = { at: number; run: () => Promise<void> };
      const steps: Step[] = messageTimes.map((at, index) => ({
        at,
        run: async () => sendAndSettle(page, fieldChat, `message ${index + 1}`),
      }));
      steps.push(
        { at: expected.stage2 - 1, run: () => expectLines(page, 1) },
        { at: expected.stage2, run: () => expectLines(page, 2) },
        { at: expected.stage4 - 1, run: async () => expect(await cameraAlert(page).count()).toBe(0) },
        { at: expected.stage4, run: async () => expect(await cameraAlert(page).count()).toBe(1) },
      );
      steps.sort((a, b) => a.at - b.at);
      for (const step of steps) {
        await clock.to(step.at);
        await step.run();
      }
    }),
    engineParams("fieldChatCameraFollow"),
  );
});
