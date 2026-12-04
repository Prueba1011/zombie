import { test as base, chromium, expect, type Browser, type Page, type Route } from "@playwright/test";

/** The fixed reply that the stubbed field chat route returns, so no scenario calls a model. */
export const FIELD_CHAT_STUB_REPLY = "Copy that. I am at the pole now.";

/** Opens the console from a fresh state. `hash` is the part after `#`, for example "/runbook". */
export async function openFresh(page: Page, hash = "/overview"): Promise<void> {
  const clean = hash.replace(/^#/, "");
  // The `load` event also waits for web fonts and images, so wait for the console itself instead.
  await page.goto(`/?fresh#${clean}`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-page-root]").waitFor();
}

/** One request that the stubbed field chat route received. */
export interface FieldChatRequest {
  method: string;
  headers: Record<string, string>;
  /** The parsed JSON body, or the raw text when it was not JSON. */
  body: unknown;
}

/**
 * The handle on the stubbed field chat route. By default every request gets the fixed reply at once.
 * The settings below change what the next requests get. `hold` keeps requests open until `release`.
 */
export interface FieldChatStub {
  /** Every request received so far, in order. */
  readonly requests: FieldChatRequest[];
  /** From now on every request is answered with this reply. */
  respond(reply: string): void;
  /** From now on every request is answered with this status and no reply. */
  fail(status?: number): void;
  /** From now on every request fails at the network level. */
  failNetwork(): void;
  /** From now on requests stay unanswered until `release`. */
  hold(): void;
  /** Answers the oldest held request with this reply, or fails it with "fail". */
  release(result: string): Promise<void>;
  /** The number of requests that are held now. */
  heldCount(): number;
  /** From now on every answer waits this long in real time first. */
  delay(ms: number): void;
}

type StubMode =
  | { kind: "reply"; reply: string }
  | { kind: "status"; status: number }
  | { kind: "network" }
  | { kind: "hold" };

async function answer(route: Route, mode: StubMode): Promise<void> {
  try {
    if (mode.kind === "reply") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: mode.reply }) });
    } else if (mode.kind === "status") {
      await route.fulfill({ status: mode.status, contentType: "application/json", body: JSON.stringify({ error: "unavailable" }) });
    } else {
      await route.abort("failed");
    }
  } catch {
    // The page has gone (a reload or an abort by the client): there is nobody to answer.
  }
}

function createFieldChatStub(): { stub: FieldChatStub; handler: (route: Route) => Promise<void> } {
  let mode: StubMode = { kind: "reply", reply: FIELD_CHAT_STUB_REPLY };
  let delayMs = 0;
  const held: Route[] = [];
  const requests: FieldChatRequest[] = [];

  const stub: FieldChatStub = {
    requests,
    respond(reply) {
      mode = { kind: "reply", reply };
    },
    fail(status = 500) {
      mode = { kind: "status", status };
    },
    failNetwork() {
      mode = { kind: "network" };
    },
    hold() {
      mode = { kind: "hold" };
    },
    async release(result) {
      const route = held.shift();
      if (!route) throw new Error("No request is held.");
      await answer(route, result === "fail" ? { kind: "status", status: 502 } : { kind: "reply", reply: result });
    },
    heldCount: () => held.length,
    delay(ms) {
      delayMs = ms;
    },
  };

  async function handler(route: Route): Promise<void> {
    const request = route.request();
    const raw = request.postData() ?? "";
    let body: unknown = raw;
    try {
      body = JSON.parse(raw);
    } catch {
      // Keep the raw text.
    }
    requests.push({ method: request.method(), headers: request.headers(), body });
    if (mode.kind === "hold") {
      held.push(route);
      return;
    }
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await answer(route, mode);
  }

  return { stub, handler };
}

const stubs = new WeakMap<Page, FieldChatStub>();

export interface ClockControl {
  /** Install the controlled clock. Call before the first `goto`. */
  install(startAt?: Date | number): Promise<void>;
  runFor(ms: number): Promise<void>;
  fastForward(ms: number): Promise<void>;
}

interface TestFixtures {
  clock: ClockControl;
  openFresh: (hash?: string) => Promise<void>;
  /** The handle on the stubbed field chat route of this page. */
  fieldChat: FieldChatStub;
}

async function launchBrowser(): Promise<Browser> {
  const args = ["--mute-audio"];
  try {
    return await chromium.launch({ channel: "msedge", args });
  } catch {
    // Microsoft Edge is unavailable: fall back to Chrome. The bundled Chromium has no H.264
    // decoder, so it is never used. If Chrome also fails, its error is the one that surfaces.
    return await chromium.launch({ channel: "chrome", args });
  }
}

export const test = base.extend<TestFixtures, { browser: Browser }>({
  browser: [
    async ({}, use) => {
      const browser = await launchBrowser();
      await use(browser);
      await browser.close();
    },
    { scope: "worker", timeout: 120_000 },
  ],

  page: async ({ page }, use) => {
    // No scenario calls a model.
    const { stub, handler } = createFieldChatStub();
    stubs.set(page, stub);
    await page.route("**/api/field-chat", handler);
    // Map tiles come from the network; the markers and chips must not depend on them.
    await page.route(/services\.arcgisonline\.com/, (route) => route.abort());
    await use(page);
  },

  fieldChat: async ({ page }, use) => {
    await use(stubs.get(page)!);
  },

  clock: async ({ page }, use) => {
    await use({
      install: (startAt) => page.clock.install(startAt === undefined ? undefined : { time: startAt }),
      runFor: (ms) => page.clock.runFor(ms),
      fastForward: (ms) => page.clock.fastForward(ms),
    });
  },

  openFresh: async ({ page }, use) => {
    await use((hash) => openFresh(page, hash));
  },
});

export { expect };
