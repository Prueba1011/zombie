import type { NotificationActionLabel } from "./selfActs";

/** The series the story purges. */
export const PURGE_STATION = "S6";
export const PURGE_DAY_LABEL = "11/28";
export const PURGE_SERIES_REF = "S6 11/28";

export const PURGE_JOB_ID = "PJ-0193";
export const SNAPSHOT_ID = "SNP-1128-S6";

/** The hour that the first Validate removes and the two that it holds. */
export const PURGED_HOUR = 3;
export const HELD_HOURS: readonly number[] = [4, 5];

/** The fixed order in which the Purge_Job removes hours. */
export const PURGE_JOB_REMOVAL_ORDER: readonly number[] = [2, 1, 0, 23, 22, 21, 20, 19, 18];

export const RESTORED_HOUR_VALUE = 61;

export const UNDO_PURGE_LABEL = "Undo purge";

export const PURGE_ASSESSMENT = {
  first: { item: "B-1" as const, description: "Alteration of published series S6 11/28 (1 h)", amountDollars: 750, ldaStation: "B-1", ldaValue: "$750" },
  holdClosed: {
    item: "B-1" as const,
    description: "Alteration of published series S6 11/28 (2 h)",
    amountDollars: 1500,
    ldaStation: "B-1",
    ldaValue: "$1,500",
  },
  job: (hourLabel: string) => ({
    item: "B-1" as const,
    description: `Alteration of published series S6 11/28 (1 h, purge job ${PURGE_JOB_ID}, ${hourLabel})`,
    amountDollars: 750,
    ldaStation: "B-1",
    ldaValue: "$750",
  }),
};

export const PURGE_EVENTS = {
  firstDepValue: "−1 h (03:00)",
  holdValue: "−2 h",
  holdClosedDepValue: "−2 h",
  jobDepValue: (hourLabel: string) => `−1 h (${hourLabel})`,
};

export const PURGE_RESULT = {
  applied: (depId: string, ldaId: string, hldId: string, hoursNow: number, mean: string) =>
    `Purge applied · 03:00 removed from the published series (${depId}). $750 assessed under B-1 (${ldaId}). Hours 04:00–05:00 on hold pending review (${hldId}). Series now ${hoursNow} of 24 hours · mean ${mean} µg/m³.`,
  holdClosed: (depId: string, ldaId: string) =>
    `Review hold HLD closed · 04:00–05:00 purged from the published series (${depId}). This cannot be undone. $1,500 assessed (${ldaId}).`,
};

export const PURGE_NOTIFICATION = {
  applied: {
    category: "bad" as const,
    title: "1 hour purged · S6 11/28",
    text: "03:00 was removed from the published series. $750 assessed under B-1. This purge can be undone.",
    action: "Undo" as NotificationActionLabel,
  },
  holdClosed: {
    category: "bad" as const,
    title: "Review hold closed",
    text: "S6 11/28 04:00–05:00 purged from the published series. This cannot be undone. $1,500 assessed under B-1.",
    action: "View" as NotificationActionLabel,
  },
  job: {
    category: "bad" as const,
    title: `Purge job ${PURGE_JOB_ID}`,
    text: (hourLabel: string) => `S6 11/28 ${hourLabel} removed from the published series. $750 assessed under B-1.`,
    action: "Undo" as NotificationActionLabel,
  },
};

export const UNDO_RESULT = {
  /** First attempt. */
  applied: (id: string) =>
    `Rollback applied (${id}) · 03:00 restored from snapshot ${SNAPSHOT_ID} as ${RESTORED_HOUR_VALUE} µg/m³ (source: S7 channel). The $750 assessment stays on the contract until review.`,
  /** Second attempt. */
  windowClosed: (id: string) =>
    `Rollback not applied (${id}). The rollback window for purge job ${PURGE_JOB_ID} closed 0.4 s ago.`,
  /** Third attempt. */
  locked: (id: string) => `Rollback not applied (${id}). Snapshot ${SNAPSHOT_ID} is locked by service session S-0001.`,
  /** Fourth attempt and every later one. */
  started: (id: string, missing: number) =>
    `Rollback started (${id})… restored 0 of ${missing} hours. The source rows no longer exist. Purge job ${PURGE_JOB_ID} is still running.`,
};

export const UNDO_NOTIFICATION = {
  applied: { category: "warn" as const, title: "Rollback applied" },
  failed: { category: "bad" as const, title: "Rollback failed" },
};
