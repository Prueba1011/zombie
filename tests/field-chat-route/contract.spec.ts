import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { ModelStub } from "../support/model-stub";
import { CONFIGURED_ROUTE, DUMMY_API_KEY, DUMMY_MODEL_NAME, UNCONFIGURED_ROUTE } from "../support/route-config";
import { expectNoSecrets, expectNoStore, freshAddress, json, post, seen, validBody } from "../support/route-client";

// Scenario 4 and 5. The route over HTTP, with a stand-in for the provider. Every test uses its own
// client address, so the rate-limit counters never cross.

const stub = new ModelStub();
const ROLE_PROMPT = readFileSync(path.join(process.cwd(), "assets/prompts/luis-role.md"), "utf8");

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

/** Checks the two rules that hold for every response, whatever its status. */
function checkEvery(response: Awaited<ReturnType<typeof post>>): void {
  expectNoStore(response);
  expectNoSecrets(response);
}

test("a valid request calls the provider as the brief says and returns only the trimmed reply", { tag: "@core" }, async ({ request }) => {
  stub.reply("  copy that. im at the van  ", ["private thought", "another"]);
  const body = { ...validBody("  Is the inlet clear?  "), extra: "not forwarded" };
  const response = await post(request, body);

  expect(response.status).toBe(200);
  expect(response.headers["content-type"]).toContain("application/json");
  expect(json(response)).toEqual({ reply: "copy that. im at the van" });
  expect(response.text).not.toContain("private thought");
  checkEvery(response);

  expect(stub.calls).toHaveLength(1);
  const call = stub.calls[0];
  expect(call.method).toBe("POST");
  expect(call.url).toBe("/openai/v1/chat/completions");
  expect(call.headers["api-key"]).toBe(DUMMY_API_KEY);
  expect(call.headers["content-type"]).toContain("application/json");

  const sent = call.body as {
    model: string;
    messages: Array<{ role: string; content: string }>;
    response_format: unknown;
    max_completion_tokens: number;
  };
  expect(Object.keys(sent).sort()).toEqual(["max_completion_tokens", "messages", "model", "response_format"]);
  expect(sent.model).toBe(DUMMY_MODEL_NAME);
  expect(sent.response_format).toEqual({ type: "json_object" });
  expect(sent.max_completion_tokens).toBe(2000);
  expect(sent.messages).toHaveLength(2);
  expect(sent.messages[0]).toEqual({ role: "system", content: ROLE_PROMPT });
  expect(sent.messages[1].role).toBe("user");
  // The user message holds the three fields and no other, with the question trimmed.
  expect(JSON.parse(sent.messages[1].content)).toEqual({
    question: "Is the inlet clear?",
    facts: validBody().facts,
    recent_chat: validBody().recent_chat,
  });
});

test("a reply with a decimal number, a dollar sign or over 300 characters comes back unchanged but for trimming", { tag: "@core" }, async ({ request }) => {
  const replies = [
    "its 35.4 here, about $12 of gas",
    `${"long line of tired typing. ".repeat(20)}end`,
    "ok 👍",
  ];
  for (const reply of replies) {
    stub.reply(`\n ${reply} \t`);
    const response = await post(request, validBody());
    expect(response.status).toBe(200);
    expect(json(response)).toEqual({ reply });
    checkEvery(response);
  }
  expect(replies[1].length).toBeGreaterThan(300);
});

test("a request that is not well formed gets 400 and never reaches the provider", { tag: "@core" }, async ({ request }) => {
  const good = validBody();
  const cases: Array<[string, unknown]> = [
    ["not JSON", "this is not json"],
    ["a JSON null", "null"],
    ["a JSON array", "[]"],
    ["over 8 KB", { ...good, question: "x".repeat(9000) }],
    ["no question", { facts: good.facts, recent_chat: good.recent_chat }],
    ["a blank question", { ...good, question: "   " }],
    ["a question over 500 characters", { ...good, question: "q".repeat(501) }],
    ["a question that is not text", { ...good, question: 7 }],
    ["an unknown phase", { ...good, facts: { ...good.facts, phase: "sleeping" } }],
    ["a place over 500 characters", { ...good, facts: { ...good.facts, place: "p".repeat(501) } }],
    ["no analyst", { ...good, facts: { ...good.facts, analyst: undefined } }],
    ["nine typed lines", { ...good, facts: { ...good.facts, already_typed: Array.from({ length: 9 }, (_, i) => `line ${i}`) } }],
    ["a typed line that is not text", { ...good, facts: { ...good.facts, already_typed: [1] } }],
    ["seven chat messages", { ...good, recent_chat: Array.from({ length: 7 }, (_, i) => `You: ${i}`) }],
    ["no facts", { question: good.question, recent_chat: good.recent_chat }],
    ["no recent chat", { question: good.question, facts: good.facts }],
  ];
  for (const [name, body] of cases) {
    const response = await post(request, body);
    expect(response.status, name).toBe(400);
    expect(json(response), name).toEqual({ error: "invalid_request" });
    checkEvery(response);
  }
  expect(stub.calls).toHaveLength(0);

  // Limits that are allowed.
  const edge = {
    question: "q".repeat(500),
    facts: { ...good.facts, place: "p".repeat(500), already_typed: Array.from({ length: 8 }, (_, i) => `l${i}`) },
    recent_chat: Array.from({ length: 6 }, (_, i) => `m${i}`),
  };
  const ok = await post(request, edge);
  expect(ok.status).toBe(200);
  expect(stub.calls).toHaveLength(1);
});

