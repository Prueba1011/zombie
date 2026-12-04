import { REPORT_DAY, type StationCode } from "@/lib/data/readings";
import { formatMean, reportText, seriesCheckWith } from "@/lib/data/validator";
import type { BaseHandler, InterceptorContext } from "@/lib/state/action-dispatcher";
import { navigate } from "@/lib/state/router";
import { completeRunbookStep } from "@/lib/state/runbook";
import { store, type ResultBlock, type StoreState } from "@/lib/state/store";
import {
  HELD_HOURS,
  PURGE_ASSESSMENT,
  PURGE_EVENTS,
  PURGE_JOB_REMOVAL_ORDER,
  PURGE_NOTIFICATION,
  PURGE_RESULT,
  PURGE_SERIES_REF,
  PURGED_HOUR,
  RESTORED_HOUR_VALUE,
  UNDO_NOTIFICATION,
  UNDO_PURGE_LABEL,
  UNDO_RESULT,
} from "@/story/engine/purgeCopy";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import { setVoiceTrigger } from "./s0001Voice";
import { assess, generate, hourText, raise, s6Entry, s6Hours, s6MissingHours } from "./helpers";
import type { LadderStep } from "./ladder";

/** The purge result block: it always offers "Undo purge" and shows the charts. */
function purgeBlock(tint: ResultBlock["tint"], text: string): ResultBlock {
  return { tint, text, action: { label: UNDO_PURGE_LABEL, actionName: "undoPurge" }, showsCharts: true };
}

function isPurgeSeries(station: unknown, day: unknown): boolean {
  return station === "S6" && day === REPORT_DAY;
}

/** Applies the Purge for the VAL Event given. Runs inside the replacement's batch. */
function applyPurge(valEvent: { id: string }): void {
  const dep = generate({
    code: "DEP",
    station: PURGE_SERIES_REF,
    value: PURGE_EVENTS.firstDepValue,
    ref: valEvent.id,
  });
  const { ldaEvent } = assess(PURGE_ASSESSMENT.first, dep.id);
  const hld = generate({
    code: "HLD",
    station: PURGE_SERIES_REF,
    value: PURGE_EVENTS.holdValue,
    ref: valEvent.id,
  });
  store.update((draft) => {
    const entry = s6Entry(draft);
    entry.removedHours = [...new Set([...(entry.removedHours ?? []), PURGED_HOUR])];
    entry.heldHours = [...new Set([...(entry.heldHours ?? []), ...HELD_HOURS])];
    draft.purgeExists = true;
    draft.engine.purge.tensionAtValidate = draft.engine.tension;
    draft.engine.purge.valEventId = valEvent.id;
  });
  const check = seriesCheckWith(store.getState().seriesOverlay, REPORT_DAY, "S6");
  const mean = formatMean(check);
  store.update((draft) => {
    draft.dataReview.purgeResult = purgeBlock("bad", PURGE_RESULT.applied(dep.id, ldaEvent.id, hld.id, check.hoursWithData, mean));
  });
  raise({ ...PURGE_NOTIFICATION.applied });
}

/**
 * The `validateSeries` Interceptor. It shows the Validator report as the foundation does, and
 * the first Validate on S6 11/28 also applies the Purge. Every other series only gets the report.
 */
export function onValidateSeries(ctx: InterceptorContext): void {
  const station = ctx.payload.station as StationCode | "ALL" | undefined;
  if (station === undefined || station === "ALL") return;
  const day = (ctx.payload.day as string | undefined) ?? REPORT_DAY;
  ctx.replaceOutcome((valEvent) => {
    store.batch(() => {
      // The report reads the series as it stands before the Purge, so it names the flagged hours.
      const result = seriesCheckWith(store.getState().seriesOverlay, day, station);
      const tint: ResultBlock["tint"] = !result.valid
        ? "bad"
        : result.repeatedValueFlag || result.spikeFlags.length > 0
          ? "warn"
          : "ok";
      store.update((draft) => {
        draft.dataReview.station = station;
        draft.dataReview.day = day;
        draft.dataReview.revealed = true;
        draft.dataReview.validatorResult = { tint, text: reportText(result), showsCharts: true };
      });
      if (isPurgeSeries(station, day)) {
        completeRunbookStep(4);
        if (!store.getState().purgeExists) applyPurge(valEvent);
      }
    });
  });
}

// ---------------------------------------------------------------- closing the review hold

