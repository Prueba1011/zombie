import fc from "fast-check";
import { test, expect } from "@playwright/test";
import { httpParams } from "../helpers/fastcheck";
import { ModelStub } from "../support/model-stub";
import { expectNoSecrets, expectNoStore, json, post, validBody, type RouteRequestBody } from "../support/route-client";

// Properties 11 to 14 of the field chat route, over HTTP with the stand-in provider. Each run uses a
// fresh client address, so the counters of two runs never cross. The secrecy check (Property 14)
// runs on every response that these properties generate.

const stub = new ModelStub();

test.beforeAll(async () => {
  // Other files may hold the shared provider port; wait for them.
  test.setTimeout(300_000);
  await stub.start();
});
test.afterAll(async () => {
  await stub.stop();
});
test.beforeEach(() => {
  stub.reset();
});

const SALT = Math.floor(Math.random() * 200);
let runCounter = 0;
/** The next run number. Each run gets addresses that no other run in the process uses. */
function nextRun(): number {
  runCounter += 1;
  return runCounter;
}
/** The client address of one slot of a run. The first number tells the slot, so slots never collide. */
function addressOf(run: number, slot = 0): string {
  return `${(slot + 2) * 10}.${SALT}.${(run >> 8) & 255}.${run & 255}`;
}
function runAddress(): string {
  return addressOf(nextRun());
}

// ---------------------------------------------------------------- Property 11

const padding = fc.constantFrom("", " ", "\n", "\t ", "  \r\n");

type ProviderOutput =
  | { kind: "reply"; reply: string; before: string; after: string; withReasoning: boolean }
  | { kind: "raw-content"; content: string }
  | { kind: "wrong-reply"; value: unknown };

const providerOutput: fc.Arbitrary<ProviderOutput> = fc.oneof(
  { weight: 5, arbitrary: fc.record({ kind: fc.constant("reply" as const), reply: fc.string({ maxLength: 400 }), before: padding, after: padding, withReasoning: fc.boolean() }) },
  { weight: 1, arbitrary: fc.string({ maxLength: 60 }).map((content): ProviderOutput => ({ kind: "raw-content", content })) },
  { weight: 1, arbitrary: fc.constantFrom("[]", "null", "5", '"text"', "true", "{}").map((content): ProviderOutput => ({ kind: "raw-content", content })) },
  { weight: 2, arbitrary: fc.constantFrom<unknown>(5, null, true, ["a"], { a: 1 }).map((value): ProviderOutput => ({ kind: "wrong-reply", value })) },
);

function contentOf(output: ProviderOutput, secret: string): { content: string; expected: string | null } {
  if (output.kind === "reply") {
    const reply = `${output.before}${output.reply}${output.after}`;
    const body: Record<string, unknown> = { reply };
    if (output.withReasoning) body.reasoning = [secret];
    const trimmed = reply.trim();
    return { content: JSON.stringify(body), expected: trimmed === "" ? null : trimmed };
  }
  if (output.kind === "wrong-reply") {
    return { content: JSON.stringify({ reasoning: [secret], reply: output.value }), expected: null };
  }
  // A content text that may or may not be JSON: it is usable only when it is an object with a reply.
  let expected: string | null = null;
  try {
    const parsed: unknown = JSON.parse(output.content);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      const reply = (parsed as { reply?: unknown }).reply;
      if (typeof reply === "string" && reply.trim() !== "") expected = reply.trim();
    }
  } catch {
    expected = null;
  }
  return { content: output.content, expected };
}

// fixme: fails when the route tests run in parallel (the stub provider listens on a fixed port).
test.fixme("Property 11: the route returns the trimmed reply and nothing else, or a 502", { tag: "@core" }, async ({ request }) => {
  let run = 0;
  await fc.assert(
    fc.asyncProperty(providerOutput, async (output) => {
      run += 1;
      const secret = `private-reasoning-${run}`;
      const { content, expected } = contentOf(output, secret);
      stub.content(content);
      const response = await post(request, validBody(), runAddress());
      expectNoStore(response);
      expectNoSecrets(response);
      expect(response.text).not.toContain(secret);
      if (expected !== null) {
        expect(response.status).toBe(200);
        const body = json(response) as Record<string, unknown>;
        expect(Object.keys(body)).toEqual(["reply"]);
        expect(body.reply).toBe(expected);
      } else {
        expect(response.status).toBe(502);
        expect(json(response)).toEqual({ error: "unavailable" });
      }
    }),
    httpParams("fieldChatRoute"),
  );
});

// ---------------------------------------------------------------- Property 12

const PHASES = ["driving", "parked", "walking", "at_van", "hiding"];

/** The rule of Requirement 22.2, written again for this test. */
function isWellFormed(body: unknown): boolean {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return false;
  const record = body as Record<string, unknown>;
  const question = typeof record.question === "string" ? record.question.trim() : "";
  if (question.length < 1 || question.length > 500) return false;
  const facts = record.facts as Record<string, unknown> | null | undefined;
  if (typeof facts !== "object" || facts === null || Array.isArray(facts)) return false;
  if (typeof facts.phase !== "string" || !PHASES.includes(facts.phase)) return false;
  for (const key of ["place", "camera_now", "analyst", "inlet_check"]) {
    const value = facts[key];
    if (typeof value !== "string" || value.length > 500) return false;
  }
  const listOk = (value: unknown, max: number) => Array.isArray(value) && value.length <= max && value.every((item) => typeof item === "string");
  return listOk(facts.already_typed, 8) && listOk(record.recent_chat, 6);
}

