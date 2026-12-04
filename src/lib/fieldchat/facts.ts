import type { StoreState } from "@/lib/state/store";
import { ALREADY_TYPED_COUNT, CAMERA_NOW, CHAT_FACTS, RECENT_CHAT_COUNT } from "@/story/fieldchat/facts";
import { phaseOf } from "./selectors";
import type { ChatMessage, Phase } from "./types";

/** The `facts` of a Reply_Request. Requirement 14. */
export interface ChatFacts {
  phase: Phase;
  place: string;
  camera_now: string;
  analyst: string;
  inlet_check: string;
  already_typed: string[];
}

export interface ReplyRequest {
  question: string;
  facts: ChatFacts;
  recent_chat: string[];
}

function cameraNow(stage: number): string {
  const clamped = Math.min(5, Math.max(0, Math.trunc(stage))) as 0 | 1 | 2 | 3 | 4 | 5;
  return CAMERA_NOW[clamped];
}

/** The last 8 lines of Luis, in the order in which they appeared. */
export function buildAlreadyTyped(log: readonly ChatMessage[]): string[] {
  return log
    .filter((message) => message.sender === "luis")
    .slice(-ALREADY_TYPED_COUNT)
    .map((message) => message.text);
}

/** The last 6 messages as "Name: text". Pass the log as it was before the message of the request. */
export function buildRecentChat(log: readonly ChatMessage[]): string[] {
  return log.slice(-RECENT_CHAT_COUNT).map((message) => `${message.name}: ${message.text}`);
}

export function buildFacts(state: StoreState): ChatFacts {
  return {
    phase: phaseOf(state),
    place: CHAT_FACTS.place,
    camera_now: cameraNow(state.cameraStage),
    analyst: CHAT_FACTS.analyst,
    inlet_check: CHAT_FACTS.inletCheck,
    already_typed: buildAlreadyTyped(state.fieldChat.log),
  };
}
