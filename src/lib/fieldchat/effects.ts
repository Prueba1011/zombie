import { registerTimerEffect } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CHAT_TIMER } from "@/story/fieldchat/timings";
import { onBeatEnd, releaseBeat } from "./beats";
import { failDueRequests } from "./liveClient";
import { sendNudge } from "./nudge";
import { completeHead } from "./queue";
import { reconcile } from "./reconcile";
import { onSilenceTypingEnd, onSilenceWaitEnd } from "./silence";
import { addDueAnswers, addSecondTakeoverLine } from "./takeover";

/** Runs a timer effect as one atomic change, then lets `reconcile` derive what comes next. */
function effect(run: () => void): () => void {
  return () => {
    store.batch(run);
    reconcile();
  };
}

/**
 * Registers the effect of each of the eight timers of the chat. Called once, before the scheduler
 * restores the saved timers.
 */
export function registerChatEffects(): void {
  registerTimerEffect(CHAT_TIMER.hello, effect(() => releaseBeat("hello")));

  registerTimerEffect(
    CHAT_TIMER.lineTyping,
    effect(() => {
      const done = completeHead();
      if (done?.lastOfBeat && done.beat) onBeatEnd(done.beat);
    }),
  );

  registerTimerEffect(CHAT_TIMER.dark, effect(() => releaseBeat("dark")));
  registerTimerEffect(CHAT_TIMER.silence, effect(onSilenceWaitEnd));
  registerTimerEffect(CHAT_TIMER.silenceTyping, effect(onSilenceTypingEnd));
  registerTimerEffect(CHAT_TIMER.takeoverSecondLine, effect(addSecondTakeoverLine));
  registerTimerEffect(CHAT_TIMER.takeoverAnswer, effect(addDueAnswers));
  registerTimerEffect(CHAT_TIMER.replyTimeout, effect(failDueRequests));
  registerTimerEffect(CHAT_TIMER.nudge, effect(sendNudge));
}
