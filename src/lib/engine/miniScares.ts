import type { InterceptorContext } from "@/lib/state/action-dispatcher";
import { currentRoute } from "@/lib/state/router";
import { markStep9ByS0001 } from "@/lib/state/runbook";
import { store } from "@/lib/state/store";
import {
  DATA_REVIEW_MINI_SCARE,
  INBOX_MINI_SCARE,
  RUNBOOK_UPDATED_MINI_SCARE,
  SHOW_READINGS_ECHO,
  type MiniScareId,
} from "@/story/engine/miniScares";
import { TIMER } from "@/story/engine/timers";
import { generate, raise } from "./helpers";
import { runSwapIfArmed } from "./swap";
import { registerTimerEffect, scheduler } from "./timerScheduler";

function markDone(id: MiniScareId): void {
  store.update((draft) => {
    draft.engine.miniScares[id] = true;
  });
}

function isDone(id: MiniScareId): boolean {
  return store.getState().engine.miniScares[id];
}

/** The Inbox Mini_Scare: the "Session opened" Notification. */
function runInboxScare(): void {
  if (isDone("inbox")) return;
  store.batch(() => {
    raise({
      category: INBOX_MINI_SCARE.category,
      title: INBOX_MINI_SCARE.title,
      text: INBOX_MINI_SCARE.text,
      stamp: INBOX_MINI_SCARE.stamp,
    });
    markDone("inbox");
  });
}

/** The Data review Mini_Scare: EV-000213, the S-0007 draft note and its Notification. */
function runDataReviewScare(): void {
  if (isDone("dataReview")) return;
  store.batch(() => {
    const source = DATA_REVIEW_MINI_SCARE.event;
    generate({
      id: source.id,
      code: source.code,
      time: source.time,
      session: source.session,
      station: source.station,
      value: source.value,
      ref: source.ref,
    });
    store.update((draft) => {
      // After the note overwrite, S-0007 already has its replacement note.
      if (!draft.engine.note.overwritten) draft.notes.s0007DraftNote = { ...DATA_REVIEW_MINI_SCARE.draftNote };
    });
    raise({ ...DATA_REVIEW_MINI_SCARE.notification });
    markDone("dataReview");
  });
}

/** The Runbook updated Mini_Scare: S-0001's step 9 mark and its Notification. */
function runRunbookUpdatedScare(): void {
  if (isDone("runbookUpdated")) return;
  store.batch(() => {
    markStep9ByS0001();
    raise({ ...RUNBOOK_UPDATED_MINI_SCARE });
    markDone("runbookUpdated");
  });
}

/**
 * Arms the Runbook updated Mini_Scare. Two sites call this (a Runbook visit after the Data
 * review scare, the handoff answer); whichever comes first wins and the other does nothing.
 */
export function armRunbookUpdated(afterHandoff: boolean): void {
  if (isDone("runbookUpdated")) return;
  const timer = afterHandoff ? TIMER.runbookUpdatedAfterHandoff : TIMER.runbookUpdatedAfterVisit;
  if (scheduler.isPending(timer.name)) return;
  scheduler.start(timer.name, timer.ms, undefined, { onLoad: "full" });
}

function armPageScare(id: "inbox" | "dataReview"): void {
  if (isDone(id)) return;
  const timer = id === "inbox" ? TIMER.miniScareInbox : TIMER.miniScareDataReview;
  if (scheduler.isPending(timer.name)) return;
  scheduler.start(timer.name, timer.ms, undefined, { onLoad: "full" });
}

/** A visit to a Page can start a Mini_Scare. The scare still runs if the Visitor leaves first. */
function onVisit(hash: string): void {
  if (hash === "#/inbox") armPageScare("inbox");
  else if (hash === "#/data") armPageScare("dataReview");
  else if (hash === "#/runbook" && isDone("dataReview")) armRunbookUpdated(false);
}

export function registerMiniScares(): void {
  registerTimerEffect(TIMER.miniScareInbox.name, runInboxScare);
  registerTimerEffect(TIMER.miniScareDataReview.name, runDataReviewScare);
  registerTimerEffect(TIMER.runbookUpdatedAfterHandoff.name, runRunbookUpdatedScare);
}

/** Watches the Router. Call once, after the scheduler has restored its timers. */
export function watchVisits(): void {
  window.addEventListener("hashchange", () => onVisit(currentRoute()));
  onVisit(currentRoute());
}

/**
 * The `showReadings` Interceptor. The first press also writes EV-000214, "the same query" from
 * S-0007. The Swap (a later task) extends this same Interceptor.
 */
export function onShowReadings(ctx: InterceptorContext): void {
  // An armed Swap takes the click before anything else.
  if (runSwapIfArmed(ctx)) return;
  if (isDone("showReadings")) return;
  const payload = ctx.payload;
  ctx.replaceOutcome((event) => {
    store.batch(() => {
      store.update((draft) => {
        draft.dataReview.station = (payload.station as typeof draft.dataReview.station) ?? "S6";
        draft.dataReview.day = (payload.day as string) ?? draft.dataReview.day;
        draft.dataReview.revealed = true;
      });
      generate({
        id: SHOW_READINGS_ECHO.eventId,
        code: SHOW_READINGS_ECHO.code,
        time: SHOW_READINGS_ECHO.time,
        session: SHOW_READINGS_ECHO.session,
        station: event.station,
        value: SHOW_READINGS_ECHO.value,
        ref: SHOW_READINGS_ECHO.ref,
      });
      markDone("showReadings");
    });
  });
}
