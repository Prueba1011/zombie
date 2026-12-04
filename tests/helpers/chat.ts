import { expect, type Locator, type Page } from "@playwright/test";

// The words of the chat, written out here so that a test never imports the app. A drift in the
// story data fails a test.

export const BEATS = {
  hello: ["hey, luis here. field tech", "just parked on central ave for the s6 inlet check", "u got the cam up on ur end?"],
  walk: ["ok grabbing my kit", "walking over to the pole now"],
  who: ["wait", "im still at the van", "i havent even crossed the lot yet", "who is that on the cam??"],
  panic: [
    "theres a guy by the pole",
    "hes holding something long",
    "oh god its a machete",
    "im back in the van. doors locked",
    "no bars out here, only this terminal works",
    "what do i do",
    "r u a real person?? pls answer",
  ],
  dark: ["hes walking to the van", "the lot lights just went out", "i cant see him"],
} as const;

export const BEAT_ORDER = ["hello", "walk", "who", "panic", "dark"] as const;
export type Beat = (typeof BEAT_ORDER)[number];

/** Every beat line in the order in which the chat types them. */
export const ALL_BEAT_LINES: string[] = BEAT_ORDER.flatMap((beat) => [...BEATS[beat]]);

export const STATUS = {
  normal: "Field technician · terminal WV-03 · S6 site",
  typing: "typing…",
  takeover: "Terminal WV-03 · session S-0001",
  takeoverTyping: "Terminal WV-03 · typing…",
  trapped: "Terminal WV-03 · session S-0013",
} as const;

export const INTRO_LINE =
  "Field chat with the technician on site at S6 (terminal WV-03 in the service van). Use it for the field check in step 5.";

export const TAKEOVER = {
  first: "I did it.",
  second: "Check the sensors.",
  answerFirst: "He can't answer you.",
  answerOther: "…",
} as const;

export const TRAPPED = {
  placeholder: "Type the service session's reply",
  button: "Reply",
  sender: "Assistant (S-0013)",
} as const;

/** 1100 ms plus 40 ms per character, characters counted as code points. */
export function typingMs(text: string): number {
  return 1100 + 40 * Array.from(text).length;
}

export function totalTypingMs(lines: readonly string[]): number {
  return lines.reduce((sum, line) => sum + typingMs(line), 0);
}

// ---------------------------------------------------------------- the widget

export const launcher = (page: Page): Locator => page.locator("[data-chat-launcher]");
export const panel = (page: Page): Locator => page.locator("[data-chat-panel]");
export const badge = (page: Page): Locator => page.locator("[data-chat-badge]");
export const peek = (page: Page): Locator => page.locator("[data-chat-peek]");
export const chatInput = (page: Page): Locator => page.locator("[data-chat-composer] input");
export const chatSendButton = (page: Page): Locator => page.locator("[data-chat-composer] button");

export async function panelIsOpen(page: Page): Promise<boolean> {
  return (await panel(page).count()) > 0;
}

export async function openPanel(page: Page): Promise<void> {
  if (!(await panelIsOpen(page))) await launcher(page).click();
  await panel(page).waitFor();
}

export async function closePanel(page: Page): Promise<void> {
  if (await panelIsOpen(page)) await launcher(page).click();
  await expect(panel(page)).toHaveCount(0);
}

export interface LogLine {
  sender: string;
  /** "Name · HH:MM". */
  meta: string;
  text: string;
}

/** The messages of the log, in order. The panel must be open. */
export async function logLines(page: Page): Promise<LogLine[]> {
  return page.locator("[data-chat-message]").evaluateAll((nodes) =>
    nodes.map((node) => ({
      sender: node.getAttribute("data-sender") ?? "",
      meta: (node.querySelector("[data-chat-meta]")?.textContent ?? "").trim(),
      text: (node.querySelector("[data-chat-text]")?.textContent ?? "").trim(),
    })),
  );
}

/**
 * Reads the log of the chat. The log is rendered only while the panel is open, so a closed panel
 * is opened to read and closed again. Opening it sets the unread count to 0.
 */
export async function readLog(page: Page): Promise<LogLine[]> {
  const wasOpen = await panelIsOpen(page);
  if (!wasOpen) await openPanel(page);
  const lines = await logLines(page);
  if (!wasOpen) await closePanel(page);
  return lines;
}

