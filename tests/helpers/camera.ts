import { expect, type Locator, type Page } from "@playwright/test";
import { dismissHandoff, dismissToasts, goTo, readActivity, readNotifications, type ActivityRow, type NotificationRow } from "./engine";

/** The words that the camera shows, written out here so that a test never imports the app. */
export const STAMP = "03:00:00";

/** The Analytics_Lines in list order with the stage that reveals each one. */
export const ANALYTICS: ReadonlyArray<{ stage: number; text: string }> = [
  { stage: 0, text: "Person detected · fence line · 0.94" },
  { stage: 1, text: "Person at S6 enclosure · inlet occluded · 0.97" },
  { stage: 2, text: "Person at lens · 0.3 m · 0.99" },
  { stage: 4, text: "Object: blade · 0.91 · person leaving zone A" },
  { stage: 5, text: "IR cut filter off · color mode · auto-zoom: S6 enclosure" },
  { stage: 5, text: 'Red liquid on S6 inlet, running down the pole · text read: "S7" · 0.88' },
];

/** The text that the list must show at a camera stage: stage 3 shows what stage 2 shows. */
export function expectedLines(stage: number): string[] {
  return ANALYTICS.filter((line) => line.stage <= stage).map((line) => `${STAMP} · ${line.text}`);
}

export const ALERT_TITLE = "Camera alert · CAM-S6-01 · Central Ave";
export const ALERT_STAMP = "2019-03-14 03:00:00";
export const ALERT_LINES_STAGE4 = [`${STAMP} · Object: blade · 0.91 · person leaving zone A`];
export const ALERT_LINES_STAGE5 = [
  `${STAMP} · Object: blade · 0.91 · person leaving zone A`,
  `${STAMP} · IR cut filter off · color mode · auto-zoom: S6 enclosure`,
  `${STAMP} · Red liquid on S6 inlet, running down the pole · text read: "S7" · 0.88`,
  "Station S7 resumed reporting.",
];

export const LIVE_CAPTION = "Live · latest frame";
export const IN_ALERT_TEXT = "Live view open in camera alert";
export const FEED_NAME = "Live camera feed CAM-S6-01";

export const NOTE_STAGE4 = {
  title: "CAM-S6-01 · object detected",
  text: "Video analytics: blade (0.91), carried by a person leaving zone A.",
};
export const NOTE_STAGE5 = {
  title: "CAM-S6-01 · red liquid on inlet",
  text: 'Video analytics: red liquid on the S6 inlet, running down the pole. Text read on the enclosure: "S7". Station S7 resumed reporting.',
};
export const NOTE_MOTION = {
  title: "CAM-S6-01 · motion at lens",
  text: "Motion detected 0.3 m from the camera. Frame 0005 captured.",
};
export const OBSTRUCTION_LINE_1 =
  "S6 flagged as obstructed · the daily alert for S6 is on hold until a field technician confirms the site.";
export const OBSTRUCTION_LINE_2 = "Acknowledged by service session S-0001 · 03:00.";

// ---------------------------------------------------------------- navigation

/** Opens a page through the address bar hash, which works while a dialog covers the sidebar. */
export async function visit(page: Page, hash: string): Promise<void> {
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
}

/** Opens the Stations Page and waits for the camera card. */
export async function openStations(page: Page): Promise<void> {
  await dismissHandoff(page);
  await visit(page, "#/stations");
  await page.getByRole("heading", { level: 2, name: "Site camera · S6", exact: true }).waitFor();
  await liveTile(page).waitFor();
}

/** The same, through the sidebar link, for scenarios that go by clicks. */
export async function clickToStations(page: Page): Promise<void> {
  await goTo(page, "stations");
  await liveTile(page).waitFor();
}

// ---------------------------------------------------------------- what the page shows

export function liveTile(page: Page): Locator {
  return page.locator("[data-live-tile]");
}

export function analyticsLocator(page: Page): Locator {
  return page.locator("[data-analytics-line]");
}

export async function analyticsTexts(page: Page): Promise<string[]> {
  return (await analyticsLocator(page).allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
}

export async function expectLines(page: Page, stage: number): Promise<void> {
  await expect(analyticsLocator(page)).toHaveText(expectedLines(stage));
}

export function cameraAlert(page: Page): Locator {
  return page.getByRole("dialog", { name: ALERT_TITLE });
}

export function visualCheckResult(page: Page): Locator {
  return page.getByRole("group", { name: "Visual check result" });
}

export function tileVideo(page: Page): Locator {
  return page.locator(`video[aria-label="${FEED_NAME}"]`);
}

/** The text of the alert lines, in order. */
export async function alertLines(page: Page): Promise<string[]> {
  return (await cameraAlert(page).locator("[data-alert-line]").allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
}

export interface StationsTableReading {
  s7Status: string;
  s7Live: string;
  s6Status: string;
}

/** The S6 and S7 cells of the Stations table. The visitor must be on the Stations Page. */
export async function readStationCells(page: Page): Promise<StationsTableReading> {
  return page.evaluate(() => {
    const cells = (code: string) => [...document.querySelectorAll(`tr[data-station="${code}"] td`)].map((td) => (td.textContent ?? "").trim());
    const s7 = cells("S7");
    const s6 = cells("S6");
    return { s7Status: s7[3] ?? "", s7Live: s7[5] ?? "", s6Status: s6[3] ?? "" };
  });
}

/** Whether the Stations table shows the stage 5 entries. */
export async function stationsShowStage5(page: Page): Promise<boolean> {
  const cells = await readStationCells(page);
  return cells.s7Status === "Reporting · since 03:00" && cells.s7Live === "36.8" && cells.s6Status === "Inlet residue";
}

// ---------------------------------------------------------------- the log

export function rowsOf(rows: ActivityRow[], code: string, session = "S-0013"): ActivityRow[] {
  return rows.filter((r) => r.code === code && r.session === session);
}

/** The detail text of every CAM row of the visitor's session, newest first. */
export async function camDetails(page: Page): Promise<string[]> {
  return rowsOf(await readActivity(page), "CAM").map((r) => r.detail);
}

export async function visDetails(page: Page): Promise<string[]> {
  return rowsOf(await readActivity(page), "VIS").map((r) => r.detail);
}

export async function ackRows(page: Page): Promise<ActivityRow[]> {
  return rowsOf(await readActivity(page), "ACK");
}

export async function notifications(page: Page): Promise<NotificationRow[]> {
  return readNotifications(page);
}

export function titleCount(rows: NotificationRow[], title: string): number {
  return rows.filter((n) => n.title === title).length;
}

// ---------------------------------------------------------------- presses

async function clear(page: Page): Promise<void> {
  await dismissHandoff(page);
  await dismissToasts(page);
}

export async function pressRefreshFrame(page: Page): Promise<void> {
  await clear(page);
  await liveTile(page).getByRole("button", { name: "Refresh frame", exact: true }).click();
}

export async function pressInletClear(page: Page): Promise<void> {
  await clear(page);
  await page.getByRole("button", { name: "Inlet clear", exact: true }).click();
}

export async function pressReportObstruction(page: Page): Promise<void> {
  await clear(page);
  await page.getByRole("button", { name: "Report obstruction", exact: true }).click();
}
