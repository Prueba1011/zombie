import { registerTimerEffect, scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CAMERA_HURRY_MS, CAMERA_TIMER, STAGE_CLIPS, type CameraStage } from "@/story/camera/stages";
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
 * A Beat_Signal starts its timer on the change from `null` only. A second value is ignored: the
 * first one is written back, so the Store keeps it.
 */
function watchBeatSignal(key: "walk" | "who", timer: { name: string; ms: number }): void {
  let first = store.getState().beatSignals[key];
  store.subscribe(() => {
    const value = store.getState().beatSignals[key];
    if (value === first) return;
    if (first !== null) {
      store.update((draft) => {
        draft.beatSignals[key] = first;
      });
      return;
    }
    if (value === null) return;
    first = value;
    const remaining = remainingSince(value, timer.ms);
    scheduler.start(timer.name, visitorHasWritten() ? Math.min(remaining, CAMERA_HURRY_MS) : remaining);
  });
}

function visitorHasWritten(): boolean {
  return store.getState().fieldChat.log.some((message) => message.sender === "visitor");
}

/**
 * The visitor wrote to Luis: a pending beat timer of the camera that still has more than
 * CAMERA_HURRY_MS to run ends after CAMERA_HURRY_MS instead.
 */
export function hurryForVisitor(): void {
  for (const timer of [CAMERA_TIMER.walkStage2, CAMERA_TIMER.whoSequence]) {
    const entry = scheduler.list().find((item) => item.name === timer.name);
    if (entry && entry.remainingMs > CAMERA_HURRY_MS) scheduler.start(timer.name, CAMERA_HURRY_MS);
  }
}

/**
 * Watches the three values that Field_Chat writes: the two Beat_Signals and `luisGone`, which may
 * let the camera reach stage 5.
 */
export function watchFieldChatSignals(): void {
  if (watching) return;
  watching = true;

  watchBeatSignal("walk", CAMERA_TIMER.walkStage2);
  watchBeatSignal("who", CAMERA_TIMER.whoSequence);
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
