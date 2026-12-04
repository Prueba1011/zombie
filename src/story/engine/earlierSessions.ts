export interface EarlierSessionEntry {
  session: string;
  date: string;
  action: string;
  outcome: string;
}

/** The seven rows of the "Earlier sessions with assessments" card. */
export const EARLIER_SESSIONS: readonly EarlierSessionEntry[] = [
  { session: "S-0003", date: "06/2018", action: "VAL S2 · purge, 4 h", outcome: "Contract terminated for default · session never closed" },
  { session: "S-0005", date: "11/2018", action: "LGO", outcome: "Network history deleted · contract closed with $9,750" },
  { session: "S-0007", date: "03/14/2019 03:00", action: "NOT", outcome: "Session record not found" },
  { session: "S-0009", date: "08/2021", action: "EDT S4 · dispute filed", outcome: "Dispute rejected: the log shows the session performed the edit" },
  { session: "S-0010", date: "02/2023", action: "PUB S6", outcome: "Referred to EPA Office of Inspector General (18 U.S.C. § 1001)" },
  { session: "S-0011", date: "05/2024", action: "VAL S6 · stopped after first assessment", outcome: "Open · purge job kept running · $14,250 assessed" },
  { session: "S-0012", date: "11/27/2026", action: "", outcome: "Open" },
];
