/** The lines the terminal writes outside the typing queue. Requirements 15 and 20. */
export const TAKEOVER_LINES = {
  first: "I did it.",
  second: "Check the sensors.",
} as const;

/** The answers to a message of the Visitor after the Takeover: the first text, then every other. */
export const TAKEOVER_ANSWERS = {
  first: "He can't answer you.",
  other: "…",
} as const;
