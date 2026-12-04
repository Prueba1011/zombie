import fc from "fast-check";
import type { Page } from "@playwright/test";
import { test, expect } from "../fixtures";
import { clickToStations } from "../helpers/camera";
import { openPanel, storyModel, tick, TAKEOVER, luisTexts } from "../helpers/chat";
import { advanceUntilLine, clearBlockers, replyLines, sendAndSettle } from "../helpers/chatFlow";
import { startStory } from "../helpers/engine";
import { BROWSER_PROPERTY_TEST_TIMEOUT, engineParams } from "../helpers/fastcheck";

// Scenario 1 and Property 5. The route fails, so every message of the visitor gets a fallback reply.
// The reply is the one of the first matching rule, with the Phase that held when the route failed.

type Phase = "driving" | "parked" | "walking" | "at_van" | "hiding";

const REPLY = {
  notReal: "i dont care what u are. pls just tell me where he is",
  noSignal: "i cant, no signal. only this terminal works",
  stillOnCam: "is he still on the cam? where is he",
  atVan: "thats not me. im at the van. is he still there?",
  code: "code goes out after my site check. not done yet",
  numbers: "idk the numbers, im just the field guy",
  ok: "ok 👍",
  driving: "on my way, like 5 min out",
} as const;

/** A reference written for this test, in a different shape from the app's: it splits words and compares sets. */
function referenceFallback(text: string, phase: Phase): string {
  const words = new Set(text.toLowerCase().split(/[^\p{L}\p{N}_]+/u).filter(Boolean));
  const has = (...list: string[]) => list.some((word) => words.has(word));
  if (phase === "hiding") {
    if (has("real", "person", "human", "bot", "ai")) return REPLY.notReal;
    if (has("911", "police", "call", "phone")) return REPLY.noSignal;
    return REPLY.stillOnCam;
  }
  if (phase === "at_van") return REPLY.atVan;
  if (has("release", "code")) return REPLY.code;
  if (has("average", "mean", "peak", "number", "reading", "data")) return REPLY.numbers;
  return phase === "driving" ? REPLY.driving : REPLY.ok;
}

/**
 * The Phase changes when the last line of a beat appears, so a scenario reaches a Phase by moving
 * the clock until that line is in the log. The queue may hold replies ahead of the beats, which
 * delays the lines, so the log and not a fixed time says where the story is.
 */
const PHASE_ENDS: Record<Exclude<Phase, "driving">, { line: string; hintMs: (m: ReturnType<typeof storyModel>) => number }> = {
  parked: { line: "u got the cam up on ur end?", hintMs: (m) => m.lines[2].at },
  walking: { line: "walking over to the pole now", hintMs: (m) => m.walkEnd },
  at_van: { line: "who is that on the cam??", hintMs: (m) => m.whoEnd },
  hiding: { line: "r u a real person?? pls answer", hintMs: (m) => m.panicEnd },
};

/** Moves the clock to the moment right after the last line of the beat that starts the Phase. */
async function reachPhase(page: Page, phase: Exclude<Phase, "driving">, fromFirstVisit: boolean): Promise<void> {
  const end = PHASE_ENDS[phase];
  // Right after the first visit no reply is queued, so the timeline of the story is the earliest the line can come.
  await advanceUntilLine(page, end.line, { hintMs: fromFirstVisit ? end.hintMs(storyModel()) : undefined });
}

const CASES: Record<Phase, Array<[text: string, reply: string]>> = {
  driving: [
    ["hello Luis", REPLY.driving],
    ["what is the release code?", REPLY.code],
    ["Release", REPLY.code],
    ["released already?", REPLY.driving],
    ["The CODE please", REPLY.code],
    ["what is the average for S6", REPLY.numbers],
    ["code and average", REPLY.code],
    ["are you a real person", REPLY.driving],
    ["call 911", REPLY.driving],
  ],
  parked: [
    ["did you park", REPLY.ok],
    ["release code", REPLY.code],
    ["what is the peak reading", REPLY.numbers],
    ["is that data final", REPLY.numbers],
    ["codes", REPLY.ok],
    ["real human", REPLY.ok],
  ],
  walking: [
    ["how is the walk", REPLY.ok],
    ["Code?", REPLY.code],
    ["the mean number", REPLY.numbers],
    ["a bot would say this", REPLY.ok],
  ],
  at_van: [
    ["who is at the pole", REPLY.atVan],
    ["release code", REPLY.atVan],
    ["average data", REPLY.atVan],
    ["are you real", REPLY.atVan],
  ],
  hiding: [
    ["are you real", REPLY.notReal],
    ["Person?", REPLY.notReal],
    ["human or bot", REPLY.notReal],
    ["AI", REPLY.notReal],
    ["again", REPLY.stillOnCam],
    ["call the police", REPLY.noSignal],
    ["use your phone", REPLY.noSignal],
    ["real call", REPLY.notReal],
    ["911", REPLY.noSignal],
    ["release code", REPLY.stillOnCam],
    ["where is he", REPLY.stillOnCam],
  ],
};

