import { scheduler } from "@/lib/engine/timerScheduler";
import { store, type StoreState } from "@/lib/state/store";
import { CHAT_TIMER, CHAT_TIMING } from "@/story/fieldchat/timings";
import { nowMs } from "./clock";
import { releaseDueBeats } from "./beats";
import { pump } from "./queue";
import { endDialogueIfStageFive } from "./silence";
import { enterTakeoverOnce } from "./takeover";
import { startChatTimer, cancelAllChatTimers } from "./timers";
import { enterTrappedOnce } from "./trapped";

/**
 * The timers that `reconcile` keeps equal to what the state calls for. "chat-line-typing" belongs
 * to `pump` and "chat-reply-timeout" to the live client.
 */
const DERIVED_TIMERS: readonly string[] = [
  CHAT_TIMER.hello,
  CHAT_TIMER.dark,
  CHAT_TIMER.silence,
  CHAT_TIMER.silenceTyping,
  CHAT_TIMER.takeoverSecondLine,
  CHAT_TIMER.takeoverAnswer,
];

type Wanted = Partial<Record<string, number>>;

/** The timers of the story before the Takeover. */
function beatTimers(state: StoreState): Wanted {
  const wanted: Wanted = {};
  const chat = state.fieldChat;
  if (!chat.beats.dialogueEnded) {
    // No first visit, no story: there is no other way to start it. Requirement 10.7.
    if (state.firstVisitTime !== null && chat.beats.released.hello === undefined) {
      wanted[CHAT_TIMER.hello] = CHAT_TIMING.helloMs;
    }
    if (chat.beats.ended.panic !== undefined && chat.beats.released.dark === undefined) {
      wanted[CHAT_TIMER.dark] = CHAT_TIMING.darkMs;
    }
  }
  if (chat.silence === "waiting") wanted[CHAT_TIMER.silence] = CHAT_TIMING.silenceMs;
  if (chat.silence === "typing") wanted[CHAT_TIMER.silenceTyping] = CHAT_TIMING.silenceTypingMs;
  return wanted;
}

/** The timers between the Takeover and the Transfer. */
function takeoverTimers(state: StoreState): Wanted {
  const wanted: Wanted = {};
  const takeover = state.fieldChat.takeover;
  if (takeover.introduced && !takeover.secondLineAdded) {
    wanted[CHAT_TIMER.takeoverSecondLine] = CHAT_TIMING.takeoverSecondLineMs;
  }
  if (takeover.pendingAnswers.length > 0) {
    const earliest = Math.min(...takeover.pendingAnswers.map((answer) => answer.dueAt));
    wanted[CHAT_TIMER.takeoverAnswer] = Math.max(0, earliest - nowMs());
  }
  return wanted;
}

/** Starts a wanted timer that is not pending and cancels a pending one that is not wanted. */
function ensureTimers(wanted: Wanted): void {
  for (const name of DERIVED_TIMERS) {
    const duration = wanted[name];
    const pending = scheduler.isPending(name);
    if (duration !== undefined && !pending) startChatTimer(name, duration);
    else if (duration === undefined && pending) scheduler.cancel(name);
  }
}

function step(): void {
  const state = store.getState();
  if (state.transferredSession.active) {
    enterTrappedOnce();
    cancelAllChatTimers();
    return;
  }
  if (state.takeoverTime !== null) {
    enterTakeoverOnce();
    ensureTimers(takeoverTimers(store.getState()));
    pump();
    return;
  }
  endDialogueIfStageFive();
  releaseDueBeats();
  ensureTimers(beatTimers(store.getState()));
  pump();
}

let running = false;
let again = false;

/**
 * Applies the transitions that the whole state calls for and makes the pending chat timers equal
 * to the set the state calls for. Level-triggered and idempotent, so skipped camera stages,
 * reloads and a Takeover in the middle of a typing line need no case of their own. Safe to call
 * from inside itself: the inner call asks for one more pass.
 */
export function reconcile(): void {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    let passes = 0;
    do {
      again = false;
      store.batch(step);
      passes += 1;
    } while (again && passes < 25);
  } finally {
    running = false;
    again = false;
  }
}
