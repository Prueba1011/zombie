import { scheduler } from "@/lib/engine/timerScheduler";

/** The clock of the Timer_Scheduler, so that a test can replace it. */
export const nowMs = (): number => scheduler.now();

/** Visitor-local 24-hour "HH:MM". */
export function formatHHMM(ms: number): string {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
