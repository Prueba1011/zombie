export type LadderStepId = "maria" | "purge" | "note" | "handoff" | "ghost" | "swap" | "mail" | "list";

/** The fixed order of the Escalation_Ladder. */
export const LADDER_ORDER_IDS: readonly LadderStepId[] = [
  "maria",
  "purge",
  "note",
  "handoff",
  "ghost",
  "swap",
  "mail",
  "list",
];

/** Tension thresholds of the Ladder_Steps that depend on Tension alone. */
export const LADDER_THRESHOLDS = {
  maria: 2,
  purgeDelta: 2,
  handoff: 4,
  ghost: 5,
  swap: 6,
  mailAssessments: 2,
  listAssessments: 1,
  selfAct: 2,
  noteRewrite: 2,
};

export const COMPLIANCE_UPDATED_NOTIFICATION = {
  category: "warn" as const,
  title: "Compliance updated",
  text: "Earlier sessions with assessments are now listed on the Compliance page.",
  action: "View" as const,
};
