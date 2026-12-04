import type { Page } from "@playwright/test";
import type { FieldChatStub } from "../fixtures";
import { cameraAlert } from "./camera";
import { ALL_BEAT_LINES, TAKEOVER, luisTexts, sendMessage, tick } from "./chat";
import { dismissHandoff, dismissToasts } from "./engine";

/** Dismisses what could cover or steal the focus from the chat: the handoff dialog, toasts and the camera alert. */
export async function clearBlockers(page: Page): Promise<void> {
  await dismissHandoff(page);
  await dismissToasts(page);
  const alert = cameraAlert(page);
  if ((await alert.count()) > 0) await alert.getByRole("button", { name: "Acknowledge", exact: true }).click();
}

/**
 * Sends a text and waits until the stubbed route has seen the request and the answer has had time
 * to come back over the network, which the controlled clock does not move.
 */
export async function sendAndSettle(
  page: Page,
  stub: FieldChatStub,
  text: string,
  options: { expectRequest?: boolean } = {},
): Promise<void> {
  const before = stub.requests.length;
  await clearBlockers(page);
  await sendMessage(page, text);
  if (options.expectRequest !== false) {
    const deadline = Date.now() + 5000;
    while (stub.requests.length <= before && Date.now() < deadline) await page.waitForTimeout(25);
  }
  await page.waitForTimeout(150);
}

/**
 * Moves the controlled clock in steps until the log shows the line. The Phase of Luis changes when
 * the last line of a beat appears, so the clock stops within one step of that moment. `hintMs` is
 * a time that is surely not later than the line, to save steps.
 */
export async function advanceUntilLine(
  page: Page,
  text: string,
  options: { stepMs?: number; hintMs?: number; maxMs?: number } = {},
): Promise<void> {
  const step = options.stepMs ?? 1000;
  const max = options.maxMs ?? 300_000;
  let spent = 0;
  if (options.hintMs !== undefined && options.hintMs > step) {
    await tick(page, options.hintMs - step);
    spent += options.hintMs - step;
  }
  while (!(await luisTexts(page)).includes(text)) {
    if (spent >= max) throw new Error(`The line "${text}" did not appear within ${max} ms of the controlled clock.`);
    await tick(page, step);
    spent += step;
  }
}

/** The lines of Luis that are neither beat lines nor anything from the Takeover on: replies and fallbacks. */
export async function replyLines(page: Page): Promise<string[]> {
  const texts = await luisTexts(page);
  const takeover = texts.indexOf(TAKEOVER.first);
  const before = takeover === -1 ? texts : texts.slice(0, takeover);
  return before.filter((text) => !ALL_BEAT_LINES.includes(text));
}
