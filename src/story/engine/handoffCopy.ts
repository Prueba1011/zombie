export const HANDOFF_DIALOG = {
  title: "Session handoff requested",
  body: "Service session S-0001 is requesting control of session S-0013 to finish pending jobs (PJ-0193, EXP, PUB draft). Requested 03/14/2019 03:00 · expires in 30 s.",
  buttons: ["Deny", "Allow"] as const,
};

export const HANDOFF_EVENT = { code: "HND" as const, station: "S-0013 → S-0001", value: "granted" };

export const HANDOFF_NOTIFICATION = {
  category: "bad" as const,
  title: "Handoff accepted",
  text: (eventId: string) =>
    `Control of session S-0013 is now shared with S-0001 (${eventId}). Pending jobs will run under your session.`,
};
