import { expect, type Locator, type Page } from "@playwright/test";
import { NAV_PAGES, PAGE_MARKERS, type PageName } from "./actions";
import { choose, press, type Station } from "./dataReview";

/** Fixed start of the controlled clock, so every scenario reads the same wall-clock time. */
const CLOCK_START = new Date("2026-11-29T06:00:00");

const clockInstalled = new WeakSet<Page>();

export interface StartOptions {
  /** The part after `#`, for example "/runbook". */
  hash?: string;
  /** Keep the clock paused after the load, so only `advance` moves time. Default true. */
  pause?: boolean;
}

/** Installs the controlled clock, opens the console with `?fresh` and pauses the clock. */
export async function startStory(page: Page, options: StartOptions = {}): Promise<void> {
  const hash = (options.hash ?? "/overview").replace(/^#/, "");
  // A property scenario starts many runs on one page: the clock is installed once, and each run
  // leaves the document first, so `?fresh` always runs on a new load and not on a hash change.
  if (!clockInstalled.has(page)) {
    await page.clock.install({ time: CLOCK_START });
    clockInstalled.add(page);
  } else {
    await page.goto("about:blank", { waitUntil: "domcontentloaded" });
    // The previous run left the clock paused; the new document loads with time flowing.
    await page.clock.resume();
  }
  await page.goto(`/?fresh#${hash}`, { waitUntil: "domcontentloaded" });
  await waitForConsole(page);
  if (options.pause !== false) {
    // The clock runs while the page loads, so pause a little ahead of where it stands. On a busy
    // machine that moment can pass before the call lands, so read the time again and retry.
    for (let attempt = 1; ; attempt += 1) {
      const now = await page.evaluate(() => Date.now());
      try {
        await page.clock.pauseAt(now + 2000);
        break;
      } catch (error) {
        if (attempt >= 3) throw error;
      }
    }
  }
}

/** Waits until the console shows a page. */
export async function waitForConsole(page: Page): Promise<void> {
  await page.getByRole("navigation", { name: "Main navigation" }).waitFor();
}

/** Moves the controlled clock forward and runs every timer that falls in the span. */
export async function advance(page: Page, seconds: number): Promise<void> {
  await page.clock.runFor(Math.round(seconds * 1000));
  // Let the page draw what the timers changed. The page clock is controlled, so wait outside it.
  await page.waitForTimeout(40);
}

/** Reloads without `?fresh`. */
export async function reload(page: Page): Promise<void> {
  await page.reload();
  await waitForConsole(page);
}

/** Opens the console again with `?fresh`. */
export async function openFreshAgain(page: Page, hash = "/overview"): Promise<void> {
  await page.goto(`/?fresh#${hash.replace(/^#/, "")}`, { waitUntil: "domcontentloaded" });
  await waitForConsole(page);
}

/** Presses "Deny" when the handoff dialog is open, so that a scenario can go on with other pages. */
export async function dismissHandoff(page: Page): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "Session handoff requested" });
  if (await dialog.count()) await dialog.getByRole("button", { name: "Deny", exact: true }).click();
}

/** The clock is paused, so Toasts never time out: dismiss them before the next press. */
export async function dismissToasts(page: Page): Promise<void> {
  const buttons = page.locator("[data-toast]").getByRole("button", { name: "Dismiss" });
  while ((await buttons.count()) > 0) await buttons.first().click();
}

export async function goTo(page: Page, name: Exclude<PageName, "signed-out">): Promise<void> {
  await dismissHandoff(page);
  await dismissToasts(page);
  const entry = NAV_PAGES.find((p) => p.name === name)!;
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: entry.link }).click();
  const [level, text] = PAGE_MARKERS[name][0];
  await page.getByRole("heading", { level, name: text, exact: true }).waitFor();
}

export async function currentHash(page: Page): Promise<string> {
  return page.evaluate(() => window.location.hash);
}

// ---------------------------------------------------------------- recorded actions

export async function showReadings(page: Page, day = "2026-11-28", station: Station | "ALL" = "S6"): Promise<void> {
  await goTo(page, "data");
  await choose(page, day, station);
  await press(page, "Show readings");
}

export async function validateSeries(page: Page, day = "2026-11-28", station: Station = "S6"): Promise<void> {
  await goTo(page, "data");
  await choose(page, day, station);
  await press(page, "Validate series");
}

