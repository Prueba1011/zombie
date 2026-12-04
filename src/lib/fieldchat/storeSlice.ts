import type { FieldChatState } from "./types";

declare module "../state/store" {
  interface StoreState {
    /** Owned by Field_Chat. */
    fieldChat: FieldChatState;
  }
}

export function createFieldChatState(): FieldChatState {
  return {
    open: false,
    unread: 0,
    nextId: 1,
    log: [],
    queue: [],
    beats: { released: {}, ended: {}, dialogueEnded: false },
    silence: "idle",
    luisGoneAt: null,
    takeover: { introduced: false, secondLineAdded: false, visitorMessages: 0, pendingAnswers: [] },
    trapped: { flushed: false },
  };
}

/** The field that Field_Chat adds to the initial Store state. */
export function createFieldChatSlice(): { fieldChat: FieldChatState } {
  return { fieldChat: createFieldChatState() };
}
