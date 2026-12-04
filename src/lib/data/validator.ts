import { classify, NAAQS_24H, type AqiCategory } from "./aqi";
import {
  dayLabel,
  effectiveSeries,
  hourLabel,
  INITIAL_SERIES_OVERLAY,
  overlayKey,
  REPORT_DAY,
  type DayString,
  type SeriesOverlay,
  type StationCode,
} from "./readings";

export const MIN_VALID_HOURS = 18;
export const MIN_SPIKE_HOURS = 12;

export interface SeriesCheckResult {
  station: StationCode;
  day: DayString;
  hoursWithData: number;
  valid: boolean;
  /** Rounded to one decimal; present only when valid. */
  dailyMean?: number;
  aqiCategory?: AqiCategory;
  repeatedValueFlag?: { value: number; fromHour: number; toHour: number };
  spikeFlags: Array<{ value: number; hour: number }>;
  /** Only for S6 on the report day, while the overlay marks S7-channel hours. */
  s7ChannelSource?: { hours: number[] };
}

function hundredths(value: number): number {
  return Math.round(value * 100);
}

/**
 * Evaluates the Effective_Series of a station and day. Sums and the median use integer
 * hundredths so the same series always gives the same answer.
 */
/** A daily mean as the console prints it, always with one decimal ("45.0"), or "—" when there is none. */
export function formatMean(check: Pick<SeriesCheckResult, "valid" | "dailyMean">): string {
  return check.valid && check.dailyMean !== undefined ? check.dailyMean.toFixed(1) : "—";
}

export function seriesCheckWith(overlay: SeriesOverlay, day: DayString, station: StationCode): SeriesCheckResult {
  const hours = effectiveSeries(overlay, station, day);
  const present = hours.filter((h): h is typeof h & { value: number } => h.value !== null);
  const count = present.length;
  const valid = count >= MIN_VALID_HOURS;
  const result: SeriesCheckResult = { station, day, hoursWithData: count, valid, spikeFlags: [] };

  if (valid) {
    const sum = present.reduce((acc, h) => acc + hundredths(h.value), 0);
    // Mean in hundredths is sum / count; round half up to tenths with integers only.
    const tenths = Math.floor((sum + 5 * count) / (10 * count));
    result.dailyMean = tenths / 10;
    result.aqiCategory = classify(result.dailyMean);
  }

  // First run of 3 or more equal consecutive hours (a gap breaks the run).
  let runStart = 0;
  for (let i = 1; i <= present.length; i += 1) {
    const continues =
      i < present.length &&
      present[i].hour === present[i - 1].hour + 1 &&
      hundredths(present[i].value) === hundredths(present[i - 1].value);
    if (continues) continue;
    if (i - runStart >= 3) {
      result.repeatedValueFlag = {
        value: present[runStart].value,
        fromHour: present[runStart].hour,
        toHour: present[i - 1].hour,
      };
      break;
    }
    runStart = i;
  }

  if (count >= MIN_SPIKE_HOURS) {
    const sorted = present.map((h) => hundredths(h.value)).sort((a, b) => a - b);
    const mid = Math.floor(count / 2);
    // Twice the median, so an even count stays an integer.
    const twiceMedian = count % 2 === 1 ? sorted[mid] * 2 : sorted[mid - 1] + sorted[mid];
    for (const h of present) {
      // value > 1.8 * median  <=>  20 * value > 18 * twiceMedian
      if (20 * hundredths(h.value) > 18 * twiceMedian) {
        result.spikeFlags.push({ value: h.value, hour: h.hour });
      }
    }
  }

  if (station === "S6" && day === REPORT_DAY) {
    const s7 = overlay[overlayKey(station, day)]?.s7ChannelHours ?? [];
    if (s7.length > 0) result.s7ChannelSource = { hours: [...s7].sort((a, b) => a - b) };
  }

  return result;
}

/**
 * `seriesCheck(day, station)` of the spec. The overlay defaults to the initial one; callers that
 * hold the Store pass its current overlay.
 */
export function seriesCheck(
  day: DayString,
  station: StationCode,
  overlay: SeriesOverlay = INITIAL_SERIES_OVERLAY,
): SeriesCheckResult {
  return seriesCheckWith(overlay, day, station);
}

/** The Validator report lines for a result, in display order. */
export function reportLines(result: SeriesCheckResult): string[] {
  const label = `${result.station} ${dayLabel(result.day)}`;
  const lines: string[] = [];
  if (result.valid) {
    lines.push(`Series ${label}: valid · ${result.hoursWithData} of 24 hours with data.`);
    lines.push(
      `Daily mean ${formatMean(result)} µg/m³ · 24-h NAAQS ${NAAQS_24H} · AQI ${result.aqiCategory}.`,
    );
  } else {
    lines.push(`Series ${label}: not valid · ${result.hoursWithData} of 24 hours with data (minimum ${MIN_VALID_HOURS}).`);
  }
  if (result.repeatedValueFlag) {
    const { value, fromHour, toHour } = result.repeatedValueFlag;
    lines.push(`Flag · repeated value ${value} from ${hourLabel(fromHour)} to ${hourLabel(toHour)} (possible stuck sensor).`);
  }
  for (const spike of result.spikeFlags) {
    lines.push(`Flag · spike of ${spike.value} at ${hourLabel(spike.hour)}.`);
  }
  if (result.s7ChannelSource) {
    const hours = result.s7ChannelSource.hours;
    const n = hours.length;
    lines.push(`Source · ${n} ${n === 1 ? "hour" : "hours"} received through the S7 channel (${hours.map(hourLabel).join(", ")}).`);
  }
  return lines;
}

/** The Validator report as one text with line breaks. */
export function reportText(result: SeriesCheckResult): string {
  return reportLines(result).join("\n");
}
