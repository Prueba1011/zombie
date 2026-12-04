import fc from "fast-check";
import { test, expect } from "./fixtures";
import { BROWSER_PROPERTY_PARAMS, BROWSER_PROPERTY_TEST_TIMEOUT } from "./helpers/fastcheck";

test.describe("typing property", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);

  test("Property 9: text typed in a field survives shell updates and clock advances until blur", async ({ page, clock, openFresh }) => {
    await clock.install();
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            chunk: fc.string({ minLength: 1, maxLength: 12 }),
            advance: fc.integer({ min: 0, max: 20_000 }),
          }),
          { minLength: 1, maxLength: 6 },
        ),
        async (steps) => {
          await openFresh("/notes");
          const field = page.getByLabel("New note text");
          await field.click();
          let expected = "";
          for (const step of steps) {
            await page.keyboard.insertText(step.chunk);
            expected += step.chunk;
            await clock.runFor(step.advance);
            await expect(field).toBeFocused();
            expect(await field.inputValue()).toBe(expected);
          }
          await field.blur();
          expect(await field.inputValue()).toBe(expected);
        },
      ),
      BROWSER_PROPERTY_PARAMS,
    );
  });
});
