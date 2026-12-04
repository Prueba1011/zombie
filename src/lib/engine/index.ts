import { registerRecordDoor } from "@/lib/state/action-dispatcher";
import { registerEngineEventSpecs } from "./eventSpecs";
import { reopenHandoffIfPending } from "./handoff";
import { registerHeartbeat, restartHeartbeatOnLoad } from "./heartbeat";
import { registerEngineBindings } from "./interceptors";
import { registerMiniScares, watchVisits } from "./miniScares";
import { registerParentTimers } from "./parentInquiry";
import { record } from "./recordDoor";
import { giveReloadLineIfDue, registerVoice, watchTakeover } from "./s0001Voice";
import { registerSelfActs } from "./tensionAndSelfActs";
import { scheduler } from "./timerScheduler";

export { record } from "./recordDoor";
export type { RecordOptions } from "./recordDoor";
export { scheduler, registerTimerEffect } from "./timerScheduler";
export type { TimerRecord, TimerScheduler, TimerEffect } from "./timerScheduler";
export { registerTerminalLineSink, onRecordedAction, setVoiceTrigger } from "./s0001Voice";

let initialized = false;

/**
 * Starts the haunt engine. Called once from the Console boot, after the Store, the dispatcher
 * and the scheduler exist.
 */
export function initHauntEngine(): void {
  if (initialized) return;
  initialized = true;

  registerRecordDoor(record);
  registerEngineEventSpecs();
  registerEngineBindings();

  // Every timer effect is registered before the scheduler restores the saved timers.
  registerHeartbeat();
  registerSelfActs();
  registerMiniScares();
  registerParentTimers();
  registerVoice();

  scheduler.restore();
  restartHeartbeatOnLoad();
  watchVisits();
  watchTakeover();
  giveReloadLineIfDue();
  // Last: the reopened dialog changes nothing that an effect above has already done.
  reopenHandoffIfPending();
}
