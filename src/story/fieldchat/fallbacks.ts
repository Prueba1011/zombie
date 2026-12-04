import type { Phase } from "./facts";

/**
 * A rule of the client fallback. It matches when the Phase is in `phases` (when given) and the
 * text of the Visitor holds one of `keywords` as a whole word (when given). The first matching rule
 * wins. Requirement 19.
 */
export interface FallbackRule {
  phases?: readonly Phase[];
  keywords?: readonly string[];
  reply: string;
}

export const FALLBACK_RULES: readonly FallbackRule[] = [
  {
    phases: ["hiding"],
    keywords: ["real", "person", "human", "bot", "ai"],
    reply: "i dont care what u are. pls just tell me where he is",
  },
  {
    phases: ["hiding"],
    keywords: ["911", "police", "call", "phone"],
    reply: "i cant, no signal. only this terminal works",
  },
  { phases: ["hiding"], reply: "is he still on the cam? where is he" },
  { phases: ["at_van"], reply: "thats not me. im at the van. is he still there?" },
  { keywords: ["release", "code"], reply: "code goes out after my site check. not done yet" },
  {
    keywords: ["average", "mean", "peak", "number", "reading", "data"],
    reply: "idk the numbers, im just the field guy",
  },
  { phases: ["parked", "walking", "at_van", "hiding"], reply: "ok 👍" },
  { phases: ["driving"], reply: "on my way, like 5 min out" },
];
