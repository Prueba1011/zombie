export type AqiCategory =
  | "Good"
  | "Moderate"
  | "Unhealthy for Sensitive Groups"
  | "Unhealthy"
  | "Very Unhealthy"
  | "Hazardous";

export interface AqiBand {
  category: AqiCategory;
  /** Inclusive upper bound; the last band is unbounded. */
  upperBound: number;
  color: string;
  /** Short key used in CSS and short labels. */
  key: "good" | "moderate" | "usg" | "unhealthy" | "very-unhealthy" | "hazardous";
}

export const AQI_BANDS: readonly AqiBand[] = [
  { category: "Good", upperBound: 9.0, color: "#22c55e", key: "good" },
  { category: "Moderate", upperBound: 35.4, color: "#eab308", key: "moderate" },
  { category: "Unhealthy for Sensitive Groups", upperBound: 55.4, color: "#f97316", key: "usg" },
  { category: "Unhealthy", upperBound: 125.4, color: "#ef4444", key: "unhealthy" },
  { category: "Very Unhealthy", upperBound: 225.4, color: "#a855f7", key: "very-unhealthy" },
  { category: "Hazardous", upperBound: Number.POSITIVE_INFINITY, color: "#9f1239", key: "hazardous" },
];

/** 24-hour PM2.5 NAAQS in µg/m³. */
export const NAAQS_24H = 35;

export function bandOf(value: number): AqiBand {
  for (const band of AQI_BANDS) {
    if (value <= band.upperBound) return band;
  }
  return AQI_BANDS[AQI_BANDS.length - 1];
}

export function classify(value: number): AqiCategory {
  return bandOf(value).category;
}

export function colorOf(category: AqiCategory): string {
  const band = AQI_BANDS.find((b) => b.category === category);
  return (band ?? AQI_BANDS[AQI_BANDS.length - 1]).color;
}

/** Color of the category that contains `value`. */
export function colorOfValue(value: number): string {
  return bandOf(value).color;
}
