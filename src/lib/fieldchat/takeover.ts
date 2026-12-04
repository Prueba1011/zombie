import { scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { TAKEOVER_ANSWERS, TAKEOVER_LINES } from "@/story/fieldchat/takeover";
import { CHAT_TIMER, CHAT_TIMING } from "@/story/fieldchat/timings";
import { nowMs } from "./clock";
import { dropAllPending } from "./liveClient";
import { appendLuisMessage } from "./messages";
import { resetTypingHead } from "./queue";

/**
 * The first time the Takeover time is seen: nothing of Luis's dialogue stays pending, then
 * "I did it." joins the log outside the queue. Requirements 15.4 and 15.11.
 */
export function enterTakeoverOnce(): void {
  if (store.getState().fieldChat.takeover.introduced) return;
  store.batch(() => {
    // 1. The queue goes, the typing timer stops, no typing state is left.
    store.update((draft) => {
      draft.fieldChat.queue = [];
      draft.fieldChat.beats.dialogueEnded = true;
      draft.fieldChat.silence = "done";
    });
    scheduler.cancel(CHAT_TIMER.lineTyping);
    resetTypingHead();
    // 2. Every reply still on its way is dropped, with no fallback.
    dropAllPending();
    // 3. The first Takeover line, outside the queue and with no typing state.
    appendLuisMessage(TAKEOVER_LINES.first);
    store.update((draft) => {
      draft.fieldChat.takeover.introduced = true;
    });
  });
}

/** "chat-takeover-second-line" ended. Requirement 15.6. */
export function addSecondTakeoverLine(): void {
  const takeover = store.getState().fieldChat.takeover;
  if (!takeover.introduced || takeover.secondLineAdded) return;
  store.batch(() => {
    appendLuisMessage(TAKEOVER_LINES.second);
    store.update((draft) => {
      draft.fieldChat.takeover.secondLineAdded = true;
    });
  });
}

/**
 * A text of the Visitor after the Takeover: it gets an answer 2.5 s later, outside the queue.
 * The text is numbered by a persisted counter, so the first one stays the first after a reload.
 */
export function registerTakeoverMessage(): void {
  const dueAt = nowMs() + CHAT_TIMING.takeoverAnswerMs;
  store.update((draft) => {
    const takeover = draft.fieldChat.takeover;
    takeover.visitorMessages += 1;
    takeover.pendingAnswers.push({ ordinal: takeover.visitorMessages, dueAt });
  });
}

/** "chat-takeover-answer" ended: every answer that is due appears. Requirements 20.4 to 20.7. */
export function addDueAnswers(): void {
  const now = nowMs();
  const pendingAnswers = store.getState().fieldChat.takeover.pendingAnswers;
  if (pendingAnswers.length === 0) return;
  // The timer ended, so the earliest entry is due even if the clock reads slightly early.
  const dueCount = Math.max(1, pendingAnswers.filter((answer) => answer.dueAt <= now).length);
  const due = pendingAnswers.slice(0, dueCount);
  store.batch(() => {
    for (const answer of due) {
      appendLuisMessage(answer.ordinal === 1 ? TAKEOVER_ANSWERS.first : TAKEOVER_ANSWERS.other);
    }
    store.update((draft) => {
      draft.fieldChat.takeover.pendingAnswers = draft.fieldChat.takeover.pendingAnswers.slice(dueCount);
    });
  });
}

/** After a reload every pending answer waits its full 2.5 s again. Requirement 25.4. */
export function rebasePendingAnswers(): void {
  if (store.getState().fieldChat.takeover.pendingAnswers.length === 0) return;
  const dueAt = nowMs() + CHAT_TIMING.takeoverAnswerMs;
  store.update((draft) => {
    draft.fieldChat.takeover.pendingAnswers = draft.fieldChat.takeover.pendingAnswers
      .slice()
      .sort((a, b) => a.ordinal - b.ordinal)
      .map((answer) => ({ ordinal: answer.ordinal, dueAt }));
  });
}
