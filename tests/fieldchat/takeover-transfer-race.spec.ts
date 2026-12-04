import { test, expect } from "../fixtures";
import { clickToStations } from "../helpers/camera";
import { luisTexts, openPanel, StoryClock, storyModel, TAKEOVER, tick } from "../helpers/chat";
import { clearBlockers } from "../helpers/chatFlow";
import { logOut, pressModalButton, startStory } from "../helpers/engine";

// Scenario 18. "I did it." appears, the visitor logs out before 2.5 s have passed, and
// "Check the sensors." never appears, however long the clock runs afterwards.

test('"Check the sensors." never appears when the Transfer starts before it', async ({ page }) => {
  test.setTimeout(120_000);
  const model = storyModel();
  await startStory(page);
  await clickToStations(page);
  await openPanel(page);
  const clock = new StoryClock(page);

  await clock.to(model.gone);
  expect((await luisTexts(page)).slice(-1)).toEqual([TAKEOVER.first]);

  // 1 s later, before the second line is due, the visitor logs out.
  await clock.to(model.gone + 1000);
  await clearBlockers(page);
  await logOut(page);
  await pressModalButton(page, "OK");

  // The log shows the first line and the two closing lines of the terminal, and the clock runs on.
  await tick(page, 10_000);
  await tick(page, 20_000);
  const texts = await luisTexts(page);
  expect(texts).toContain(TAKEOVER.first);
  expect(texts).not.toContain(TAKEOVER.second);
  expect(texts.slice(-2)).toEqual(["Thank you.", "S-0013 will be the new guest locked in here."]);
});
