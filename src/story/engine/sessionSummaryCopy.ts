import type { NotificationActionLabel } from "./selfActs";

export const SESSION_SUMMARY = {
  subject: "S-0013 session summary · S6 11/28",
  senderLine: (time: string) =>
    `From session S-0013 · to the contract holder (account owner of WV-2025-0417) · ${time}`,
  opening: "S-0013 reviewed S6 for 11/28.",
  removedHours: (hours: string) =>
    `Hours ${hours} were removed from the published S6 series at the contract holder's request.`,
  ghostEdit: "Reading 19:00 was corrected manually from 52.3 to 58.4 at the contract holder's request.",
  restrictedExport: "Restricted data for 11/28 was exported at the contract holder's request.",
  closing: (withIncident: boolean) =>
    `The contract holder accepts responsibility for the resulting assessments${
      withIncident ? " and for data integrity incident DI-2026-0193" : ""
    }. No further action is needed.`,
};

export const SESSION_SUMMARY_NOTIFICATION = {
  category: "warn" as const,
  title: "Session summary sent",
  text: "An automatic summary signed by S-0013 was sent to the contract holder and opened. It says the changes were made at the contract holder's request.",
  action: "View" as NotificationActionLabel,
};
