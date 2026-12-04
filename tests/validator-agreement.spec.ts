import { test, expect } from "./fixtures";
import { choose, DAY_VALUES, hourlyValues, press, STATION_LIST, summarize, validatorReport } from "./helpers/dataReview";

// Property 6: for every station and day the validator report agrees with the hourly table of the same page.
test("the validator report agrees with the hourly readings table for every station and day", async ({ page, clock, openFresh }) => {
  test.setTimeout(180_000);
  await clock.install();
  await openFresh("/data");

  for (const day of DAY_VALUES) {
    for (const station of STATION_LIST) {
      await choose(page, day, station);
      await press(page, "Validate series");

      const report = validatorReport(page);
      await expect(report).toContainText(`Series ${station} ${day.slice(5).replace("-", "/")}:`);
      const text = (await report.innerText()).trim();
      const values = await hourlyValues(page);
      const expected = summarize(values);

      const countMatch = text.match(/(not valid|valid) · (\d+) of 24 hours with data/);
      expect(countMatch, `count line for ${station} ${day}`).not.toBeNull();
      expect(Number(countMatch![2]), `count for ${station} ${day}`).toBe(expected.count);
      expect(countMatch![1] === "valid", `validity for ${station} ${day}`).toBe(expected.count >= 18);

      const meanMatch = text.match(/Daily mean ([\d.]+) µg\/m³/);
      if (expected.mean === null) {
        expect(meanMatch, `no mean line for ${station} ${day}`).toBeNull();
      } else {
        expect(Number(meanMatch![1]), `mean for ${station} ${day}`).toBe(expected.mean);
      }

      const spikeHours = [...text.matchAll(/Flag · spike of [\d.]+ at (\d\d):00\./g)].map((m) => Number(m[1]));
      expect(spikeHours, `spikes for ${station} ${day}`).toEqual(expected.spikes);
    }
  }
});
