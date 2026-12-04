import { isSharedModalOpen } from "@/lib/state/shared-modal";
import { store } from "@/lib/state/store";
import { TIMER } from "@/story/engine/timers";
import { advance } from "./ladder";
import { bumpTension } from "./tensionAndSelfActs";
import { registerTimerEffect, scheduler } from "./timerScheduler";

function armHeartbeat(): void {
  // Not persisted: after a reload the boot code arms a full period.
  scheduler.start(TIMER.heartbeat.name, TIMER.heartbeat.ms, undefined, { persist: false });
}

/** Starts the Heartbeat when it is not running. The first Recorded_Action and the boot call this. */
export function ensureHeartbeatStarted(): void {
  if (store.getState().transferredSession.active) return;
  if (scheduler.isPending(TIMER.heartbeat.name)) return;
  armHeartbeat();
  if (!store.getState().engine.heartbeatEverStarted) {
    store.update((draft) => {
      draft.engine.heartbeatEverStarted = true;
    });
  }
}

/**
 * One Heartbeat period ends. The next period is armed first, so the 20 s rhythm never changes.
 * While the Shared_Modal is open the tick has no effect.
 */
function heartbeatTick(): void {
  armHeartbeat();
  if (isSharedModalOpen()) return;
  store.batch(() => {
    bumpTension(1);
    advance();
  });
}

export function registerHeartbeat(): void {
  registerTimerEffect(TIMER.heartbeat.name, heartbeatTick);
}

/** On load: when a Recorded_Action ever happened, the Heartbeat restarts with a full period. */
export function restartHeartbeatOnLoad(): void {
  if (store.getState().engine.heartbeatEverStarted) ensureHeartbeatStarted();
}
