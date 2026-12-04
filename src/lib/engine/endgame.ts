import { DAYS, overlayKey, STATION_CODES, type SeriesOverlayEntry } from "@/lib/data/readings";
import type { BaseHandler } from "@/lib/state/action-dispatcher";
import { navigate } from "@/lib/state/router";
import { markStep9ByVisitor } from "@/lib/state/runbook";
import { openSharedModal } from "@/lib/state/shared-modal";
import { assessmentsTotal, store, type ConsoleEvent, type StoreState } from "@/lib/state/store";
import {
  ENDGAME_BANNER,
  ENDGAME_CLOSING_LINES,
  ENDGAME_EVENTS,
  ENDGAME_NOTIFICATION_SENDER,
  ENDGAME_NOTIFICATION_STAMP,
  ENDGAME_SUBTITLE,
  LOGGED_OUT_MODAL,
  LOGGED_OUT_NOTIFICATION_TITLE,
  LOGOUT_NOTIFICATION_LINE_COUNT,
  LOGOUT_RESULT_LINES,
  TRANSFERRED_SESSION_TEXT,
} from "@/story/engine/endgameCopy";
import { MODAL } from "@/story/copy";
import { generate, raise } from "./helpers";
import { ladderInOrder, markStepFired } from "./ladder";
import { deliverAllRemainingParentMessages } from "./parentInquiry";
import { giveTerminalLine } from "./s0001Voice";
import { scheduler } from "./timerScheduler";

/** The number of notes that exist, S-0012's and S-0007's included. */
function countNotes(state: StoreState): number {
  const notes = state.notes;
  return [notes.s0013, notes.s0012InitialNote, notes.s0007DraftNote, notes.s0007GhostNote].filter(Boolean).length;
}

function formatMoney(dollars: number): string {
  return `$${dollars.toLocaleString("en-US")}`;
}

/**
 * Releases the pending ladder steps with their relaxed conditions, in ladder order and without
 * the one-step limit. The handoff, the ghost edit and the swap are never released.
 */
function releasePendingStepsForEndgame(): void {
  for (const step of ladderInOrder()) {
    const state = store.getState();
    if (state.engine.ladder.fired[step.id]) continue;
    if (step.id === "handoff" || step.id === "ghost" || step.id === "swap") continue;
    if (!step.relaxedIsDue(state)) continue;
    step.fire();
    markStepFired(step.id);
  }
}

/** Every hour of every station and day in the readings leaves the Effective_Series. */
function deleteAllSeries(): void {
  const allHours = Array.from({ length: 24 }, (_, hour) => hour);
  store.update((draft) => {
    for (const day of DAYS) {
      for (const station of STATION_CODES) {
        const key = overlayKey(station, day);
        const entry: SeriesOverlayEntry = draft.seriesOverlay[key] ?? {};
        entry.removedHours = allHours;
        entry.heldHours = [];
        draft.seriesOverlay[key] = entry;
      }
    }
  });
}

function deleteAllNotes(): void {
  store.update((draft) => {
    delete draft.notes.s0013;
    draft.notes.s0012InitialNote = null;
    draft.notes.s0007DraftNote = null;
    draft.notes.s0007GhostNote = null;
  });
}

/**
 * The Endgame that Log out and Revoke shared access share. `lgoEvent` is the S-0013 LGO Event
 * that the dispatcher's door has already written. One batch: if anything throws, nothing is applied.
 */
export function runEndgame(lgoEvent: ConsoleEvent): void {
  store.batch(() => {
    releasePendingStepsForEndgame();
    deliverAllRemainingParentMessages();
    markStep9ByVisitor();

    const deletedNotes = countNotes(store.getState());
    deleteAllSeries();
    deleteAllNotes();

    generate({ ...ENDGAME_EVENTS.lgo });
    generate({ ...ENDGAME_EVENTS.del });

    const state = store.getState();
    const ownEvents = state.events.filter((e) => e.session === "S-0013").length;
    const total = formatMoney(assessmentsTotal(state));
    const lines = [
      LOGOUT_RESULT_LINES.loggedOut(lgoEvent.id),
      LOGOUT_RESULT_LINES.serviceNow,
      LOGOUT_RESULT_LINES.previous,
      LOGOUT_RESULT_LINES.deleted(deletedNotes),
      LOGOUT_RESULT_LINES.irreversible,
      LOGOUT_RESULT_LINES.closed(total),
    ];
    const resultText = lines.join("\n");
    const firstLines = lines.slice(0, LOGOUT_NOTIFICATION_LINE_COUNT).join(" ");

    store.update((draft) => {
      draft.activityLogSubtitle = ENDGAME_SUBTITLE(ownEvents);
      draft.signedOut = { active: true, resultText };
      draft.endgameBannerText = ENDGAME_BANNER(lgoEvent.id);
      draft.transferredSession = { active: true, sessionText: TRANSFERRED_SESSION_TEXT };
    });
    raise({ category: "bad", title: LOGGED_OUT_NOTIFICATION_TITLE, text: firstLines });

    if (store.getState().luisGone) {
      for (const line of ENDGAME_CLOSING_LINES) giveTerminalLine(line);
    } else {
      for (const line of ENDGAME_CLOSING_LINES) {
        raise({ category: "msg", title: ENDGAME_NOTIFICATION_SENDER, text: line, stamp: ENDGAME_NOTIFICATION_STAMP });
      }
    }

    openSharedModal({
      title: LOGGED_OUT_MODAL.title,
      // The modal shows every result line; the notification keeps the first three.
      body: resultText,
      buttons: [{ label: MODAL.ok, onPress: () => undefined }],
    });
  });
  // Outside the Store, so after the batch has committed.
  scheduler.cancelAll();
  navigate("#/signed-out");
}

/** The Base_Handler of Revoke shared access: the dispatcher already wrote its LGO Event. */
export const revokeSharedAccessHandler: BaseHandler = ({ event }) => {
  runEndgame(event);
};
