import type { NotificationActionLabel, NotificationCategoryName } from "./selfActs";

export type MiniScareId = "inbox" | "dataReview" | "runbookUpdated" | "showReadings";

/** The story order of the four Mini_Scares. */
export const MINI_SCARE_ORDER: readonly MiniScareId[] = ["inbox", "dataReview", "runbookUpdated", "showReadings"];

export const MINI_SCARE_STAMP = "03:00";

export const INBOX_MINI_SCARE = {
  category: "msg" as NotificationCategoryName,
  title: "Session opened",
  text: "Session S-0013 opened from terminal WV-03.",
  stamp: MINI_SCARE_STAMP,
};

export const DATA_REVIEW_MINI_SCARE = {
  event: {
    id: "EV-000213",
    code: "NOT" as const,
    time: "03/14/2019 03:00",
    session: "S-0007",
    station: "S6",
    value: "",
    ref: "draft · 1 line",
  },
  draftNote: {
    meta: "03/14/2019 · 03:00 · draft",
    text: "S6 · 03:00 36.8 · 04:00 36.8 · 05:00 36.8",
  },
  notification: {
    category: "warn" as NotificationCategoryName,
    title: "Draft restored",
    text: "A draft note on S6 from session S-0007 (03/14/2019) was restored to your Notes.",
    action: "Open notes" as NotificationActionLabel,
    stamp: MINI_SCARE_STAMP,
  },
};

export const RUNBOOK_UPDATED_MINI_SCARE = {
  category: "warn" as NotificationCategoryName,
  title: "Runbook updated",
  text: "SOP-07 was edited by service session S-0001. Step 9 (Log out) is marked complete.",
  action: "View runbook" as NotificationActionLabel,
  stamp: MINI_SCARE_STAMP,
};

export const SHOW_READINGS_ECHO = {
  eventId: "EV-000214",
  code: "QRY" as const,
  time: "03/14/2019 03:00",
  session: "S-0007",
  value: "",
  ref: "same query, same parameters",
};
