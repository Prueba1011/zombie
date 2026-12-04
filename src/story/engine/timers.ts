/** The fixed names and durations of the engine's timers. */
export const TIMER = {
  heartbeat: { name: "heartbeat", ms: 20_000 },
  selfAct: { name: "self-act-delay", ms: 3_000 },
  parentFirstMessage: { name: "parent-ticket-first-message", ms: 3_000 },
  miniScareInbox: { name: "mini-scare-inbox", ms: 2_500 },
  miniScareDataReview: { name: "mini-scare-data-review", ms: 2_500 },
  runbookUpdatedAfterHandoff: { name: "runbook-updated", ms: 5_000 },
  runbookUpdatedAfterVisit: { name: "runbook-updated", ms: 1_500 },
  s0001VoiceStart: { name: "s0001-voice-start", ms: 8_000 },
} as const;
