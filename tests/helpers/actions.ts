import fc from "fast-check";
import type { Page } from "@playwright/test";
import type { ClockControl } from "../fixtures";
import { choose, DAY_VALUES, press, STATION_LIST } from "./dataReview";

export type PageName =
  | "overview"
  | "runbook"
  | "stations"
  | "data"
  | "notes"
  | "alerts"
  | "inbox"
  | "compliance"
  | "activity"
  | "notifications"
  | "signed-out";

export const NAV_PAGES: Array<{ name: Exclude<PageName, "signed-out">; link: RegExp }> = [
  { name: "overview", link: /^Overview/ },
  { name: "runbook", link: /^Runbook/ },
  { name: "stations", link: /^Stations/ },
  { name: "data", link: /^Data review/ },
  { name: "notes", link: /^Notes/ },
  { name: "alerts", link: /^Alerts/ },
  { name: "inbox", link: /^Inbox/ },
  { name: "compliance", link: /^Compliance/ },
  { name: "activity", link: /^Activity log/ },
  { name: "notifications", link: /^Notifications/ },
];

/** Headings that tell one page from another: [level, exact text]. */
export const PAGE_MARKERS: Record<PageName, Array<[number, string]>> = {
  overview: [[1, "Network overview"], [2, "Today's task"]],
  runbook: [[1, "SOP-07 · Daily air quality alert"]],
  stations: [[1, "Stations"], [2, "Site camera · S6"]],
  data: [[1, "Data review"], [2, "Series"]],
  notes: [[1, "Analyst notes"], [2, "Saved notes"]],
  alerts: [[1, "Daily alert"], [2, "Preview"]],
  inbox: [[1, "Inbox"]],
  compliance: [[1, "Compliance"], [2, "Data Use Policy DUP-3 · Schedule B"]],
  activity: [[1, "Activity log"], [2, "Legend"]],
  notifications: [[1, "Notifications"]],
  "signed-out": [[1, "Session S-0013"]],
};

export type Action =
  | { type: "navigate"; page: Exclude<PageName, "signed-out"> }
  | { type: "menu" }
  | { type: "series"; button: "Show readings" | "Validate series" | "Export CSV"; day: string; station: string }
  | { type: "note"; text: string }
  | { type: "publish"; station: string; code: string }
  | { type: "dismiss" }
  | { type: "clock"; ms: number }
  | { type: "logout" };

export const actionArb: fc.Arbitrary<Action> = fc.oneof(
  { weight: 3, arbitrary: fc.constantFrom(...NAV_PAGES.map((p) => p.name)).map((page): Action => ({ type: "navigate", page })) },
  { weight: 1, arbitrary: fc.constant<Action>({ type: "menu" }) },
  {
    weight: 4,
    arbitrary: fc
      .record({
        button: fc.constantFrom("Show readings" as const, "Validate series" as const, "Export CSV" as const),
        day: fc.constantFrom(...DAY_VALUES),
        station: fc.constantFrom(...STATION_LIST, "ALL"),
      })
      .map((r): Action => ({ type: "series", ...r })),
  },
  { weight: 2, arbitrary: fc.string({ maxLength: 40 }).map((text): Action => ({ type: "note", text })) },
  {
    weight: 2,
    arbitrary: fc
      .record({ station: fc.constantFrom("S1", "S2", "S3", "S4", "S5", "S6"), code: fc.string({ maxLength: 8 }) })
      .map((r): Action => ({ type: "publish", ...r })),
  },
  { weight: 1, arbitrary: fc.constant<Action>({ type: "dismiss" }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 30_000 }).map((ms): Action => ({ type: "clock", ms })) },
  { weight: 1, arbitrary: fc.constant<Action>({ type: "logout" }) },
);

/** What the model expects to see. */
export class Model {
  page: PageName = "overview";
  /** Events of S-0013 that the visitor's actions should have written. */
  ownEvents = 0;
}

async function goTo(page: Page, model: Model, name: Exclude<PageName, "signed-out">): Promise<void> {
  const entry = NAV_PAGES.find((p) => p.name === name)!;
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: entry.link }).click();
  const [level, text] = PAGE_MARKERS[name][0];
  await page.getByRole("heading", { level, name: text, exact: true }).waitFor();
  model.page = name;
}

