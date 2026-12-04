import fc from "fast-check";
import { test, expect } from "./fixtures";
import { actionArb, forbiddenWordHits, Model, perform, singlePageProblems } from "./helpers/actions";
import { BROWSER_PROPERTY_PARAMS, BROWSER_PROPERTY_TEST_TIMEOUT } from "./helpers/fastcheck";

test.describe("shell properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);

  test("Property 1: after every step the DOM holds the current page and no other page", async ({ page, clock, openFresh }) => {
    await clock.install();
    await fc.assert(
      fc.asyncProperty(fc.array(actionArb, { minLength: 1, maxLength: 8 }), async (actions) => {
        await openFresh("/overview");
        await page.getByRole("heading", { level: 1, name: "Network overview", exact: true }).waitFor();
        const model = new Model();
        expect(await singlePageProblems(page, model.page)).toEqual([]);
        for (const action of actions) {
          await perform(page, clock, action, model);
          expect(await singlePageProblems(page, model.page), JSON.stringify(action)).toEqual([]);
        }
      }),
      BROWSER_PROPERTY_PARAMS,
    );
  });

  test("Property 2: no visible text, title or attribute contains the forbidden word", async ({ page, clock, openFresh }) => {
    await clock.install();
    await fc.assert(
      fc.asyncProperty(fc.array(actionArb, { minLength: 1, maxLength: 8 }), async (actions) => {
        await openFresh("/overview");
        await page.getByRole("heading", { level: 1, name: "Network overview", exact: true }).waitFor();
        const model = new Model();
        expect(await forbiddenWordHits(page)).toEqual([]);
        for (const action of actions) {
          await perform(page, clock, action, model);
          expect(await forbiddenWordHits(page), JSON.stringify(action)).toEqual([]);
        }
      }),
      BROWSER_PROPERTY_PARAMS,
    );
  });
});
