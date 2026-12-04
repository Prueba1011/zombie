import { ANALYTICS_LINES, ANALYTICS_STAMP } from "./analyticsLines";

export const CAMERA_ALERT = {
  title: "Camera alert · CAM-S6-01 · Central Ave",
  stamp: "2019-03-14 03:00:00",
  openStationsButton: "Open Stations",
  acknowledgeButton: "Acknowledge",
  /** Event of the Acknowledge press. */
  ack: { station: "CAM-S6-01", value: "acknowledged", ref: "camera alert" },
  backdrop: "rgba(2,6,23,.62)",
  lineColor: "#fca5a5",
  maxWidthPx: 720,
} as const;

/** The accessible name of the video element, wherever it is mounted. */
export const LIVE_FEED_NAME = "Live camera feed CAM-S6-01";

export const LIVE_TILE = {
  badge: "LIVE",
  caption: "Live · latest frame",
  inAlert: "Live view open in camera alert",
  refreshButton: "Refresh frame",
} as const;

function stamped(text: string): string {
  return `${ANALYTICS_STAMP} · ${text}`;
}

const BLADE = ANALYTICS_LINES[3].text;
const IR = ANALYTICS_LINES[4].text;
const RED = ANALYTICS_LINES[5].text;

/** The alert text at stage 4. */
export const ALERT_LINES_STAGE4: readonly string[] = [stamped(BLADE)];

export const S7_RESUMED_LINE = "Station S7 resumed reporting.";

/** The alert text at stage 5: the stage 4 line, the two stage 5 analytics lines and the S7 line. */
export const ALERT_LINES_STAGE5: readonly string[] = [stamped(BLADE), stamped(IR), stamped(RED), S7_RESUMED_LINE];
