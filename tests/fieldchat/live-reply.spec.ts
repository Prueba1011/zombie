import { test, expect } from "../fixtures";
import { clickToStations, visit } from "../helpers/camera";
import { BEATS, luisTexts, openPanel, readLog, StoryClock, tick, typingMs, typingShown } from "../helpers/chat";
import { buildForcedTakeover, sendAndSettle } from "../helpers/chatFlow";
import { readActivity, startStory } from "../helpers/engine";

// Scenario 7. The live reply path with the route stubbed: the message in the log, the AST row, runbook
// step 5, the request as the route receives it, the reply typed with its delay, and the fallback after
// a failure, a 429, a network failure and a request that is still held after 20 s.

const PLACE = "S6 site, Central Ave warehouses, west Fresno; the van is parked by the lot entrance";
const ANALYST = "remote analyst on DataOps session S-0013";

interface RequestBody {
  question: string;
  facts: {
    phase: string;
    place: string;
    camera_now: string;
    analyst: string;
    inlet_check: string;
    already_typed: string[];
  };
  recent_chat: string[];
}

const bodyOf = (request: { body: unknown }): RequestBody => request.body as RequestBody;

test("a message shows in the log, is logged as AST, completes step 5 and gets a typed reply", async ({ page, fieldChat }) => {
  await startStory(page);
  fieldChat.respond("copy that. im at the van");
  await openPanel(page);
  await sendAndSettle(page, fieldChat, "  Is the inlet clear?  ");

  // The message is in the log at once, trimmed, signed "You".
  const log = await readLog(page);
  expect(log).toHaveLength(1);
  expect(log[0]).toMatchObject({ sender: "visitor", text: "Is the inlet clear?" });
  expect(log[0].meta).toMatch(/^You · \d\d:\d\d$/);

  // The Activity log holds one AST row for station WV-03.
  const ast = (await readActivity(page)).filter((row) => row.code === "AST" && row.session === "S-0013");
  expect(ast).toHaveLength(1);
  expect(ast[0].detail).toContain("WV-03");

  // Runbook step 5 is done.
  await visit(page, "#/runbook");
  await expect(page.locator('[data-step="5"]')).toHaveAttribute("data-done", "true");

  // The request: JSON, the trimmed question, the six facts and an empty history.
  expect(fieldChat.requests).toHaveLength(1);
  const [request] = fieldChat.requests;
  expect(request.method).toBe("POST");
  expect(request.headers["content-type"]).toContain("application/json");
  expect(bodyOf(request)).toEqual({
    question: "Is the inlet clear?",
    facts: {
      phase: "driving",
      place: PLACE,
      camera_now: "a figure behind the fence",
      analyst: ANALYST,
      inlet_check: "not done",
      already_typed: [],
    },
    recent_chat: [],
  });

  // The reply is typed with its delay.
  const reply = "copy that. im at the van";
  await expect.poll(() => typingShown(page)).toBe(true);
  expect(await luisTexts(page)).toEqual([]);
  await tick(page, typingMs(reply) - 1);
  expect(await luisTexts(page)).toEqual([]);
  await tick(page, 1);
  expect(await luisTexts(page)).toEqual([reply]);

  // The next question carries the chat so far, in the form "Name: text".
  await sendAndSettle(page, fieldChat, "and the station?");
  expect(bodyOf(fieldChat.requests[1])).toMatchObject({
    question: "and the station?",
    facts: { already_typed: [reply] },
    recent_chat: ["You: Is the inlet clear?", `Luis Ortega: ${reply}`],
  });
});

test("the facts follow the camera and the lines of Luis that were typed", async ({ page, fieldChat }) => {
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);

  // 7 s after the visit: stage 1 has released the beat walk, so Luis is "walking" while the
  // last hello line is still being typed.
  await clock.to(7000);
  await sendAndSettle(page, fieldChat, "what do you see");
  expect(bodyOf(fieldChat.requests[0])).toMatchObject({
    facts: {
      phase: "walking",
      camera_now: "a figure at the pole covering the sensor inlet",
      already_typed: [BEATS.hello[0], BEATS.hello[1]],
    },
    recent_chat: [`Luis Ortega: ${BEATS.hello[0]}`, `Luis Ortega: ${BEATS.hello[1]}`],
  });
});

