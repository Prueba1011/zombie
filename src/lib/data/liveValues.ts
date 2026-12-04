export type ResidentStation = "S1" | "S2" | "S3" | "S4" | "S5";
export type LiveStation = ResidentStation | "S6";

export const RESIDENT_STATIONS: readonly ResidentStation[] = ["S1", "S2", "S3", "S4", "S5"];

export const LIVE_STEP_LISTS: Record<ResidentStation, readonly number[]> = {
  S1: [31, 36, 42, 48, 55.9],
  S2: [27, 29, 33, 36, 39.4],
  S3: [22, 24, 27, 30, 31.8],
  S4: [34, 41, 47, 53, 58.6],
  S5: [26, 33, 39, 46, 52.1],
};

export const INITIAL_LIVE_VALUES: Record<LiveStation, number> = {
  S1: 31,
  S2: 27,
  S3: 22,
  S4: 34,
  S5: 26,
  S6: 38,
};

/**
 * Applies one Resident_Step: each of S1 to S5 moves to the next value of its list and keeps the
 * last value once reached. Pure; the caller decides when a step happens.
 */
export function applyResidentStep(current: Record<ResidentStation, number>): Record<ResidentStation, number> {
  const next = {} as Record<ResidentStation, number>;
  for (const code of RESIDENT_STATIONS) {
    const list = LIVE_STEP_LISTS[code];
    const index = list.findIndex((v) => v > current[code]);
    next[code] = index === -1 ? list[list.length - 1] : list[index];
  }
  return next;
}

/** Mean of S1 to S5 rounded to one decimal, without a trailing zero ("28", "30.6"). */
export function networkPM25(live: Record<ResidentStation, number>): string {
  const sumTenths = RESIDENT_STATIONS.reduce((sum, code) => sum + Math.round(live[code] * 100), 0);
  // sum is in hundredths; mean in tenths, half-up.
  const meanHundredths = sumTenths / RESIDENT_STATIONS.length;
  const tenths = Math.floor(meanHundredths / 10 + 0.5);
  const text = (tenths / 10).toFixed(1);
  return text.endsWith(".0") ? text.slice(0, -2) : text;
}

export function networkPM25Value(live: Record<ResidentStation, number>): number {
  return Number.parseFloat(networkPM25(live));
}
