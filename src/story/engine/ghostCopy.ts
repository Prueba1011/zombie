import type { NotificationActionLabel } from "./selfActs";

export const GHOST_EDIT = {
  station: "S6 11/28 19:00",
  hour: 19,
  fromValue: 52.3,
  toValue: 58.4,
  eventValue: "52.3 → 58.4",
};

export const GHOST_ASSESSMENT = {
  item: "B-2" as const,
  description: "Manual edit of sensor reading S6 11/28 19:00",
  amountDollars: 5000,
  ldaStation: "B-2",
  ldaValue: "$5,000",
};

export const INCIDENT_ID = "DI-2026-0193";

export const GHOST_INCIDENT =
  "DI-2026-0193 · manual edit of S6 11/28 19:00 by session S-0013 · reported to grantor (U.S. EPA)";

export const GHOST_NOTIFICATION = {
  category: "bad" as const,
  title: "Data integrity incident DI-2026-0193",
  text: "S6 11/28 19:00 changed from 52.3 to 58.4 under session S-0013. $5,000 assessed under B-2. Reported to the U.S. EPA.",
  action: "View" as NotificationActionLabel,
};