test("at the van the request names the phase, the face at the lens and the last eight lines", async ({ page, fieldChat }) => {
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  await new StoryClock(page).to(35_000);
  await sendAndSettle(page, fieldChat, "is he still there");

  const lines = [...BEATS.hello, ...BEATS.walk, ...BEATS.who];
  expect(bodyOf(fieldChat.requests[0])).toMatchObject({
    facts: { phase: "at_van", camera_now: "a face right at the lens", already_typed: lines.slice(-8) },
    recent_chat: lines.slice(-6).map((text) => `Luis Ortega: ${text}`),
  });
});

test("a failed request, a 429 and a network failure each get the fallback reply of the phase", async ({ page, fieldChat }) => {
  await startStory(page);
  await openPanel(page);
  const fallback = "on my way, like 5 min out";

  const cases: Array<() => void> = [() => fieldChat.fail(500), () => fieldChat.fail(429), () => fieldChat.failNetwork()];
  for (const [index, arrange] of cases.entries()) {
    arrange();
    await sendAndSettle(page, fieldChat, `question ${index + 1}`);
    await expect.poll(() => typingShown(page)).toBe(true);
    await tick(page, typingMs(fallback) - 1);
    expect((await luisTexts(page)).filter((text) => text === fallback)).toHaveLength(index);
    await tick(page, 1);
    expect((await luisTexts(page)).filter((text) => text === fallback)).toHaveLength(index + 1);
  }
});

test("a request that is still open after 20 s gets the fallback, and a late answer adds nothing", async ({ page, fieldChat }) => {
  await startStory(page);
  await openPanel(page);
  fieldChat.hold();
  await sendAndSettle(page, fieldChat, "anyone there?");
  expect(fieldChat.heldCount()).toBe(1);

  await tick(page, 19_999);
  expect(await typingShown(page)).toBe(false);
  expect(await luisTexts(page)).toEqual([]);
  await tick(page, 1);
  // The Client_Timeout ended: the fallback joins the queue and is typed.
  expect(await typingShown(page)).toBe(true);
  const fallback = "on my way, like 5 min out";
  await tick(page, typingMs(fallback));
  expect(await luisTexts(page)).toEqual([fallback]);

  // The route answers late: nothing is added.
  await fieldChat.release("too late");
  await page.waitForTimeout(150);
  await tick(page, 10_000);
  expect(await luisTexts(page)).toEqual([fallback]);
});

// Scenario 17 and Property 6. One request is held and another reply is queued when the Takeover is
// reached (the 90 s path brings stage 5 while Luis still types a long queue).
test("replies that are pending or queued at the Takeover vanish and only the Takeover lines follow", async ({ page, fieldChat }) => {
  test.setTimeout(180_000);
  await startStory(page);
  const { clock, luisBefore } = await buildForcedTakeover(page, fieldChat);
  expect(fieldChat.heldCount()).toBe(3);
  expect(fieldChat.requests).toHaveLength(7);
  // Luis is typing a line right before the Takeover.
  expect(await typingShown(page)).toBe(true);

  await clock.to(90_000);
  expect(await luisTexts(page)).toEqual([...luisBefore, "I did it."]);
  expect(await typingShown(page)).toBe(false);

  // A held request is answered, another fails, the third waits past its 20 s: nothing is added.
  await fieldChat.release("late reply");
  await fieldChat.release("fail");
  await page.waitForTimeout(200);
  await clock.to(92_500);
  expect(await luisTexts(page)).toEqual([...luisBefore, "I did it.", "Check the sensors."]);
  expect(await typingShown(page)).toBe(false);
  await clock.to(125_000);
  expect(await luisTexts(page)).toEqual([...luisBefore, "I did it.", "Check the sensors."]);
  expect(await typingShown(page)).toBe(false);
  expect(fieldChat.requests).toHaveLength(7);
});
