import { store } from "@/lib/state/store";
import { dropAllPending } from "./liveClient";
import { appendLuisMessage, appendTrappedMessage } from "./messages";
import { resetTypingHead } from "./queue";
import { cancelAllChatTimers } from "./timers";

/**
 * The first time the Transfer is seen: the typing indicator stops, Beat, live and fallback lines
 * leave the queue, pending replies and answers are dropped, and the terminal lines that wait are
 * added to the log at once, in order. Requirements 17.3, 17.4, 17.12 and 20.8.
 */
export function enterTrappedOnce(): void {
  if (store.getState().fieldChat.trapped.flushed) return;
  store.batch(() => {
    dropAllPending();
    const waiting = store.getState().fieldChat.queue.filter((line) => line.source === "terminal");
    for (const line of waiting) appendLuisMessage(line.text);
    store.update((draft) => {
      const chat = draft.fieldChat;
      chat.queue = [];
      chat.takeover.pendingAnswers = [];
      if (chat.silence === "waiting" || chat.silence === "typing") chat.silence = "done";
      chat.trapped.flushed = true;
    });
  });
  // No chat timer runs in the trapped terminal, so "Check the sensors." never appears.
  cancelAllChatTimers();
  resetTypingHead();
}

/**
 * A text typed in the trapped terminal. It appears in the log signed "Assistant (S-0013)" and
 * nothing else happens: no dispatch, no request, no Event, no step, no Notification, no timer.
 * Requirements 17.5 and 17.6.
 */
export function trappedReply(text: string): void {
  const trimmed = text.trim();
  if (trimmed === "") return;
  appendTrappedMessage(trimmed);
}
