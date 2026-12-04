import { registerCameraTimerEffects, watchFieldChatSignals } from "./timers";

export { subscribeStageReached } from "./interfaces";

let registered = false;
let booted = false;

/**
 * First half of the camera boot. Registers every effect that the scheduler may run while it
 * restores the saved timers, so it runs before `initHauntEngine` (which restores them).
 */
export function registerSiteCamera(): void {
  if (registered) return;
  registered = true;
  registerCameraTimerEffects();
}

/**
 * Second half of the camera boot. Runs once after `initHauntEngine`, when the scheduler has
 * already re-armed or run the saved timers.
 */
export function bootSiteCamera(): void {
  if (booted) return;
  booted = true;
  watchFieldChatSignals();
}
