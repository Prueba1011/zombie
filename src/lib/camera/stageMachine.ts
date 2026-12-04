import { scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CAMERA_TIMER, STAGE_CLIPS, type CameraStage } from "@/story/camera/stages";
import { openOrUpdateCameraAlert } from "./cameraAlert";
import { notifyStage4, notifyStage5 } from "./cameraNotifications";
import { applyStationOverrides } from "./stationOverrides";
import type { StageTimeKey } from "./storeSlice";
import { cameraOnScreen, deferIntro, startIntro } from "./videoPool";

export type { CameraStage };

// ---------------------------------------------------------------- the two small signals

type StageListener = (stage: CameraStage) => void;
const stageListeners = new Set<StageListener>();
const glitchListeners = new Set<() => void>();

/**
 * The Stage_Reached_Signal. `cb` runs once for each call of `moveStageTo` that really moved the
 * stage, with the stage that was reached. It does not run for a request that is ignored.
 */
export function subscribeStageReached(cb: StageListener): () => void {
  stageListeners.add(cb);
  return () => {
    stageListeners.delete(cb);
  };
}

function fireStageReached(stage: CameraStage): void {
  for (const listener of [...stageListeners]) {
    try {
      listener(stage);
    } catch (error) {
      console.error("A stage listener failed.", error);
    }
  }
}

/** The one-shot request for a Stage_Glitch. Only the Live_Tile subscribes. */
export function subscribeGlitch(cb: () => void): () => void {
  glitchListeners.add(cb);
  return () => {
    glitchListeners.delete(cb);
  };
}

export function requestGlitch(): void {
  for (const listener of [...glitchListeners]) {
    try {
      listener();
    } catch (error) {
      console.error("A glitch listener failed.", error);
    }
  }
}

// ---------------------------------------------------------------- the stage machine

function isTransferred(): boolean {
  return store.getState().transferredSession.active;
}

/**
 * Moves the Camera_Stage up. A request for the current stage or a lower one is ignored. A move over
 * several stages records the time of every stage it passes at the same instant. One batch.
 */
export function moveStageTo(target: CameraStage): void {
  const current = store.getState().cameraStage as CameraStage;
  if (target <= current) return;
  // After the Transfer the camera is still.
  if (isTransferred()) return;

  store.batch(() => {
    const now = scheduler.now();
    store.update((draft) => {
      for (let stage = current + 1; stage <= target; stage += 1) draft.stageTimes[stage as StageTimeKey] = now;
      draft.cameraStage = target;
    });
    // A stage with the same intro as the one before leaves the running intro or hold alone.
    const from = STAGE_CLIPS[current];
    const to = STAGE_CLIPS[target];
    // Below stage 4, where the Camera_Alert does not bring the video to the visitor, an intro
    // waits for the next Stations visit when no camera is on screen.
    if (to.intro !== from.intro) {
      if (target < 4 && !cameraOnScreen()) deferIntro(to.intro, to.hold, true);
      else startIntro(to.intro, to.hold);
    }
    // From stage 4 on the alert is open, and it reopens at stage 5 after an acknowledgement at stage 4.
    if (target >= 4) openOrUpdateCameraAlert();
    // Each Notification comes once, when its stage is reached, also on a move over several stages.
    if (current < 4 && target >= 4) notifyStage4();
    if (current < 5 && target >= 5) notifyStage5();
    if (target >= 5) {
      applyStationOverrides();
      scheduler.cancel(CAMERA_TIMER.stage5Earliest.name);
      scheduler.cancel(CAMERA_TIMER.stage5Forced.name);
      setTakeoverTimeIfReady();
    }
    requestGlitch();
  });
  fireStageReached(target);
}

/**
 * Sets the Takeover time once, when the camera is at stage 5 and Luis has gone silent: the later
 * of the time of stage 5 and the time at which `luisGone` was set. Both call sites (the move to
 * stage 5 and the `luisGone` watcher) run at the moment of the later of the two events, so the
 * scheduler clock gives that time.
 */
export function setTakeoverTimeIfReady(): void {
  const state = store.getState();
  if (state.transferredSession.active) return;
  if (state.takeoverTime !== null || state.cameraStage !== 5 || !state.luisGone) return;
  const stage5Time = state.stageTimes[5] ?? 0;
  store.update((draft) => {
    draft.takeoverTime = Math.max(stage5Time, scheduler.now());
  });
}

/**
 * Starts the camera sequence once, from whichever trigger comes first: moves to stage 3 at once,
 * records the start time and starts the three timers that carry the sequence to stage 5.
 */
export function startCameraSequence(): void {
  if (store.getState().sequenceStarted || isTransferred()) return;
  store.batch(() => {
    const now = scheduler.now();
    store.update((draft) => {
      draft.sequenceStarted = true;
      draft.sequenceStartTime = now;
    });
    moveStageTo(3);
    scheduler.start(CAMERA_TIMER.stage4.name, CAMERA_TIMER.stage4.ms);
    scheduler.start(CAMERA_TIMER.stage5Earliest.name, CAMERA_TIMER.stage5Earliest.ms);
    scheduler.start(CAMERA_TIMER.stage5Forced.name, CAMERA_TIMER.stage5Forced.ms);
  });
}

/**
 * Stage 5 comes from stage 4 only, once 13 s have passed since the sequence start and Luis has
 * gone silent. Called by the 13 s timer and when `luisGone` becomes set.
 */
export function tryStage5(): void {
  const state = store.getState();
  if (state.cameraStage !== 4 || !state.luisGone || state.sequenceStartTime === null) return;
  if (scheduler.now() < state.sequenceStartTime + CAMERA_TIMER.stage5Earliest.ms) return;
  moveStageTo(5);
}

/** The 90 s path: stage 5 comes from stage 4 whether or not Luis has gone silent. */
export function forceStage5(): void {
  if (store.getState().cameraStage !== 4) return;
  moveStageTo(5);
}
