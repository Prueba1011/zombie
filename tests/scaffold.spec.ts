import { test, expect } from "./fixtures";

const LONG_TITLE = "DataOps · Zone Ozone Monitoring for Black-carbon and Inhalable Emissions";

test("the console boots with its title and no console errors", async ({ page, openFresh }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });

  await openFresh("/overview");

  await expect(page).toHaveTitle(LONG_TITLE);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(problems).toEqual([]);
});
