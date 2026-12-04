import { store } from "@/lib/state/store";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import { SELF_ACT_EXPORT, SELF_ACTS, type SelfActDefinition } from "@/story/engine/selfActs";
import { TIMER } from "@/story/engine/timers";
import { assess, generate, raise } from "./helpers";
import { registerTimerEffect, scheduler } from "./timerScheduler";

/** The only writer of Tension besides the Heartbeat. */
export function bumpTension(by: number): void {
  store.update((draft) => {
    draft.engine.tension += by;
  });
}

/**
 * Starts the one 3 s Self_Act timer when Tension is 2 or more, fewer than three Self_Acts are
 * done and none is pending. A reload drops it; the next Recorded_Action arms it again.
 */
export function armSelfAct(): void {
  const { engine } = store.getState();
  if (engine.tension < LADDER_THRESHOLDS.selfAct) return;
  if (engine.selfActs.done >= SELF_ACTS.length) return;
  if (scheduler.isPending(TIMER.selfAct.name)) return;
  scheduler.start(TIMER.selfAct.name, TIMER.selfAct.ms, undefined, { onLoad: "drop" });
}

/**
 * Performs the next Self_Act in one batch. It writes through `logEvent`, never through the
 * Record_Door, so it changes no Tension, calls no Advance and is no Show readings echo.
 */
function runNextSelfAct(): void {
  store.batch(() => {
    const index = store.getState().engine.selfActs.done;
    const act = (SELF_ACTS as readonly SelfActDefinition[])[index];
    if (!act) return;
    const event = generate({ code: act.code, station: act.station, value: act.value, ref: act.ref, via: act.via });
    if (index === 0) {
      assess(SELF_ACT_EXPORT.assessment, event.id);
      raise({
        category: SELF_ACT_EXPORT.notification.category,
        title: SELF_ACT_EXPORT.notification.title,
        text: SELF_ACT_EXPORT.notification.text(event.id),
        action: SELF_ACT_EXPORT.notification.action,
      });
    }
    store.update((draft) => {
      draft.engine.selfActs.done = (index + 1) as 1 | 2 | 3;
    });
  });
}

export function registerSelfActs(): void {
  registerTimerEffect(TIMER.selfAct.name, runNextSelfAct);
}
