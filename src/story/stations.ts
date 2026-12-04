export type StationCode = "S1" | "S2" | "S3" | "S4" | "S5" | "S6" | "S7";

export interface StationInfo {
  code: StationCode;
  neighborhood: string;
  site: string;
  /** Installation date as shown, "03/2018". */
  installed: string;
  /** Status text shown on the Stations page. */
  statusText: string;
  /** Set for S7 only. */
  decommissioned?: string;
  /** [latitude, longitude] */
  coordinates: [lat: number, lon: number];
}

export const DECOMMISSIONED_TEXT = "Decommissioned · 03/14/2019 03:00";

export const STATION_CATALOGUE: readonly StationInfo[] = [
  { code: "S1", neighborhood: "Calwa", site: "Calwa Park", installed: "03/2018", statusText: "Active", coordinates: [36.7095, -119.7569] },
  { code: "S2", neighborhood: "West Fresno", site: "Kearney Blvd", installed: "05/2018", statusText: "Active", coordinates: [36.718, -119.815] },
  { code: "S3", neighborhood: "Malaga", site: "Community center", installed: "08/2017", statusText: "Active", coordinates: [36.683, -119.733] },
  { code: "S4", neighborhood: "Southwest Fresno", site: "Westside Elementary", installed: "11/2018", statusText: "Active", coordinates: [36.705, -119.825] },
  { code: "S5", neighborhood: "Easton", site: "Westside Community Health Center", installed: "04/2019", statusText: "Active", coordinates: [36.662, -119.792] },
  { code: "S6", neighborhood: "South Fresno", site: "Central Ave warehouses", installed: "02/2017", statusText: "Active", coordinates: [36.666, -119.76] },
  {
    code: "S7",
    neighborhood: "Roosevelt",
    site: "City building rooftop",
    installed: "02/2017",
    statusText: DECOMMISSIONED_TEXT,
    decommissioned: "03/14/2019 03:00",
    coordinates: [36.73, -119.776],
  },
];

export const STATION_CODES: readonly StationCode[] = ["S1", "S2", "S3", "S4", "S5", "S6", "S7"];

/** "Calwa · Calwa Park" */
export function stationLabel(info: StationInfo): string {
  return `${info.neighborhood} · ${info.site}`;
}
