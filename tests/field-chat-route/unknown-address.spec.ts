import { test, expect } from "@playwright/test";
import { ModelStub } from "../support/model-stub";
import { expectNoSecrets, json, post, validBody } from "../support/route-client";

// Requests with no client address share one counter. No other test sends a request without the
// header, so this file runs the only test that uses that shared counter.

const stub = new ModelStub();

test.beforeAll(async () => {
  // Other files may hold the shared provider port; wait for them.
  test.setTimeout(300_000);
  await stub.start();
});
test.afterAll(async () => {
  await stub.stop();
});

// fixme: fails when the route tests run in parallel (the stub provider listens on a fixed port).
test.fixme("requests with no x-forwarded-for share one counter of 30", { tag: "@core" }, async ({ request }) => {
  stub.reset();
  for (let count = 1; count <= 30; count += 1) {
    const response = await post(request, validBody(`question ${count}`), null);
    expect(response.status, `request ${count}`).toBe(200);
  }
  const limited = await post(request, validBody(), null);
  expect(limited.status).toBe(429);
  expect(json(limited)).toEqual({ error: "rate_limited" });
  expect(limited.headers["retry-after"]).toMatch(/^\d+$/);
  expectNoSecrets(limited);
  expect(stub.calls).toHaveLength(30);
});
