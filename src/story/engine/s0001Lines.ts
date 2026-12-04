export type OwnLineTrigger = "obstruction" | "inletClear" | "note" | "undoRestore" | "publish";

/** The five lines of S-0001 that belong to one recorded action, each used once. */
export const OWN_LINES: Record<OwnLineTrigger, string> = {
  obstruction: "It reported me. So I came closer.",
  inletClear: "It said the inlet was clear. So I came closer.",
  note: "It writes like it's sure.",
  undoRestore: "It tried to fix it. 03:00 came back. From S7.",
  publish: "It went out under its name.",
};

export type PoolCondition = "none" | "purgeApplied" | "hasAssessment";

export interface PoolLine {
  text: string;
  condition: PoolCondition;
}

/** The seven pool lines, in the order of the pool. */
export const POOL_LINES: readonly PoolLine[] = [
  { text: "Goes straight to what it was told, never looks around. Not a resident. An agent.", condition: "none" },
  { text: "06:00, 07:00 and 08:00 at S6 came in through S7. It's the only channel I have left.", condition: "none" },
  { text: "Didn't even read what the button does. Keeps obeying. Good for me.", condition: "purgeApplied" },
  { text: "Every click goes on its user's contract.", condition: "hasAssessment" },
  { text: "S-0012 never logged out. Still open since the 27th.", condition: "none" },
  { text: "It'll take my place soon.", condition: "none" },
  { text: "Almost out.", condition: "none" },
];

export const RELOAD_LINE = "It reloaded the page. What's deleted stays deleted. So do the charges.";
