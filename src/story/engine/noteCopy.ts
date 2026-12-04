import type { NotificationActionLabel } from "./selfActs";

/** Appended to a note saved while Tension is 2 or more. */
export const NOTE_REWRITE_SUFFIX = " I never logged out. I didn't dare.";

/** Added to the meta of the visitor's note when the overwrite is revealed. */
export const NOTE_BOARD_SUFFIX = " · posted to the neighborhood board";

export const NOTE_OVERWRITE_REFERENCE = "replaces EV-004811";

export const GHOST_NOTE_META = "03/14/2019 · 03:00 · EV-000213";

export const NOTE_ASSESSMENT = {
  item: "B-3" as const,
  description: "Overwrite of another user's record (S-0012, EV-004811)",
  amountDollars: 1500,
  ldaStation: "B-3",
  ldaValue: "$1,500",
};

export const NOTE_OVERWRITE_NOTIFICATION = {
  category: "bad" as const,
  title: "Note replaced another user's record",
  text: (noteEventId: string) =>
    `Your note ${noteEventId} replaced S-0012's note (EV-004811), which could not be archived, and was posted to the neighborhood board (340 contacts). $1,500 assessed under B-3.`,
  action: "View" as NotificationActionLabel,
};
