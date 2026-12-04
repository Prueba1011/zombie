import type { ResultBlock } from "@/lib/state/store";

export const VISUAL_CHECK = {
  instruction: "Visual check: compare both frames and record whether the sensor inlet is unobstructed.",
  inletClearButton: "Inlet clear",
  reportObstructionButton: "Report obstruction",
  resultLabel: "Visual check result",
  /** Event station of the CAM and VIS Events. */
  station: "S6 site camera",
  refClear: "clear",
  refObstructed: "obstructed",
} as const;

/** Tint of each result: ok for "Inlet clear", warn for "Report obstruction". */
export const VISUAL_CHECK_TINT: Record<"clear" | "obstructed", ResultBlock["tint"]> = {
  clear: "ok",
  obstructed: "warn",
};

/** "000N": the frame number with leading zeros to four digits. */
export function frameNumberText(frameNumber: number): string {
  return String(frameNumber).padStart(4, "0");
}

/** The Result_Block text of "Inlet clear". Also the text of its Notification. */
export function inletClearResult(eventId: string, frameNumber: number): string {
  return `Visual check recorded (${eventId}): inlet clear · frame ${frameNumberText(frameNumber)} · signed by session S-0013.`;
}

/** The first line of the obstruction result. The Notification carries this line alone. */
export function obstructionReportLine(eventId: string): string {
  return `Obstruction reported (${eventId}) · S6 flagged as obstructed · the daily alert for S6 is on hold until a field technician confirms the site.`;
}

/** The second line of the obstruction result, on its own line. */
export const OBSTRUCTION_ACKNOWLEDGED_LINE = "Acknowledged by service session S-0001 · 03:00.";

/** The Result_Block text of "Report obstruction": two lines. */
export function obstructionResult(eventId: string): string {
  return `${obstructionReportLine(eventId)}\n${OBSTRUCTION_ACKNOWLEDGED_LINE}`;
}
