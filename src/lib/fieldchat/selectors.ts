import type { StoreState } from "@/lib/state/store";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import { formatHHMM, nowMs } from "./clock";
import type { ChatMode, Phase } from "./types";

/**
 * The Phase of Luis, from the starts of the beats: a message sent while he types a beat already
 * carries the Phase of that beat. Requirement 14.1.
 */
export function phaseOf(state: StoreState): Phase {
  const started = state.fieldChat.beats.released;
  if (started.panic !== undefined) return "hiding";
  if (started.who !== undefined) return "at_van";
  if (started.walk !== undefined) return "walking";
  if (started.hello !== undefined) return "parked";
  return "driving";
}

/** A line is waiting to be typed, or the silence step shows the typing state with no line. */
export function typingActive(state: StoreState): boolean {
  return state.fieldChat.queue.length > 0 || state.fieldChat.silence === "typing";
}

/** From the end of the beat dark (or the end of Luis's dialogue) until the Takeover exists. */
export function silentWindowOpen(state: StoreState): boolean {
  if (state.takeoverTime !== null || state.transferredSession.active) return false;
  return state.fieldChat.beats.ended.dark !== undefined || state.luisGone;
}

export function chatMode(state: StoreState): ChatMode {
  if (state.transferredSession.active) return "trapped";
  if (state.takeoverTime !== null) return "takeover";
  return "normal";
}

export function statusLine(state: StoreState): { text: string; dot: "green" | "red" | "none" } {
  const mode = chatMode(state);
  const typing = typingActive(state);
  if (mode === "trapped") return { text: CHAT_COPY.status.trapped, dot: "none" };
  if (mode === "takeover") {
    return { text: typing ? CHAT_COPY.status.takeoverTyping : CHAT_COPY.status.takeover, dot: "red" };
  }
  return { text: typing ? CHAT_COPY.status.normalTyping : CHAT_COPY.status.normal, dot: typing ? "none" : "green" };
}

/** What the Peek_Card shows, or null while it is hidden. Requirement 7. */
export function peekModel(state: StoreState): { nameLine: string; text: string } | null {
  const chat = state.fieldChat;
  if (chat.open) return null;
  const typing = typingActive(state);
  if (chat.unread <= 0 && !typing) return null;

  // An unread line shows its text, so the card always carries the latest line; the typing state
  // shows only while nothing new is waiting to be read.
  if (chat.unread > 0) {
    for (let index = chat.log.length - 1; index >= 0; index -= 1) {
      const message = chat.log[index];
      if (message.sender === "luis") {
        return { nameLine: `${CHAT_COPY.luisName} · ${message.time}`, text: message.text };
      }
    }
  }
  if (typing) {
    const text = chatMode(state) === "takeover" ? CHAT_COPY.status.takeoverTyping : CHAT_COPY.typingText;
    return { nameLine: `${CHAT_COPY.luisName} · ${formatHHMM(nowMs())}`, text };
  }
  return null;
}
