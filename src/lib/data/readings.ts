import readingsJson from "../../../assets/data/readings.json";
import {
  STATION_CATALOGUE,
  STATION_CODES,
  type StationCode,
  type StationInfo,
} from "@/story/stations";

export type { StationCode, StationInfo };
export { STATION_CODES };

/** A day as stored in readings.json, "2026-11-28". */
export type DayString = string;

export interface ReadingsData {
  unit: string;
  days: DayString[];
  stations: StationCode[];
  readings: Record<DayString, Record<StationCode, Array<number | null>>>;
}

export const READINGS = readingsJson as unknown as ReadingsData;

export const DAYS: readonly DayString[] = READINGS.days;
export const REPORT_DAY: DayString = "2026-11-28";
export const STATIONS: readonly StationInfo[] = STATION_CATALOGUE;

export function stationInfo(code: StationCode): StationInfo {
  return STATION_CATALOGUE.find((s) => s.code === code) as StationInfo;
}

/** "2026-11-28" -> "11/28" */
export function dayLabel(day: DayString): string {
  const [, month, date] = day.split("-");
  return `${month}/${date}`;
}

/** "2026-11-28" -> "Sat 11/28/2026" */
export function dayLongLabel(day: DayString): string {
  const [year, month, date] = day.split("-").map(Number);
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const weekday = names[new Date(Date.UTC(year, month - 1, date)).getUTCDay()];
  return `${weekday} ${String(month).padStart(2, "0")}/${String(date).padStart(2, "0")}/${year}`;
}

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export interface SeriesOverlayEntry {
  /** Purged hours: they leave the Effective_Series. */
  removedHours?: number[];
  /** Hours on review hold: they also leave the Effective_Series. */
  heldHours?: number[];
  /** Source tag only. */
  s7ChannelHours?: number[];
  /** Hour index to replacement value (edits and restores). */
  valueOverrides?: Record<number, number>;
}

export type OverlayKey = `${StationCode}|${DayString}`;
export type SeriesOverlay = Record<string, SeriesOverlayEntry>;

export function overlayKey(station: StationCode, day: DayString): OverlayKey {
  return `${station}|${day}`;
}

/** S6 11/28: hours 06:00 to 08:00 arrived through the S7 channel, hour 19:00 holds 52.3. */
export const INITIAL_SERIES_OVERLAY: SeriesOverlay = {
  [overlayKey("S6", REPORT_DAY)]: {
    s7ChannelHours: [6, 7, 8],
    valueOverrides: { 19: 52.3 },
  },
};

export type HourStatus = "s7" | "purged" | "held" | null;

export interface EffectiveHour {
  hour: number;
  /** Null when missing, purged or held. */
  value: number | null;
  /** The value before purge or hold, for the dashed outline of purged hours. */
  originalValue: number | null;
  status: HourStatus;
}

export function rawSeries(station: StationCode, day: DayString): Array<number | null> {
  return READINGS.readings[day]?.[station] ?? new Array<number | null>(24).fill(null);
}

/** The hourly values of a station and day with the Series_Overlay applied. */
export function effectiveSeries(overlay: SeriesOverlay, station: StationCode, day: DayString): EffectiveHour[] {
  const raw = rawSeries(station, day);
  const entry = overlay[overlayKey(station, day)] ?? {};
  const removed = new Set(entry.removedHours ?? []);
  const held = new Set(entry.heldHours ?? []);
  const s7 = new Set(entry.s7ChannelHours ?? []);
  const overrides = entry.valueOverrides ?? {};
  const hours: EffectiveHour[] = [];
  for (let hour = 0; hour < 24; hour += 1) {
    const stored = raw[hour] ?? null;
    const original = hour in overrides ? overrides[hour] : stored;
    const off = removed.has(hour) || held.has(hour);
    let status: HourStatus = null;
    if (s7.has(hour)) status = "s7";
    else if (removed.has(hour)) status = "purged";
    else if (held.has(hour)) status = "held";
    hours.push({ hour, value: off ? null : original, originalValue: original, status });
  }
  return hours;
}
