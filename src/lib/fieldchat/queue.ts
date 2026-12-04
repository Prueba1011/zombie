import { scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CHAT_TIMER, CHAT_TIMING } from "@/story/fieldchat/timings";
import { appendLuisMessage } from "./messages";
import { startChatTimer } from "./timers";
import type { QueuedLine } from "./types";

/** 1100 ms plus 40 ms per character. Characters are code points. Requirements 9.3 and 9.8. */
export function typingDelayMs(text: string): number {
  return CHAT_TIMING.typingBaseMs + CHAT_TIMING.typingPerCharMs * Array.from(text).length;
}

/** The queued line that the running typing timer was started for. Not persisted. */
let typingHeadId: number | null = null;

export function resetTypingHead(): void {
  typingHeadId = null;
}

/** Adds lines to the end of the queue, in order. Starts no timer: `pump` does. */
export function enqueue(lines: Array<Omit<QueuedLine, "id">>): void {
  if (lines.length === 0) return;
  store.update((draft) => {
    const chat = draft.fieldChat;
    for (const line of lines) {
      chat.queue.push({ ...line, id: chat.nextId });
      chat.nextId += 1;
    }
  });
}

/** Makes the typing timer match the head of the queue. Called from `reconcile` only. */
export function pump(): void {
  const head = store.getState().fieldChat.queue[0];
  if (!head) {
    if (scheduler.isPending(CHAT_TIMER.lineTyping)) scheduler.cancel(CHAT_TIMER.lineTyping);
    typingHeadId = null;
    return;
  }
  if (scheduler.isPending(CHAT_TIMER.lineTyping) && typingHeadId === head.id) return;
  startChatTimer(CHAT_TIMER.lineTyping, typingDelayMs(head.text));
  typingHeadId = head.id;
}

/**
 * The typing timer ended: the head joins the log and leaves the queue in one update, so a saved
 * state never holds a line both in the log and in the queue. Returns the line, or null when the
 * head is not the one the timer was started for.
 */
export function completeHead(): QueuedLine | null {
  let done: QueuedLine | null = null;
  store.batch(() => {
    const head = store.getState().fieldChat.queue[0];
    if (!head) return;
    if (typingHeadId !== null && head.id !== typingHeadId) return;
    appendLuisMessage(head.text);
    store.update((draft) => {
      draft.fieldChat.queue = draft.fieldChat.queue.slice(1);
    });
    done = head;
  });
  return done;
}