export async function exportCsv(page: Page, day = "2026-11-28", station: Station | "ALL" = "S6"): Promise<void> {
  await goTo(page, "data");
  await choose(page, day, station);
  await press(page, "Export CSV");
}

export async function saveNote(page: Page, text: string): Promise<void> {
  await goTo(page, "notes");
  await page.getByLabel("New note text").fill(text);
  await page.getByRole("button", { name: "Save note" }).click();
}

export async function publishAlert(page: Page, station = "S6", code = ""): Promise<void> {
  await goTo(page, "alerts");
  await page.getByLabel("Station", { exact: true }).selectOption(station);
  await page.getByLabel("Release code").fill(code);
  await page.getByRole("button", { name: "Publish alert" }).click();
}

/** Presses "Undo purge" in the purge result of the Data review page. */
export async function undoPurge(page: Page): Promise<void> {
  await goTo(page, "data");
  await page.getByRole("group", { name: "Purge result" }).getByRole("button", { name: "Undo purge" }).click();
}

export async function replyToInquiry(page: Page, ticket: string, text: string): Promise<void> {
  await goTo(page, "inbox");
  await page.getByRole("textbox", { name: `Reply to ticket ${ticket}` }).fill(text);
  await page.getByRole("button", { name: `Send reply to ticket ${ticket}` }).click();
}

export async function openSessionMenu(page: Page): Promise<void> {
  await dismissToasts(page);
  const logOut = page.getByRole("button", { name: "Log out" });
  if (!(await logOut.isVisible())) await page.getByRole("button", { name: /^Session S-0013/ }).click();
}

export async function logOut(page: Page): Promise<void> {
  await openSessionMenu(page);
  await page.getByRole("button", { name: "Log out" }).click();
}

export async function revokeSharedAccess(page: Page): Promise<void> {
  await openSessionMenu(page);
  await page.getByRole("button", { name: "Revoke shared access" }).click();
}

/** Presses a button of the Shared_Modal. */
export async function pressModalButton(page: Page, name: string): Promise<void> {
  await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
}

// ---------------------------------------------------------------- reading the page

export interface ActivityRow {
  id: string;
  code: string;
  session: string;
  time: string;
  detail: string;
  via: string;
}

export interface NotificationRow {
  title: string;
  text: string;
  stamp: string;
}

export interface ComplianceReading {
  total: number;
  rows: Array<{ id: string; item: string; amount: number }>;
  text: string;
}

/** Visits a page to read it, then returns to where the visitor was. */
async function peek<T>(page: Page, hash: string, marker: [number, string], read: () => Promise<T>): Promise<T> {
  const previous = await currentHash(page);
  if (previous !== hash) {
    await page.evaluate((h) => {
      window.location.hash = h;
    }, hash);
  }
  await page.getByRole("heading", { level: marker[0], name: marker[1], exact: true }).waitFor();
  const value = await read();
  if (previous !== hash) {
    await page.evaluate((h) => {
      window.location.hash = h || "#/overview";
    }, previous);
  }
  return value;
}

/** Every row of the Activity log, newest first. */
export async function readActivity(page: Page): Promise<ActivityRow[]> {
  return peek(page, "#/activity", [1, "Activity log"], () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[data-event]")].map((row) => {
        const body = row.children[1];
        const top = body.children[0];
        return {
          id: row.getAttribute("data-event") ?? "",
          code: row.getAttribute("data-code") ?? "",
          session: row.getAttribute("data-session") ?? "",
          time: (top.children[1]?.textContent ?? "").trim(),
          detail: (body.children[1]?.textContent ?? "").trim(),
          via: (body.children[2]?.textContent ?? "").trim(),
        };
      }),
    ),
  );
}

export async function readActivitySubtitle(page: Page): Promise<string> {
  return peek(page, "#/activity", [1, "Activity log"], () =>
    page.evaluate(() => (document.querySelector("[data-page-root] h1")?.parentElement?.textContent ?? "").trim()),
  );
}

/** Every Notification, newest first. Opening the page marks them read. */
export async function readNotifications(page: Page): Promise<NotificationRow[]> {
  return peek(page, "#/notifications", [1, "Notifications"], () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[data-notification]")].map((article) => {
        const body = article.children[1];
        const top = body.children[0];
        return {
          title: (top.children[0]?.textContent ?? "").trim(),
          stamp: (top.children[1]?.textContent ?? "").trim(),
          text: (body.children[1]?.textContent ?? "").trim(),
        };
      }),
    ),
  );
}

