import { registerTimerEffect, scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CAMERA_TIMER, STAGE_CLIPS, type CameraStage } from "@/story/camera/stages";
import { raiseMotionNotification } from "./cameraNotifications";
import { forceStage5, moveStageTo, setTakeoverTimeIfReady, startCameraSequence, tryStage5 } from "./stageMachine";
import { showHold } from "./videoPool";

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
  registerTimerEffect(CAMERA_TIMER.motionNotification.name, () => runMotionNotificationTimer());
}

// ---------------------------------------------------------------- the Motion_Notification

/** Arms "camera-motion-notification" for the earliest due time, unless it already serves it. */
function armNextMotionNotification(): void {
  const next = store.getState().motionDueTimes[0];
  if (next === undefined || scheduler.isPending(CAMERA_TIMER.motionNotification.name)) return;
  scheduler.start(CAMERA_TIMER.motionNotification.name, Math.max(0, next - scheduler.now()));
}

/**
 * A press of either visual check button owes one Motion_Notification 1.5 s later. The due times
 * live in the Store, so a second press within the 1.5 s still gets its own notification.
 */
export function armMotionNotificationTimer(): void {
  const due = scheduler.now() + CAMERA_TIMER.motionNotification.ms;
  store.batch(() => {
    store.update((draft) => {
      draft.motionDueTimes.push(due);
    });
    armNextMotionNotification();
  });
}

/** One Motion_Notification for each due time that has passed, then the timer for the next one. */
function runMotionNotificationTimer(): void {
  store.batch(() => {
    const now = scheduler.now();
    const due = store.getState().motionDueTimes;
    let passed = 0;
    while (passed < due.length && due[passed] <= now) passed += 1;
    // The timer ended, so the earliest one is due even if the clock reads slightly early.
    if (passed === 0 && due.length > 0) passed = 1;
    for (let i = 0; i < passed; i += 1) raiseMotionNotification();
    store.update((draft) => {
      draft.motionDueTimes = draft.motionDueTimes.slice(passed);
    });
    armNextMotionNotification();
  });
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
  // The Transfer stops every timer. An intro that was still playing ends, and the hold clip of the current stage loops.
  watch(
    (state) => state.transferredSession.active,
    (previous, next) => {
      if (previous || !next) return;
      showHold(STAGE_CLIPS[store.getState().cameraStage as CameraStage].hold);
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
