import fc from "fast-check";
import { test, expect } from "./fixtures";
import { actionArb, Model, perform, readLedger, type LedgerReading } from "./helpers/actions";
import { BROWSER_PROPERTY_PARAMS, BROWSER_PROPERTY_TEST_TIMEOUT } from "./helpers/fastcheck";

function checkLedger(reading: LedgerReading, model: Model): void {
  // Property 3: the total is the sum of the table, and every row has its LDA event under S-0013.
  const sum = reading.rows.reduce((acc, row) => acc + row.amount, 0);
  expect(reading.total).toBe(sum);
  const ldaIds = new Set(reading.eventCodes.filter((e) => e.code === "LDA" && e.session === "S-0013").map((e) => e.id));
  for (const row of reading.rows) expect(ldaIds.has(row.id), `LDA row for ${row.id}`).toBe(true);

  // Property 5: ids are unique, "EV-" plus six digits, and strictly decreasing from newest to oldest.
  const ids = reading.eventIds;
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^EV-\d{6}$/);
  const numbers = ids.map((id) => Number(id.slice(3)));
  for (let i = 1; i < numbers.length; i += 1) expect(numbers[i]).toBeLessThan(numbers[i - 1]);

  // Property 8: each dispatched action wrote exactly one event; the rest wrote none.
  const nonAssessment = reading.eventCodes.filter((e) => e.session === "S-0013" && e.code !== "LDA").length;
  expect(nonAssessment).toBe(model.ownEvents);

  // Property 4: every money amount shown reads back to the integer it stands for.
  for (const text of reading.moneyTexts) {
    const digits = text.replace(/[$,]/g, "");
    expect(text).toBe(`$${Number(digits).toLocaleString("en-US")}`);
  }
}

test.describe("ledger properties", () => {
  test.setTimeout(BROWSER_PROPERTY_TEST_TIMEOUT);

  test("Properties 3, 4, 5 and 8: ledger integrity, money format, event ids and one event per dispatch", async ({
    page,
    clock,
    openFresh,
  }) => {
    await clock.install();
    await fc.assert(
      fc.asyncProperty(fc.array(actionArb, { minLength: 1, maxLength: 8 }), async (actions) => {
        await openFresh("/overview");
        await page.getByRole("heading", { level: 1, name: "Network overview", exact: true }).waitFor();
        const model = new Model();
        checkLedger(await readLedger(page), model);
        for (const action of actions) {
          await perform(page, clock, action, model);
          checkLedger(await readLedger(page), model);
        }
      }),
      BROWSER_PROPERTY_PARAMS,
    );
  });
});
