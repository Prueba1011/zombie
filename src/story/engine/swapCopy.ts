import type { NotificationActionLabel } from "./selfActs";

export const SWAP_VIA = "click at (412, 288) · Export CSV";
export const SWAP_STATION = "* 11/28";

export const EXPORT_ASSESSMENT = {
  item: "B-5" as const,
  description: (stationRef: string) => `Export of restricted dataset ${stationRef}`,
  amountDollars: 500,
  ldaStation: "B-5",
  ldaValue: "$500",
};

/** The chosen-day export of the Export CSV button, with its charge. */
export const EXPORT_CHARGE_SUFFIX = " $500 assessed under B-5.";

export const SWAP_RESULT = (eventId: string) =>
  `Export ${eventId} completed: 7 columns, 24 rows. $500 assessed under B-5.`;

export const SWAP_NOTIFICATION = {
  category: "warn" as const,
  title: "Export completed",
  text: (eventId: string) => `Export ${eventId} ran from Show readings. $500 assessed under B-5.`,
  action: "View" as NotificationActionLabel,
};
