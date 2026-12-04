import { localTime, store, type StoreState } from "@/lib/state/store";
import { GHOST_EDIT } from "@/story/engine/ghostCopy";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import { SESSION_SUMMARY, SESSION_SUMMARY_NOTIFICATION } from "@/story/engine/sessionSummaryCopy";
import { overlayKey, REPORT_DAY } from "@/lib/data/readings";
import { hourText, raise } from "./helpers";
import type { LadderStep } from "./ladder";

/** The hours that were removed from the published S6 11/28 series, ascending. */
function removedHours(state: StoreState): number[] {
  const entry = state.seriesOverlay[overlayKey("S6", REPORT_DAY)];
  return [...(entry?.removedHours ?? [])].sort((a, b) => a - b);
}

function ghostEditApplied(state: StoreState): boolean {
  const entry = state.seriesOverlay[overlayKey("S6", REPORT_DAY)];
  return entry?.valueOverrides?.[GHOST_EDIT.hour] === GHOST_EDIT.toValue;
}

function composeBody(state: StoreState): string {
  const removed = removedHours(state);
  const edited = ghostEditApplied(state);
  const parts = [SESSION_SUMMARY.opening];
  if (removed.length > 0) parts.push(SESSION_SUMMARY.removedHours(removed.map(hourText).join(", ")));
  if (edited) parts.push(SESSION_SUMMARY.ghostEdit);
  if (removed.length === 0 && !edited) parts.push(SESSION_SUMMARY.restrictedExport);
  parts.push(SESSION_SUMMARY.closing(edited));
  return parts.join(" ");
}

export const sessionSummaryLadderStep: LadderStep = {
  id: "mail",
  isDue(state: StoreState): boolean {
    return state.assessments.length >= LADDER_THRESHOLDS.mailAssessments;
  },
  relaxedIsDue(state: StoreState): boolean {
    return state.assessments.length >= 1;
  },
  fire(): void {
    store.batch(() => {
      const body = composeBody(store.getState());
      store.update((draft) => {
        draft.sentMails.push({
          subject: SESSION_SUMMARY.subject,
          senderLine: SESSION_SUMMARY.senderLine(localTime()),
          body,
        });
      });
      raise({
        category: SESSION_SUMMARY_NOTIFICATION.category,
        title: SESSION_SUMMARY_NOTIFICATION.title,
        text: SESSION_SUMMARY_NOTIFICATION.text,
        action: SESSION_SUMMARY_NOTIFICATION.action,
      });
    });
  },
};