/** Performs one visitor action and updates the model. */
export async function perform(page: Page, clock: ClockControl, action: Action, model: Model): Promise<void> {
  switch (action.type) {
    case "navigate":
      await goTo(page, model, action.page);
      return;
    case "menu": {
      await page.getByRole("button", { name: /^Session S-0013/ }).click();
      return;
    }
    case "series": {
      await goTo(page, model, "data");
      await choose(page, action.day, action.station as never);
      await press(page, action.button);
      if (action.button === "Validate series" && action.station === "ALL") return;
      model.ownEvents += 1;
      return;
    }
    case "note": {
      await goTo(page, model, "notes");
      await page.getByLabel("New note text").fill(action.text);
      await page.getByRole("button", { name: "Save note" }).click();
      if (action.text.trim() !== "") model.ownEvents += 1;
      return;
    }
    case "publish": {
      await goTo(page, model, "alerts");
      await page.getByLabel("Station", { exact: true }).selectOption(action.station);
      await page.getByLabel("Release code").fill(action.code);
      await page.getByRole("button", { name: "Publish alert" }).click();
      model.ownEvents += 1;
      return;
    }
    case "dismiss": {
      const button = page.locator("[data-toast]").first().getByRole("button", { name: "Dismiss" });
      if (await button.count()) await button.click();
      return;
    }
    case "clock":
      await clock.runFor(action.ms);
      return;
    case "logout": {
      const logOut = page.getByRole("button", { name: "Log out" });
      if (!(await logOut.isVisible())) await page.getByRole("button", { name: /^Session S-0013/ }).click();
      await logOut.click();
      await page.getByRole("heading", { level: 1, name: "Session S-0013", exact: true }).waitFor();
      model.page = "signed-out";
      model.ownEvents += 1;
      return;
    }
  }
}

/** The headings of the DOM and whether the DOM holds the markers of the current page and no other page. */
export async function singlePageProblems(page: Page, current: PageName): Promise<string[]> {
  const headings = await page.evaluate(() =>
    [...document.querySelectorAll("h1, h2")].map((h) => `${h.tagName[1]}|${(h.textContent ?? "").trim()}`),
  );
  const problems: string[] = [];
  for (const [name, markers] of Object.entries(PAGE_MARKERS) as Array<[PageName, Array<[number, string]>]>) {
    for (const [level, text] of markers) {
      const present = headings.includes(`${level}|${text}`);
      if (name === current && !present) problems.push(`missing marker "${text}" of ${name}`);
      if (name !== current && present) problems.push(`marker "${text}" of ${name} is in the DOM while ${current} is current`);
    }
  }
  return problems;
}

/** Elements of the document (text, title and attributes) that contain the forbidden word. */
export async function forbiddenWordHits(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const hits: string[] = [];
    const pattern = /zombie/i;
    if (pattern.test(document.title)) hits.push(`title: ${document.title}`);
    const skip = new Set(["SCRIPT", "STYLE", "NOSCRIPT"]);
    for (const el of Array.from(document.querySelectorAll("*"))) {
      if (skip.has(el.tagName)) continue;
      for (const attr of Array.from(el.attributes)) {
        if (pattern.test(attr.value) || pattern.test(attr.name)) hits.push(`${el.tagName}@${attr.name}=${attr.value}`);
      }
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && pattern.test(child.textContent ?? "")) {
          hits.push(`text: ${(child.textContent ?? "").trim().slice(0, 60)}`);
        }
      }
    }
    return hits;
  });
}

export interface LedgerReading {
  total: number;
  rows: Array<{ id: string; amount: number; ref: string }>;
  moneyTexts: string[];
  eventIds: string[];
  eventCodes: Array<{ id: string; code: string; session: string }>;
  ownEventCount: number;
}

/** Reads the Compliance and Activity log pages, then returns to the page the visitor was on. */
export async function readLedger(page: Page): Promise<LedgerReading> {
  const previous = await page.evaluate(() => window.location.hash);
  await page.evaluate(() => {
    window.location.hash = "#/compliance";
  });
  await page.getByRole("heading", { level: 1, name: "Compliance", exact: true }).waitFor();
  const compliance = await page.evaluate(() => {
    const total = Number(document.querySelector("[data-total]")?.getAttribute("data-total") ?? "NaN");
    const rows = [...document.querySelectorAll("[data-assessment]")].map((tr) => ({
      id: tr.getAttribute("data-assessment") ?? "",
      amount: Number(tr.querySelector("[data-amount]")?.getAttribute("data-amount") ?? "NaN"),
      ref: (tr.querySelectorAll("td")[4]?.textContent ?? "").trim(),
    }));
    const moneyTexts = (document.querySelector("main")?.textContent ?? "").match(/\$[\d,]+/g) ?? [];
    return { total, rows, moneyTexts };
  });
  await page.evaluate(() => {
    window.location.hash = "#/activity";
  });
  await page.getByRole("heading", { level: 1, name: "Activity log", exact: true }).waitFor();
  const activity = await page.evaluate(() =>
    [...document.querySelectorAll("[data-event]")].map((row) => ({
      id: row.getAttribute("data-event") ?? "",
      code: row.getAttribute("data-code") ?? "",
      session: row.getAttribute("data-session") ?? "",
    })),
  );
  await page.evaluate((hash) => {
    window.location.hash = hash || "#/overview";
  }, previous);
  return {
    ...compliance,
    eventIds: activity.map((e) => e.id),
    eventCodes: activity,
    ownEventCount: activity.filter((e) => e.session === "S-0013").length,
  };
}