export async function notificationTitles(page: Page): Promise<string[]> {
  return (await readNotifications(page)).map((n) => n.title);
}

export async function readCompliance(page: Page): Promise<ComplianceReading> {
  return peek(page, "#/compliance", [1, "Compliance"], () =>
    page.evaluate(() => {
      const total = Number(document.querySelector("[data-total]")?.getAttribute("data-total") ?? "NaN");
      const rows = [...document.querySelectorAll("[data-assessment]")].map((tr) => ({
        id: tr.getAttribute("data-assessment") ?? "",
        item: (tr.querySelectorAll("td")[1]?.textContent ?? "").trim(),
        amount: Number(tr.querySelector("[data-amount]")?.getAttribute("data-amount") ?? "NaN"),
      }));
      return { total, rows, text: (document.querySelector("main")?.textContent ?? "").trim() };
    }),
  );
}

/** The text of the result block with the given label on the current page. */
export function resultBlock(page: Page, label: string): Locator {
  return page.getByRole("group", { name: label });
}

export function toast(page: Page, title: string): Locator {
  return page.locator("[data-toast]").filter({ hasText: title });
}

/** Counts rows of the Activity log by code. */
export function countCode(rows: ActivityRow[], code: string, session = "S-0013"): number {
  return rows.filter((r) => r.code === code && r.session === session).length;
}

/** Asserts that the Notification with this title exists exactly `times` times. */
export async function expectNotificationCount(page: Page, title: string, times: number): Promise<void> {
  const titles = await notificationTitles(page);
  expect(titles.filter((t) => t === title)).toHaveLength(times);
}

// ---------------------------------------------------------------- the ladder markers

/** The visible marker of each ladder step, in the order of the ladder. The handoff has no title. */
export const LADDER_MARKERS = [
  { id: "maria", title: "New inquiry #2041" },
  { id: "purge", title: "Review hold closed" },
  { id: "note", title: "Note replaced another user's record" },
  { id: "handoff", title: "" },
  { id: "ghost", title: "Data integrity incident DI-2026-0193" },
  { id: "mail", title: "Session summary sent" },
  { id: "list", title: "Compliance updated" },
] as const;

/** The ids of the ladder steps whose effect is shown now. */
export async function shownLadderMarkers(page: Page): Promise<string[]> {
  const dialogOpen = (await page.getByRole("dialog", { name: "Session handoff requested" }).count()) > 0;
  const handoffAnswered = (await readActivity(page)).some((r) => r.code === "HND");
  const titles = await notificationTitles(page);
  return LADDER_MARKERS.filter((m) =>
    m.id === "handoff" ? dialogOpen || handoffAnswered : titles.includes(m.title),
  ).map((m) => m.id);
}

/** Counts the Notifications with this exact title. */
export async function countNotifications(page: Page, title: string): Promise<number> {
  return (await notificationTitles(page)).filter((t) => t === title).length;
}

// ---------------------------------------------------------------- notes and live values

export interface NoteReading {
  key: string;
  meta: string;
  text: string;
}

/** The notes of the Notes page. The key tells whose note it is: s0013, s0012, s0007-ghost and so on. */
export async function readNotes(page: Page): Promise<NoteReading[]> {
  await goTo(page, "notes");
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-note]")].map((a) => ({
      key: a.getAttribute("data-note") ?? "",
      meta: (a.querySelector("div:nth-child(2)")?.textContent ?? "").trim(),
      text: (a.querySelector("p")?.textContent ?? "").trim(),
    })),
  );
}

/** The last step value of each resident station: the Live values stop there. */
export const RESIDENT_LAST_VALUES: Record<string, number> = { S1: 55.9, S2: 39.4, S3: 31.8, S4: 58.6, S5: 52.1 };

/** The Live column of S1 to S5 on the Stations page. */
export async function readLiveValues(page: Page): Promise<Record<string, number>> {
  await goTo(page, "stations");
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll("table tbody tr")].map((tr) => {
      const cells = [...tr.querySelectorAll("td")].map((td) => (td.textContent ?? "").trim());
      return { first: cells[0], last: cells[cells.length - 1] };
    }),
  );
  const values: Record<string, number> = {};
  for (const row of rows) {
    const code = row.first.slice(0, 2);
    if (RESIDENT_LAST_VALUES[code] !== undefined) values[code] = Number.parseFloat(row.last);
  }
  return values;
}
