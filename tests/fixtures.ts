import { test as base, chromium, expect, type Browser, type Page } from "@playwright/test";

/** The fixed reply that the stubbed field chat route returns, so no scenario calls a model. */
export const FIELD_CHAT_STUB_REPLY = "Copy that. I am at the pole now.";

/** Opens the console from a fresh state. `hash` is the part after `#`, for example "/runbook". */
export async function openFresh(page: Page, hash = "/overview"): Promise<void> {
  const clean = hash.replace(/^#/, "");
  await page.goto(`/?fresh#${clean}`);
}

export interface ClockControl {
  /** Install the controlled clock. Call before the first `goto`. */
  install(startAt?: Date | number): Promise<void>;
  runFor(ms: number): Promise<void>;
  fastForward(ms: number): Promise<void>;
}

interface TestFixtures {
  clock: ClockControl;
  openFresh: (hash?: string) => Promise<void>;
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
    await page.route("**/api/field-chat", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ reply: FIELD_CHAT_STUB_REPLY }),
      }),
    );
    // Map tiles come from the network; the markers and chips must not depend on them.
    await page.route(/services\.arcgisonline\.com/, (route) => route.abort());
    await use(page);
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