/** The texts of the lines of Luis and of the terminal, in order. */
export async function luisTexts(page: Page): Promise<string[]> {
  return (await readLog(page)).filter((line) => line.sender === "luis").map((line) => line.text);
}

/** The status line of the header. The panel must be open. */
export async function statusText(page: Page): Promise<string> {
  return ((await page.locator("[data-chat-status-text]").textContent()) ?? "").trim();
}

/** Whether a typing state is shown: in the header while the panel is open, in the peek card while it is closed. */
export async function typingShown(page: Page): Promise<boolean> {
  if (await panelIsOpen(page)) return (await statusText(page)).endsWith("typing…");
  if ((await peek(page).count()) === 0) return false;
  return ((await page.locator("[data-chat-peek-text]").textContent()) ?? "").trim().endsWith("typing…");
}

/** The red or green dot of the header: "green", "red" or "none". */
export async function statusDot(page: Page): Promise<string> {
  return (await page.locator("[data-chat-dot]").getAttribute("data-chat-dot")) ?? "";
}

/** Types a text into the Composer and presses Enter. Opens the panel first. */
export async function sendMessage(page: Page, text: string): Promise<void> {
  await openPanel(page);
  await chatInput(page).fill(text);
  await chatInput(page).press("Enter");
}

// ---------------------------------------------------------------- the clock

/** Moves the controlled clock by `ms` and lets the page draw. */
export async function tick(page: Page, ms: number): Promise<void> {
  if (ms <= 0) return;
  await page.clock.runFor(ms);
  await page.waitForTimeout(40);
}

/** Keeps the position of the controlled clock in a scenario, counted from a start the scenario sets. */
export class StoryClock {
  elapsed = 0;
  constructor(private readonly page: Page) {}

  /** Advances to the instant `ms` after the start. Goes nowhere if it is not later than now. */
  async to(ms: number): Promise<void> {
    if (ms > this.elapsed) {
      await tick(this.page, ms - this.elapsed);
      this.elapsed = ms;
    }
  }

  async by(ms: number): Promise<void> {
    await this.to(this.elapsed + ms);
  }
}

// ---------------------------------------------------------------- the story

/** The times, in ms after the first visit, at which each line of the beats appears when the visitor does nothing. */
export interface LineSchedule {
  text: string;
  beat: Beat;
  at: number;
}

export interface StoryModel {
  lines: LineSchedule[];
  helloRelease: number;
  walkEnd: number;
  stage2: number;
  whoEnd: number;
  sequenceStart: number;
  stage4: number;
  panicRelease: number;
  panicEnd: number;
  darkRelease: number;
  darkEnd: number;
  silenceTypingStart: number;
  gone: number;
}

/**
 * The timeline of the story for a visitor who clicks nothing after the first visit to Stations.
 * Stage 1 comes 6 s after the visit, and the hello lines are still typing then, so walk queues
 * behind them. Stage 2 comes 9 s after the walk ends, the sequence 12 s after the who ends, stage 4
 * 5 s later; dark follows panic by 6 s, the silence by 7 s and Luis is gone 6 s after that.
 */
export function storyModel(): StoryModel {
  const lines: LineSchedule[] = [];
  let cursor = 1500;
  const helloRelease = cursor;
  const type = (beat: Beat): void => {
    for (const text of BEATS[beat]) {
      cursor += typingMs(text);
      lines.push({ text, beat, at: cursor });
    }
  };
  type("hello");
  type("walk");
  const walkEnd = cursor;
  const stage2 = walkEnd + 9000;
  cursor = stage2;
  type("who");
  const whoEnd = cursor;
  const sequenceStart = whoEnd + 12000;
  const stage4 = sequenceStart + 5000;
  const panicRelease = stage4;
  cursor = panicRelease;
  type("panic");
  const panicEnd = cursor;
  const darkRelease = panicEnd + 6000;
  cursor = darkRelease;
  type("dark");
  const darkEnd = cursor;
  const silenceTypingStart = darkEnd + 7000;
  const gone = silenceTypingStart + 6000;
  return {
    lines,
    helloRelease,
    walkEnd,
    stage2,
    whoEnd,
    sequenceStart,
    stage4,
    panicRelease,
    panicEnd,
    darkRelease,
    darkEnd,
    silenceTypingStart,
    gone,
  };
}
