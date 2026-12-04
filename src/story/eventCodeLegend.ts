export type EventCode =
  | "DEP"
  | "EDT"
  | "DEL"
  | "LDA"
  | "IMP"
  | "HND"
  | "CAM"
  | "QRY"
  | "VAL"
  | "HLD"
  | "RBK"
  | "EXP"
  | "NOT"
  | "AST"
  | "PUB"
  | "SMS"
  | "VIS"
  | "ACK"
  | "LGO";

/** All nineteen Event_Codes with their legend words, in legend order. */
export const EVENT_CODE_LEGEND: ReadonlyArray<{ code: EventCode; meaning: string }> = [
  { code: "QRY", meaning: "query" },
  { code: "VAL", meaning: "validation" },
  { code: "HLD", meaning: "review hold" },
  { code: "DEP", meaning: "purge" },
  { code: "RBK", meaning: "rollback" },
  { code: "EXP", meaning: "export" },
  { code: "NOT", meaning: "note" },
  { code: "AST", meaning: "field chat" },
  { code: "PUB", meaning: "publication" },
  { code: "SMS", meaning: "reply" },
  { code: "IMP", meaning: "import" },
  { code: "EDT", meaning: "edit" },
  { code: "HND", meaning: "session handoff" },
  { code: "CAM", meaning: "camera refresh" },
  { code: "VIS", meaning: "visual check" },
  { code: "ACK", meaning: "alert acknowledged" },
  { code: "LDA", meaning: "assessment" },
  { code: "LGO", meaning: "log out" },
  { code: "DEL", meaning: "deletion" },
];

export const EVENT_CODES: readonly EventCode[] = EVENT_CODE_LEGEND.map((entry) => entry.code);

/** "QRY query · VAL validation · ... · DEL deletion." */
export const EVENT_LEGEND_TEXT = `${EVENT_CODE_LEGEND.map((e) => `${e.code} ${e.meaning}`).join(" · ")}.`;

export type EventChipColor = "red" | "amber" | "violet" | "gray";

export function chipColorOf(code: EventCode): EventChipColor {
  if (code === "DEP" || code === "EDT" || code === "DEL") return "red";
  if (code === "LDA") return "amber";
  if (code === "IMP" || code === "HND" || code === "CAM") return "violet";
  return "gray";
}
