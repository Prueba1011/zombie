import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { clearBlockers } from "./helpers/chatFlow";
import {
  advance,
  dismissHandoff,
  goTo,
  notificationTitles,
  readActivity,
  readNotifications,
  replyToInquiry,
  showReadings,
  startStory,
} from "./helpers/engine";

const MESSAGES = [
  "Hi, this is Maria, Daniel's mom (3rd grade at Westside Elementary). The S6 numbers for Saturday just changed on the community portal and now it says under review. Daniel's asthma plan says we check the network before he goes outside. He has soccer at 10. Is the air ok?",
  "The school page says the station at the school is going up. Is anyone there?",
  "He's using his inhaler. I'm keeping him inside. Can someone please just tell me the number.",
];

const LAST_VALUES: Record<string, number> = { S1: 55.9, S2: 39.4, S3: 31.8, S4: 58.6, S5: 52.1 };

async function ticketBubbles(page: Page): Promise<string[]> {
  await goTo(page, "inbox");
  return page.evaluate(() => {
    const card = document.querySelector('[data-ticket="#2041"]');
    if (!card) return [];
    return [...card.querySelectorAll("[data-ticket-message]")].map((d) => (d.children[1]?.textContent ?? "").trim());
  });
}

async function liveValues(page: Page): Promise<Record<string, number>> {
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
    if (LAST_VALUES[code] !== undefined) values[code] = Number.parseFloat(row.last);
  }
  return values;
}

test("the parent inquiry starts, types, and delivers its messages over the resident ticks", async ({ page }) => {
  test.setTimeout(150_000);
  await startStory(page);

  // Tension 2 brings the inquiry.
  await showReadings(page, "2026-11-22", "S1");
  await showReadings(page, "2026-11-22", "S1");
  const note = (await readNotifications(page)).find((n) => n.title === "New inquiry #2041");
  expect(note?.text).toBe("Maria Ramírez (parent, Westside Elementary) is typing…");

  await goTo(page, "inbox");
  await expect(page.getByText("Maria Ramírez is typing…")).toBeVisible();
  await expect(page.getByText("Parent · Westside Elementary")).toBeVisible();
  expect(await ticketBubbles(page)).toEqual([]);

  // The first message arrives 3 s after the step.
  await advance(page, 2.9);
  expect(await ticketBubbles(page)).toEqual([]);
  await advance(page, 0.2);
  expect(await ticketBubbles(page)).toEqual([MESSAGES[0]]);
  await expect(page.getByText("Maria Ramírez is typing…")).toHaveCount(0);
  const first = (await readNotifications(page)).find((n) => n.title === "Inquiry #2041 · Maria Ramírez");
  expect(first?.text).toBe(MESSAGES[0]);

  // S6 reads "Under review" in the Live column and on the map.
  await goTo(page, "stations");
  await expect(page.getByRole("row", { name: /^S6/ })).toContainText("Under review");
  await expect(page.getByText("S6 · under review").first()).toBeVisible();

  // Each resident tick raises S1 to S5 by one step and delivers the next message.
  let previous = await liveValues(page);
  for (let period = 0; period < 14; period += 1) {
    // The handoff dialog and, once the camera reaches stage 4, the camera alert cover the page.
    await clearBlockers(page);
    await advance(page, 20);
    await clearBlockers(page);
    const now = await liveValues(page);
    for (const code of Object.keys(LAST_VALUES)) {
      expect(now[code]).toBeGreaterThanOrEqual(previous[code]);
      expect(now[code]).toBeLessThanOrEqual(LAST_VALUES[code]);
    }
    previous = now;
    if ((await ticketBubbles(page)).length === 4) break;
  }
  // The visit to the Stations Page started the camera, which reaches stage 1 after 6 s. The
  // Pole_Message then goes out on the next resident tick, in front of the messages still queued.
  const bubbles = await ticketBubbles(page);
  const POLE = "Also, I just drove past Central Ave. There's someone standing right at the pole with the little white box. Is that one of yours?";
  expect(bubbles.filter((b) => b === POLE)).toHaveLength(1);
  expect(bubbles.filter((b) => b !== POLE)).toEqual(MESSAGES);
  expect(previous.S1).toBeGreaterThan(31);
});

test("a reply to the inquiry is logged and not delivered", async ({ page }) => {
  await startStory(page);
  await showReadings(page, "2026-11-22", "S1");
  await showReadings(page, "2026-11-22", "S1");
  await advance(page, 3.1);
  await replyToInquiry(page, "#2041", "It is ok to go outside.");
  const sms = (await readActivity(page)).find((r) => r.code === "SMS");
  expect(sms?.detail).toBe("— · #2041");
  await expect(page.getByRole("group", { name: "Reply result" })).toHaveText(
    `Reply not delivered (${sms?.id}). Outgoing texts are on hold while S6 11/28 is under integrity review.`,
  );
  void notificationTitles;
});