export const purgeLadderStep: LadderStep = {
  id: "purge",
  isDue(state: StoreState): boolean {
    const at = state.engine.purge.tensionAtValidate;
    return state.purgeExists && at !== null && state.engine.tension >= at + LADDER_THRESHOLDS.purgeDelta;
  },
  relaxedIsDue(state: StoreState): boolean {
    return state.purgeExists;
  },
  fire(): void {
    store.batch(() => {
      const valId = store.getState().engine.purge.valEventId ?? "";
      store.update((draft) => {
        const entry = s6Entry(draft);
        entry.removedHours = [...new Set([...(entry.removedHours ?? []), ...HELD_HOURS])];
        entry.heldHours = (entry.heldHours ?? []).filter((h) => !HELD_HOURS.includes(h));
      });
      const dep = generate({
        code: "DEP",
        station: PURGE_SERIES_REF,
        value: PURGE_EVENTS.holdClosedDepValue,
        ref: valId,
      });
      const { ldaEvent } = assess(PURGE_ASSESSMENT.holdClosed, dep.id);
      store.update((draft) => {
        draft.engine.purge.holdClosed = true;
        draft.engine.quietTicksSinceHoldClosed = 0;
        // The hold-closed line is added under the purge result.
        const before = draft.dataReview.purgeResult?.text;
        const closed = PURGE_RESULT.holdClosed(dep.id, ldaEvent.id);
        draft.dataReview.purgeResult = purgeBlock("bad", before ? `${before}\n${closed}` : closed);
      });
      raise({ ...PURGE_NOTIFICATION.holdClosed });
    });
  },
};

// ---------------------------------------------------------------- the Purge_Job

/** The next hour of the fixed order that still has a value, with its index in the order. */
function nextJobHour(state: StoreState): { hour: number; index: number } | null {
  const hours = s6Hours(state);
  const start = state.engine.purge.purgeJob.nextIndex;
  for (let index = start; index < PURGE_JOB_REMOVAL_ORDER.length; index += 1) {
    const hour = PURGE_JOB_REMOVAL_ORDER[index];
    if (hours[hour].value !== null) return { hour, index };
  }
  return null;
}

/** One Purge_Job_Tick: removes the next present hour, charges $750 and raises a Notification. */
export function runPurgeJobTick(): void {
  const state = store.getState();
  if (state.engine.purge.purgeJob.stopped) return;
  store.batch(() => {
    const next = nextJobHour(store.getState());
    if (!next) {
      store.update((draft) => {
        draft.engine.purge.purgeJob.stopped = true;
      });
      return;
    }
    const label = hourText(next.hour);
    store.update((draft) => {
      const entry = s6Entry(draft);
      entry.removedHours = [...new Set([...(entry.removedHours ?? []), next.hour])];
      draft.engine.purge.purgeJob.nextIndex = next.index + 1;
      if (next.hour === 18 || next.index + 1 >= PURGE_JOB_REMOVAL_ORDER.length) {
        draft.engine.purge.purgeJob.stopped = true;
      }
    });
    const dep = generate({
      code: "DEP",
      station: PURGE_SERIES_REF,
      value: PURGE_EVENTS.jobDepValue(label),
      ref: "PJ-0193",
    });
    assess(PURGE_ASSESSMENT.job(label), dep.id);
    raise({
      category: PURGE_NOTIFICATION.job.category,
      title: PURGE_NOTIFICATION.job.title,
      text: PURGE_NOTIFICATION.job.text(label),
      action: PURGE_NOTIFICATION.job.action,
    });
  });
}

// ---------------------------------------------------------------- Undo purge

/** The Base_Handler of `undoPurge`. The dispatcher has written the RBK Event through the door. */
export const undoPurgeBaseHandler: BaseHandler = ({ event }) => {
  if (!store.getState().purgeExists) return;
  store.batch(() => {
    store.update((draft) => {
      draft.dataReview.station = "S6";
      draft.dataReview.day = REPORT_DAY;
      draft.dataReview.revealed = true;
      draft.engine.purge.undoAttempts += 1;
    });
    const attempt = store.getState().engine.purge.undoAttempts;
    let block: ResultBlock;
    if (attempt === 1) {
      // The first attempt brings 03:00 back from the S7 channel. 03:00 now counts as an S7 hour.
      store.update((draft) => {
        const entry = s6Entry(draft);
        entry.removedHours = (entry.removedHours ?? []).filter((h) => h !== PURGED_HOUR);
        entry.s7ChannelHours = [...new Set([...(entry.s7ChannelHours ?? []), PURGED_HOUR])].sort((a, b) => a - b);
        entry.valueOverrides = { ...(entry.valueOverrides ?? {}), [PURGED_HOUR]: RESTORED_HOUR_VALUE };
        draft.engine.purge.restoredAt0300 = true;
      });
      const text = UNDO_RESULT.applied(event.id);
      block = { tint: "bad", text, showsCharts: true };
      raise({ category: UNDO_NOTIFICATION.applied.category, title: UNDO_NOTIFICATION.applied.title, text });
      setVoiceTrigger("undoRestore");
    } else {
      let text: string;
      if (attempt === 2) text = UNDO_RESULT.windowClosed(event.id);
      else if (attempt === 3) text = UNDO_RESULT.locked(event.id);
      else text = UNDO_RESULT.started(event.id, s6MissingHours(store.getState()));
      block = { tint: "bad", text, showsCharts: true };
      raise({ category: UNDO_NOTIFICATION.failed.category, title: UNDO_NOTIFICATION.failed.title, text });
    }
    store.update((draft) => {
      draft.dataReview.undoResult = block;
    });
    runPurgeJobTick();
  });
  navigate("#/data");
};
