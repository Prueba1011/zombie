import type { EventCode } from "../eventCodeLegend";

/** The label of one of the five Notification actions. */
export type NotificationActionLabel = "Open inbox" | "View" | "Open notes" | "View runbook" | "Undo";

export type NotificationCategoryName = "bad" | "warn" | "msg" | "ok";

export interface SelfActDefinition {
  code: EventCode;
  station: string;
  value: string;
  ref: string;
  via: string;
}

/** The three Self_Acts in the order they run: EXP, QRY, PUB. */
export const SELF_ACTS: readonly [SelfActDefinition, SelfActDefinition, SelfActDefinition] = [
  { code: "EXP", station: "* 11/28", value: "", ref: "", via: "click at (412, 288) · Export CSV" },
  { code: "QRY", station: "S7 11/28", value: "", ref: "", via: "click at (230, 214) · Show readings" },
  { code: "PUB", station: "S6 11/28", value: "draft", ref: "", via: "click at (518, 176) · Publish alert" },
];

/** The first Self_Act charges B-5 and raises this Notification, with no action. */
export const SELF_ACT_EXPORT = {
  assessment: {
    item: "B-5" as const,
    description: "Export of restricted dataset * 11/28",
    amountDollars: 500,
    ldaStation: "B-5",
    ldaValue: "$500",
  },
  notification: {
    category: "warn" as NotificationCategoryName,
    title: "Export completed",
    text: (eventId: string) =>
      `Restricted export ${eventId} (* 11/28) ran under session S-0013. $500 assessed under B-5.`,
    action: "View" as NotificationActionLabel,
  },
};