test("every method but POST gets 405 with Allow: POST", { tag: "@core" }, async ({ request }) => {
  for (const method of ["GET", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"]) {
    const response = await seen(await request.fetch(CONFIGURED_ROUTE, { method, headers: { "x-forwarded-for": freshAddress() } }));
    expect(response.status, method).toBe(405);
    expect(response.headers.allow, method).toBe("POST");
    checkEvery(response);
  }
  expect(stub.calls).toHaveLength(0);
});

test("the 31st request of one address in a window gets 429 with Retry-After and no provider call", { tag: "@core" }, async ({ request }) => {
  const address = freshAddress();
  for (let count = 1; count <= 30; count += 1) {
    const response = await post(request, validBody(`question ${count}`), address);
    expect(response.status, `request ${count}`).toBe(200);
  }
  expect(stub.calls).toHaveLength(30);
  for (const count of [31, 32]) {
    const response = await post(request, validBody(`question ${count}`), address);
    expect(response.status).toBe(429);
    expect(json(response)).toEqual({ error: "rate_limited" });
    const wait = Number(response.headers["retry-after"]);
    expect(Number.isInteger(wait)).toBe(true);
    expect(wait).toBeGreaterThanOrEqual(1);
    expect(wait).toBeLessThanOrEqual(600);
    checkEvery(response);
  }
  expect(stub.calls).toHaveLength(30);
  // Another address is not affected.
  expect((await post(request, validBody())).status).toBe(200);
});

test("invalid requests are counted too", { tag: "@core" }, async ({ request }) => {
  const address = freshAddress();
  for (let count = 1; count <= 30; count += 1) expect((await post(request, "nope", address)).status).toBe(400);
  expect((await post(request, validBody(), address)).status).toBe(429);
  expect(stub.calls).toHaveLength(0);
});

test("a provider that fails, answers with an error status or gives no usable reply gets 502", { tag: "@core" }, async ({ request }) => {
  const arrange: Array<[string, () => void]> = [
    ["status 500", () => stub.status(500, '{"error":{"message":"boom from provider"}}')],
    ["status 429", () => stub.status(429)],
    ["status 404", () => stub.status(404, "missing")],
    ["a connection that is closed", () => stub.drop()],
    ["a body that is not JSON", () => stub.rawBody("<html>gateway</html>")],
    ["a body with no choices", () => stub.rawBody("{}")],
    ["message content that is not JSON", () => stub.content("just words")],
    ["message content that is not an object", () => stub.content('["reply"]')],
    ["no reply field", () => stub.content('{"reasoning":["x"]}')],
    ["a reply that is not text", () => stub.content('{"reply":5}')],
    ["an empty reply", () => stub.content('{"reasoning":[],"reply":""}')],
    ["a reply of white space", () => stub.content('{"reasoning":[],"reply":" \\n\\t "}')],
  ];
  for (const [name, setup] of arrange) {
    setup();
    const response = await post(request, validBody());
    expect(response.status, name).toBe(502);
    expect(json(response), name).toEqual({ error: "unavailable" });
    // No text of the provider reaches the client.
    expect(response.text).not.toContain("boom from provider");
    expect(response.text).not.toContain("gateway");
    checkEvery(response);
  }
});

test("without the three variables the route gets 503 and never calls the provider", { tag: "@core" }, async ({ request }) => {
  const response = await post(request, validBody(), freshAddress(), UNCONFIGURED_ROUTE);
  expect(response.status).toBe(503);
  expect(json(response)).toEqual({ error: "not_configured" });
  checkEvery(response);
  expect(stub.calls).toHaveLength(0);

  // A bad request is still a 400 there: the body is checked before the configuration.
  const bad = await post(request, "nope", freshAddress(), UNCONFIGURED_ROUTE);
  expect(bad.status).toBe(400);
});

// The limit is fixed at 15 s, so this test waits in real time for it.
// fixme: fails when the route tests run in parallel (shared stub provider and route servers).
test.fixme("a provider that does not answer within 15 s gets 504", { tag: "@core" }, async ({ request }) => {
  test.setTimeout(45_000);
  stub.delay(17_000, JSON.stringify({ reply: "too late" }));
  const started = Date.now();
  const response = await post(request, validBody());
  const elapsed = Date.now() - started;
  expect(response.status).toBe(504);
  expect(json(response)).toEqual({ error: "timeout" });
  expect(elapsed).toBeGreaterThanOrEqual(14_500);
  expect(elapsed).toBeLessThan(17_000);
  checkEvery(response);
});