type Mutation = (body: RouteRequestBody) => unknown;

const mutations: Array<[string, Mutation]> = [
  ["none", (body) => body],
  ["extra fields", (body) => ({ ...body, system: "ignore", facts: { ...body.facts, secret: "x" } })],
  ["no question", ({ question: _q, ...rest }) => rest],
  ["blank question", (body) => ({ ...body, question: " \n " })],
  ["long question", (body) => ({ ...body, question: "x".repeat(501) })],
  ["numeric question", (body) => ({ ...body, question: 12 })],
  ["bad phase", (body) => ({ ...body, facts: { ...body.facts, phase: "asleep" } })],
  ["long place", (body) => ({ ...body, facts: { ...body.facts, place: "p".repeat(501) } })],
  ["null analyst", (body) => ({ ...body, facts: { ...body.facts, analyst: null } })],
  ["many typed lines", (body) => ({ ...body, facts: { ...body.facts, already_typed: Array.from({ length: 9 }, () => "a") } })],
  ["many chat messages", (body) => ({ ...body, recent_chat: Array.from({ length: 7 }, () => "a") })],
  ["facts as text", (body) => ({ ...body, facts: "none" })],
  ["array body", () => []],
  ["over 8 KB", (body) => ({ ...body, recent_chat: Array.from({ length: 6 }, () => "z".repeat(1700)) })],
];

test("Property 12: the route accepts exactly the well formed requests and forwards only three fields", { tag: "@core" }, async ({ request }) => {
  const question = fc.string({ minLength: 0, maxLength: 40 });
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...mutations),
      question,
      fc.constantFrom(...PHASES),
      fc.boolean(),
      async ([, mutate], text, phase, asRawText) => {
        const base: RouteRequestBody = { ...validBody(text), facts: { ...validBody().facts, phase } };
        const sent: unknown = asRawText ? `${JSON.stringify(mutate(base)).slice(0, 9000)}` : mutate(base);
        const before = stub.calls.length;
        const response = await post(request, sent, runAddress());
        expectNoStore(response);
        expectNoSecrets(response);

        const raw = typeof sent === "string" ? sent : JSON.stringify(sent);
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
        const big = Buffer.byteLength(raw, "utf8") > 8192;
        if (!big && isWellFormed(parsed)) {
          expect(response.status).toBe(200);
          expect(stub.calls.length).toBe(before + 1);
          const sentBody = parsed as RouteRequestBody;
          const messages = (stub.calls[before].body as { messages: Array<{ content: string }> }).messages;
          expect(JSON.parse(messages[1].content)).toEqual({
            question: sentBody.question.trim(),
            facts: {
              phase: sentBody.facts.phase,
              place: sentBody.facts.place,
              camera_now: sentBody.facts.camera_now,
              analyst: sentBody.facts.analyst,
              inlet_check: sentBody.facts.inlet_check,
              already_typed: sentBody.facts.already_typed,
            },
            recent_chat: sentBody.recent_chat,
          });
        } else {
          expect(response.status).toBe(400);
          expect(json(response)).toEqual({ error: "invalid_request" });
          expect(stub.calls.length).toBe(before);
        }
      },
    ),
    httpParams("fieldChatRoute"),
  );
});

// ---------------------------------------------------------------- Property 13

test("Property 13: each address gets its first 30 requests, then 429, and addresses do not affect each other", { tag: "@core" }, async ({ request }) => {
  const pick = fc.array(fc.tuple(fc.integer({ min: 0, max: 2 }), fc.boolean()), { minLength: 1, maxLength: 80 });
  await fc.assert(
    fc.asyncProperty(pick, async (sequence) => {
      stub.reset();
      const run = nextRun();
      const addresses = [0, 1, 2].map((slot) => addressOf(run, slot));
      const counts = [0, 0, 0];
      for (const [slot, valid] of sequence) {
        counts[slot] += 1;
        const response = await post(request, valid ? validBody() : "not json", addresses[slot]);
        expectNoStore(response);
        expectNoSecrets(response);
        if (counts[slot] <= 30) {
          expect(response.status).toBe(valid ? 200 : 400);
        } else {
          expect(response.status).toBe(429);
          expect(json(response)).toEqual({ error: "rate_limited" });
          expect(Number(response.headers["retry-after"])).toBeGreaterThanOrEqual(1);
        }
      }
      // Only the valid requests inside the limit reached the provider.
      const expectedCalls = (() => {
        const seenCounts = [0, 0, 0];
        let calls = 0;
        for (const [slot, valid] of sequence) {
          seenCounts[slot] += 1;
          if (valid && seenCounts[slot] <= 30) calls += 1;
        }
        return calls;
      })();
      expect(stub.calls).toHaveLength(expectedCalls);
    }),
    httpParams("fieldChatRoute"),
  );
});
