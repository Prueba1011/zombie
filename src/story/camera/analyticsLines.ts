import type { CameraStage } from "./stages";

export const ANALYTICS_TITLE = "Video analytics · CAM-S6-01";
export const ANALYTICS_STAMP = "03:00:00";
export const ANALYTICS_RED = "#dc2626";

export interface AnalyticsLine {
  /** The Camera_Stage that reveals the line. */
  stage: CameraStage;
  text: string;
  /** The last three lines show in red. */
  red: boolean;
}

/** The six Analytics_Lines in the order of the list. Stage 3 has none: it shows what stage 2 shows. */
export const ANALYTICS_LINES: readonly AnalyticsLine[] = [
  { stage: 0, text: "Person detected · fence line · 0.94", red: false },
  { stage: 1, text: "Person at S6 enclosure · inlet occluded · 0.97", red: false },
  { stage: 2, text: "Person at lens · 0.3 m · 0.99", red: false },
  { stage: 4, text: "Object: blade · 0.91 · person leaving zone A", red: true },
  { stage: 5, text: "IR cut filter off · color mode · auto-zoom: S6 enclosure", red: true },
  { stage: 5, text: 'Red liquid on S6 inlet, running down the pole · text read: "S7" · 0.88', red: true },
];