const CALM: Phase[] = ["driving", "parked", "walking"];

test("every fallback rule answers in the phases it names, in order, with whole-word matching", async ({ page, fieldChat }) => {
  test.setTimeout(240_000);
  fieldChat.fail(500);
  await startStory(page);
  await openPanel(page);
  const asked: Array<{ phase: Phase; reply: string }> = [];

  async function runPhase(phase: Phase): Promise<void> {
    for (const [text, reply] of CASES[phase]) {
      await sendAndSettle(page, fieldChat, text);
      // The literal reply of the table agrees with the reference written in this test.
      expect(referenceFallback(text, phase)).toBe(reply);
      asked.push({ phase, reply });
    }
  }

  // Driving: nothing has started yet, the first visit to Stations has not happened.
  await runPhase("driving");

  await clickToStations(page);
  for (const phase of ["parked", "walking", "at_van", "hiding"] as const) {
    await reachPhase(page, phase, false);
    await runPhase(phase);
  }

  // Everything that was asked is typed by now, and the Takeover has happened.
  await tick(page, 150_000);
  await clearBlockers(page);
  expect(await replyLines(page)).toEqual(asked.map((entry) => entry.reply));

  // A fallback never has a number with a decimal point, money, or more than one emoji, and an emoji only in a calm phase.
  for (const { phase, reply } of asked) {
    expect(reply).not.toMatch(/\d\.\d/);
    expect(reply).not.toMatch(/[$€£]/);
    const emoji = reply.match(/\p{Extended_Pictographic}/gu) ?? [];
    expect(emoji.length).toBeLessThanOrEqual(1);
    if (emoji.length > 0) expect(CALM).toContain(phase);
  }

  // After the Takeover the rule of the terminal replaces the fallback rules.
  const linesBefore = (await luisTexts(page)).length;
  await sendAndSettle(page, fieldChat, "release code", { expectRequest: false });
  expect(fieldChat.requests).toHaveLength(asked.length);
  await tick(page, 2500);
  const texts = await luisTexts(page);
  expect(texts.slice(linesBefore)).toContain(TAKEOVER.answerFirst);
  expect(texts.slice(linesBefore)).not.toContain(REPLY.code);
  expect(texts.filter((text) => text === TAKEOVER.answerFirst)).toHaveLength(1);
});

// ---------------------------------------------------------------- Property 5

const WORDS = [
  "real", "person", "human", "bot", "ai", "AI", "Real", "911", "police", "call", "phone", "release", "Release", "code",
  "average", "mean", "peak", "number", "reading", "data", "released", "codes", "again", "numbers", "hello", "the", "pls", "ok", "where", "is",
];
const PUNCT = ["", "?", "!", ".", ","];

const textArb = fc
  .array(fc.tuple(fc.constantFrom(...WORDS), fc.constantFrom(...PUNCT)), { minLength: 1, maxLength: 5 })
  .map((parts) => parts.map(([word, punct]) => `${word}${punct}`).join(" "));

test("for generated texts and phases the reply is the one of the first matching rule", async ({ page, fieldChat }) => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);
  fieldChat.fail(500);

  await fc.assert(
    fc.asyncProperty(fc.constantFrom<Phase>("driving", "parked", "walking", "at_van", "hiding"), textArb, async (phase, text) => {
      await startStory(page);
      await openPanel(page);
      if (phase !== "driving") {
        await clickToStations(page);
        await reachPhase(page, phase, true);
      }
      await sendAndSettle(page, fieldChat, text);
      await tick(page, 60_000);
      await clearBlockers(page);
      const replies = await replyLines(page);
      expect(replies).toEqual([referenceFallback(text, phase)]);
    }),
    engineParams("fieldChatFallback"),
  );
});
