import { scheduler } from "@/lib/engine/timerScheduler";
import { CHAT_TIMER } from "@/story/fieldchat/timings";

/** Every name of a chat timer, for the sweep at the Transfer and at boot. */
export const CHAT_TIMER_NAMES: readonly string[] = Object.values(CHAT_TIMER);

/**
 * Starts a chat timer through the shared scheduler. It is kept out of the saved state: after a
 * reload the chat derives each timer again from its own state and gives it its full duration
 * (Requirement 25.4), so the scheduler's catch-up with the remaining time must never see it.
 */
export function startChatTimer(name: string, durationMs: number): void {
  scheduler.start(name, durationMs, undefined, { persist: false });
}

export function cancelAllChatTimers(): void {
  for (const name of CHAT_TIMER_NAMES) {
    if (scheduler.isPending(name)) scheduler.cancel(name);
  }
}
