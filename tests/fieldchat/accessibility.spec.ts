import { test, expect } from "../fixtures";
import { clickToStations } from "../helpers/camera";
import { BEATS, StoryClock, typingMs } from "../helpers/chat";
import { startStory } from "../helpers/engine";

// Scenario 13. Names, the non-modal dialog, the state of the launcher, the focus and the live region.

test("the launcher, the dialog, the focus and the log are exposed to assistive technology", async ({ page }) => {
  await startStory(page);
  const mount = page.locator("#chat-mount");

  // The launcher has a name and says whether the panel is open.
  const launcher = mount.getByRole("button", { name: "Field chat", exact: true });
  await expect(launcher).toBeVisible();
  await expect(launcher).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("dialog", { name: "Field chat" })).toHaveCount(0);

  // It works from the keyboard, and the focus moves to the Composer text field.
  await launcher.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Field chat" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "false");
  await expect(launcher).toHaveAttribute("aria-expanded", "true");
  const field = dialog.getByRole("textbox", { name: "Message Luis" });
  await expect(field).toBeFocused();

  // The Close button, the Send button and the log have names and roles.
  await expect(dialog.getByRole("button", { name: "Close", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Send", exact: true })).toBeVisible();
  const log = dialog.getByRole("log");
  await expect(log).toHaveAttribute("aria-live", "polite");

  // Close returns the focus to the launcher.
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Field chat" })).toHaveCount(0);
  await expect(launcher).toBeFocused();
  await expect(launcher).toHaveAttribute("aria-expanded", "false");
});

test("the peek card and the unread badge have accessible names", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  const clock = new StoryClock(page);

  // Typing: the card is a button with a name, inside a polite status region.
  await clock.to(1500);
  const card = page.locator("#chat-mount").getByRole("button", { name: /^Open field chat\. Luis Ortega · \d\d:\d\d\. typing…$/ });
  await expect(card).toBeVisible();
  await expect(page.locator("[data-chat-peek-wrap]")).toHaveAttribute("role", "status");

  // A line has arrived: the badge says how many lines are unread.
  await clock.to(1500 + typingMs(BEATS.hello[0]));
  await expect(page.getByRole("img", { name: "1 unread message" })).toBeVisible();
  await expect(
    page.locator("#chat-mount").getByRole("button", { name: new RegExp(`^Open field chat\\. Luis Ortega · \\d\\d:\\d\\d\\. ${BEATS.hello[0]}$`) }),
  ).toBeVisible();

  // The card opens the panel from the keyboard.
  await page.locator("[data-chat-peek]").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Field chat" })).toBeVisible();
});

test("the typing state is announced through the polite status line", async ({ page }) => {
  await startStory(page);
  await clickToStations(page);
  await page.locator("#chat-mount").getByRole("button", { name: "Field chat", exact: true }).click();
  const status = page.locator("[data-chat-status]");
  await expect(status).toHaveAttribute("aria-live", "polite");
  await new StoryClock(page).to(1500);
  await expect(status).toContainText("typing…");
});
