/** The six lines of the logout result, one per sentence. */
export const LOGOUT_RESULT_LINES = {
  loggedOut: (lgoId: string) => `Session S-0013 logged out (${lgoId}).`,
  serviceNow: "It is now the console's service session.",
  previous: "Previous service session S-0001: closed and deleted with its data.",
  deleted: (notes: number) =>
    `Deleted: series S1–S7 from 03/14/2019 to 11/28/2026 (2,817 days), ${notes} saved note(s), 48,213 events.`,
  irreversible: "This action cannot be undone.",
  closed: (total: string) => `Contract WV-2025-0417 closed with ${total} in assessments.`,
};

/** How many lines of the logout result the "Logged out" Notification carries. */
export const LOGOUT_NOTIFICATION_LINE_COUNT = 3;

export const LOGGED_OUT_NOTIFICATION_TITLE = "Logged out";

export const LOGGED_OUT_MODAL = { title: "Logged out", body: "", button: "OK" };

export const ENDGAME_BANNER = (lgoId: string) =>
  `The network has no data left: logging out session S-0013 (${lgoId}) deleted series S1–S7 from 03/14/2019 to 11/28/2026.`;

export const ENDGAME_SUBTITLE = (n: number) =>
  `S-0001 service · deleted · S-0002 to S-0012 open, none ever logged out · S-0013 service · ${n} events`;

export const ENDGAME_EVENTS = {
  lgo: { code: "LGO" as const, session: "S-0001", station: "—", value: "OK", ref: "" },
  del: { code: "DEL" as const, session: "S-0001", station: "S1–S7", value: "2817 days", ref: "series 2019–2026" },
};

export const ENDGAME_CLOSING_LINES = ["Thank you.", "S-0013 will be the new guest locked in here."] as const;

export const ENDGAME_NOTIFICATION_SENDER = "Service session S-0001";
export const ENDGAME_NOTIFICATION_STAMP = "03:00";

export const TRANSFERRED_SESSION_TEXT = "Session S-0013 is now the console's service session.";

export const SESSION_TRANSFERRED_NOTIFICATION = {
  category: "warn" as const,
  title: "Session transferred",
  text: "Session S-0013 is the console's service session.",
};
