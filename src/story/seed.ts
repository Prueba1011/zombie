import type { EventCode } from "./eventCodeLegend";

/** Plain seed shapes. The Store types are structurally identical. */
export interface SeedEvent {
  id: string;
  code: EventCode;
  time: string;
  session: string;
  station: string;
  value: string;
  ref: string;
  via?: string;
}

export const FIRST_GENERATED_EVENT_SEQ = 4817;

export const SEED_EVENT: SeedEvent = {
  id: "EV-004812",
  code: "IMP",
  time: "11/28 08:14",
  session: "S-0001",
  station: "S6",
  value: "11/28 · 3 h",
  ref: "S7 channel",
};

export const SEED_NOTE_S0012 = {
  meta: "11/27 · 19:42 · EV-004811",
  text: "S6 was over 35 most of the 26th and 27th, worst at 07:00, 08:00 and 18:00 to 21:00. On Monday I'm filing the complaint with the air district about the warehouse trucks on Central Ave, with these hours. I wrote them down by hand at the clinic; I have no other copy. I never logged out. I didn't dare.",
};

export const SEED_TICKET = {
  id: "#2033",
  name: "Lupe Ortiz",
  role: "Host of S3",
  open: false,
  typing: false,
  messages: [
    {
      sender: "Lupe Ortiz",
      time: "11/27 18:02",
      text: "Battery on S3 replaced, it should be reporting again.",
    },
  ],
};

export const DEFAULT_ACTIVITY_SUBTITLE_PREFIX =
  "S-0001 service · open · S-0002 to S-0012 open, none ever logged out · S-0013 open";

/** Default Activity log subtitle for `n` events of S-0013. */
export function defaultActivitySubtitle(n: number): string {
  return `${DEFAULT_ACTIVITY_SUBTITLE_PREFIX} · ${n} events`;
}
