import { registerTimerEffect, scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CAMERA_TIMER } from "@/story/camera/stages";
import { raiseMotionNotification } from "./cameraNotifications";
import { forceStage5, moveStageTo, setTakeoverTimeIfReady, startCameraSequence, tryStage5 } from "./stageMachine";

/**
 * Registers the effect of every Story_Timer that Site_Camera owns, except "camera-intro-safety",
 * which the video pool registers. Must run before the scheduler restores the saved timers.
 */
export function registerCameraTimerEffects(): void {
  registerTimerEffect(CAMERA_TIMER.stage1.name, () => moveStageTo(1));
  registerTimerEffect(CAMERA_TIMER.walkStage2.name, () => moveStageTo(2));
  registerTimerEffect(CAMERA_TIMER.whoSequence.name, () => startCameraSequence());
  registerTimerEffect(CAMERA_TIMER.stage4.name, () => moveStageTo(4));
  registerTimerEffect(CAMERA_TIMER.stage5Earliest.name, () => tryStage5());
  registerTimerEffect(CAMERA_TIMER.stage5Forced.name, () => forceStage5());
  registerTimerEffect(CAMERA_TIMER.motionNotification.name, () => raiseMotionNotification());
}

/** Starts the 1.5 s timer of the Motion_Notification. A press that repeats an earlier one starts it again. */
export function armMotionNotificationTimer(): void {
  scheduler.start(CAMERA_TIMER.motionNotification.name, CAMERA_TIMER.motionNotification.ms);
}

// ---------------------------------------------------------------- the first visit

/**
 * Sets Feed_Started and the First_Visit_Time once and starts "camera-stage-1" for 6 s. There is
 * no other way to start the story: with no first visit no timer runs and the stage stays at 0.
 */
export function startFeed(): boolean {
  if (store.getState().feedStarted) return false;
  store.batch(() => {
    const now = scheduler.now();
    store.update((draft) => {
      draft.feedStarted = true;
      draft.firstVisitTime = now;
    });
    scheduler.start(CAMERA_TIMER.stage1.name, CAMERA_TIMER.stage1.ms);
  });
  return true;
}

// ---------------------------------------------------------------- the Store watchers

/** Calls `onChange` once per change of the selected value, after the store notifies. */
function watch<T>(select: (state: ReturnType<typeof store.getState>) => T, onChange: (previous: T, next: T) => void): void {
  let previous = select(store.getState());
  store.subscribe(() => {
    const next = select(store.getState());
    if (next === previous) return;
    const before = previous;
    previous = next;
    onChange(before, next);
  });
}

/** Time left of a beat timer, measured from the Beat_Signal time that Field_Chat saved. */
function remainingSince(signalTime: number, durationMs: number): number {
  return Math.max(0, durationMs - (scheduler.now() - signalTime));
}

let watching = false;

/**
 * Watches the three values that Field_Chat writes. A Beat_Signal starts its timer only on the
 * change from `null`, so a second value is ignored. `luisGone` may let the camera reach stage 5.
 */
export function watchFieldChatSignals(): void {
  if (watching) return;
  watching = true;

  watch(
    (state) => state.beatSignals.walk,
    (previous, next) => {
      if (previous !== null || next === null) return;
      scheduler.start(CAMERA_TIMER.walkStage2.name, remainingSince(next, CAMERA_TIMER.walkStage2.ms));
    },
  );
  watch(
    (state) => state.beatSignals.who,
    (previous, next) => {
      if (previous !== null || next === null) return;
      scheduler.start(CAMERA_TIMER.whoSequence.name, remainingSince(next, CAMERA_TIMER.whoSequence.ms));
    },
  );
  watch(
    (state) => state.luisGone,
    (previous, next) => {
      if (previous || !next) return;
      store.batch(() => {
        tryStage5();
        setTakeoverTimeIfReady();
      });
    },
  );
}
