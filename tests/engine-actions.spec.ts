import { test, expect } from "./fixtures";
import {
  advance,
  exportCsv,
  goTo,
  publishAlert,
  readActivity,
  readCompliance,
  readNotifications,
  resultBlock,
  saveNote,
  startStory,
} from "./helpers/engine";

async function noteArticles(page: Parameters<typeof goTo>[0]) {
  await goTo(page, "notes");
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-note]")].map((a) => ({
      key: a.getAttribute("data-note") ?? "",
      meta: (a.querySelector("div:nth-child(2)")?.textContent ?? "").trim(),
      text: (a.querySelector("p")?.textContent ?? "").trim(),
    })),
  );
}

test.describe("Export CSV", () => {
  test("charges B-5 $500 and shows the export result for the chosen day", async ({ page }) => {
    await startStory(page);
    await exportCsv(page, "2026-11-22", "ALL");
    const rows = await readActivity(page);
    const exp = rows.find((r) => r.code === "EXP");
    expect(exp?.detail).toBe("* 11/22");
    const lda = rows.find((r) => r.code === "LDA");
    expect(lda?.detail).toBe(`B-5 · $500 · ${exp?.id}`);

    await goTo(page, "data");
    await expect(resultBlock(page, "Export result")).toHaveText(
      `Export ${exp?.id} ready · 7 columns, 24 rows (11/22). $500 assessed under B-5.`,
    );
    expect((await readCompliance(page)).total).toBe(500);

    await exportCsv(page, "2026-11-25", "S3");
    expect((await readCompliance(page)).total).toBe(1000);
  });
});

test.describe("Save note", () => {
  test("an empty note does nothing", async ({ page }) => {
    await startStory(page);
    await goTo(page, "notes");
    await page.getByRole("button", { name: "Save note" }).click();
    expect((await readActivity(page)).filter((r) => r.code === "NOT" && r.session === "S-0013")).toHaveLength(0);
  });

  test("a note saved at low Tension is stored as typed, with the event id in its meta", async ({ page }) => {
    await startStory(page);
    await saveNote(page, "S6 readings look steady!");
    const notes = await noteArticles(page);
    const mine = notes.find((n) => n.key === "s0013");
    expect(mine?.text).toBe("S6 readings look steady!");
    const row = (await readActivity(page)).find((r) => r.code === "NOT" && r.session === "S-0013");
    expect(row?.detail).toBe("—");
    expect(mine?.meta).toMatch(new RegExp(`^today · \\d\\d:\\d\\d · ${row?.id}$`));
    // S-0012's note is shown unchanged until the overwrite.
    expect(notes.some((n) => n.key === "s0012")).toBe(true);
  });

  test("a note saved from Tension 2 ends in a period and carries the added sentence", async ({ page }) => {
    await startStory(page);
    await exportCsv(page);
    await exportCsv(page);
    await saveNote(page, "S6 readings look steady!");
    const mine = (await noteArticles(page)).find((n) => n.key === "s0013");
    expect(mine?.text).toBe("S6 readings look steady. I never logged out. I didn't dare.");
  });

  test("the overwrite reveals itself later and a later save is plain", async ({ page }) => {
    await startStory(page);
    await saveNote(page, "First conclusion");
    const savedRow = (await readActivity(page)).find((r) => r.code === "NOT" && r.session === "S-0013");

    // The first Heartbeat starts the parent inquiry, the second reveals the overwrite.
    await advance(page, 20);
    expect((await readNotifications(page)).some((n) => n.title === "Note replaced another user's record")).toBe(false);
    await advance(page, 20);
    const overwrite = (await readNotifications(page)).find((n) => n.title === "Note replaced another user's record");
    expect(overwrite?.text).toBe(
      `Your note ${savedRow?.id} replaced S-0012's note (EV-004811), which could not be archived, and was posted to the neighborhood board (340 contacts). $1,500 assessed under B-3.`,
    );

    const notes = await noteArticles(page);
    expect(notes.map((n) => n.key).sort()).toEqual(["s0007-ghost", "s0013"]);
    const mine = notes.find((n) => n.key === "s0013");
    expect(mine?.meta.endsWith(" · posted to the neighborhood board")).toBe(true);
    const ghost = notes.find((n) => n.key === "s0007-ghost");
    expect(ghost).toMatchObject({ meta: "03/14/2019 · 03:00 · EV-000213", text: "First conclusion" });

    const rows = await readActivity(page);
    expect(rows.find((r) => r.id === savedRow?.id)?.detail).toBe("— · replaces EV-004811");
    const compliance = await readCompliance(page);
    expect(compliance.rows.filter((r) => r.item === "B-3" && r.amount === 1500)).toHaveLength(1);

    // A later save replaces the note without the suffix, with an empty reference and no charge.
    await saveNote(page, "Second conclusion");
    const after = (await noteArticles(page)).find((n) => n.key === "s0013");
    expect(after?.meta.endsWith("posted to the neighborhood board")).toBe(false);
    const latest = (await readActivity(page)).find((r) => r.code === "NOT" && r.session === "S-0013");
    expect(latest?.id).not.toBe(savedRow?.id);
    expect(latest?.detail).toBe("—");
    expect((await readCompliance(page)).rows.filter((r) => r.item === "B-3")).toHaveLength(1);
  });
});

test.describe("Publish alert", () => {
  test("an alert for S1 needs no code and charges nothing", async ({ page }) => {
    await startStory(page);
    await publishAlert(page, "S1", "");
    await expect(resultBlock(page, "Publish result")).toContainText("Alert published (");
    await expect(resultBlock(page, "Publish result")).toContainText("A sent alert cannot be recalled.");
    const published = (await readNotifications(page)).find((n) => n.title === "Alert published");
    expect(published?.text).toBe("S1 11/28 sent to 340 contacts, signed by S-0013.");
    expect((await readCompliance(page)).total).toBe(0);
  });

  test("S6 without the release code is blocked and charges nothing", async ({ page }) => {
    await startStory(page);
    await publishAlert(page, "S6", "wrong");
    const pub = (await readActivity(page)).find((r) => r.code === "PUB");
    expect(pub?.detail).toBe("S6 11/28 · blocked");
    await expect(resultBlock(page, "Publish result")).toHaveText(
      `Alert not sent (${pub?.id}). Alerts that include channel-imported or edited hours need a release code. The site technician sends it after the field check.`,
    );
    expect((await readCompliance(page)).total).toBe(0);
    expect((await readNotifications(page)).some((n) => n.title === "Alert published")).toBe(false);
  });

  test("S6 with the release code, in any case, publishes and charges B-4 $10,000", async ({ page }) => {
    await startStory(page);
    await publishAlert(page, "S6", " rl-2811 ");
    const pub = (await readActivity(page)).find((r) => r.code === "PUB");
    expect(pub?.detail).toBe("S6 11/28 · RL-2811");
    const text = await resultBlock(page, "Publish result").innerText();
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    expect(lines[0]).toContain(`Alert published (${pub?.id}) · signed by session S-0013.`);
    expect(lines).toContain("3 published hours came through the S7 channel, decommissioned in 2019.");
    expect(lines.slice(-2)).toEqual(["$10,000 assessed under B-4.", "A sent alert cannot be recalled."]);
    const published = (await readNotifications(page)).find((n) => n.title === "Alert published");
    expect(published?.text).toBe("S6 11/28 sent to 340 contacts, signed by S-0013. $10,000 assessed under B-4.");
    const compliance = await readCompliance(page);
    expect(compliance.total).toBe(10000);
  });
});
