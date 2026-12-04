import type { Page } from "@playwright/test";
import type { FieldChatStub } from "../fixtures";
import { cameraAlert, clickToStations, pressInletClear } from "./camera";
import { ALL_BEAT_LINES, StoryClock, TAKEOVER, closePanel, luisTexts, openPanel, sendMessage, tick } from "./chat";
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

/** A reply of 493 characters, which takes 20.8 s to type. */
export const LONG_REPLY = "copy that, im still here. ".repeat(19).trim();

/**
 * Keeps Luis typing for well over 90 s, so that the beat `dark` cannot end and he cannot go silent
 * before the 90 s path of the camera. Three long replies are queued with no clock time spent, then
 * the panel closes so that it never covers the camera card. Call it right after the press that
 * starts the sequence, because the open panel covers the visual check buttons.
 */
export async function keepLuisTalking(page: Page, stub: FieldChatStub): Promise<void> {
  await openPanel(page);
  stub.respond(LONG_REPLY);
  for (const text of ["one", "two", "three"]) await sendAndSettle(page, stub, text);
  // The messages are recorded actions, so the ladder may have opened the handoff dialog.
  await dismissHandoff(page);
  await closePanel(page);
}

/**
 * Leads the story to 1 ms before the forced Takeover. The sequence of the camera starts at once
 * (a visual check), and three long replies keep Luis typing for over a minute, so the 90 s path
 * brings stage 5 while Luis still talks. Then one more long reply is queued behind the beat lines,
 * and three requests are held at the route. Returns the clock, whose elapsed time counts from the
 * start of the sequence, and the lines of Luis shown so far.
 */
export async function buildForcedTakeover(page: Page, stub: FieldChatStub): Promise<{ clock: StoryClock; luisBefore: string[] }> {
  await clickToStations(page);
  // The press comes first: the open panel would cover the buttons of the camera card.
  await pressInletClear(page);
  await openPanel(page);
  const clock = new StoryClock(page);

  stub.respond(LONG_REPLY);
  for (const text of ["one", "two", "three"]) await sendAndSettle(page, stub, text);
  await clock.to(80_000);
  await sendAndSettle(page, stub, "four");
  stub.hold();
  for (const text of ["five", "six", "seven"]) await sendAndSettle(page, stub, text);
  await clock.to(89_999);
  await clearBlockers(page);
  return { clock, luisBefore: await luisTexts(page) };
}
