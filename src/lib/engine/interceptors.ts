import { registerBaseHandler, registerInterceptor, setGuard } from "@/lib/state/action-dispatcher";
import { store } from "@/lib/state/store";
import { SESSION_TRANSFERRED_NOTIFICATION } from "@/story/engine/endgameCopy";
import { revokeSharedAccessHandler, runEndgame } from "./endgame";
import { earlierSessionsLadderStep } from "./earlierSessions";
import { onExportCsv } from "./exportCsv";
import { ghostLadderStep } from "./ghostEdit";
import { handoffLadderStep } from "./handoff";
import { registerLadderStep } from "./ladder";
import { onShowReadings } from "./miniScares";
import { noteLadderStep, onSaveNote } from "./notes";
import { mariaLadderStep, runResidentTick } from "./parentInquiry";
import { onPublishAlert } from "./publish";
import { onValidateSeries, purgeLadderStep, runPurgeJobTick, undoPurgeBaseHandler } from "./purge";
import { registerPurgeJobTick, registerResidentTick } from "./quietTicks";
import { sessionSummaryLadderStep } from "./sessionSummary";
import { swapLadderStep } from "./swap";

/**
 * The single place that binds the engine's Interceptors, Base_Handlers, Ladder_Steps and the
 * post-Transfer guard to the Action_Dispatcher and the ladder.
 *
 * No Interceptor is registered for `replyToInquiry`: the foundation's Base_Handler writes the
 * "Reply not delivered" result after the dispatcher has written the SMS Event through the door.
 */
export function registerEngineBindings(): void {
  registerInterceptor("showReadings", onShowReadings);
  registerInterceptor("validateSeries", onValidateSeries);
  registerInterceptor("exportCsv", onExportCsv);
  registerInterceptor("saveNote", onSaveNote);
  registerInterceptor("publishAlert", onPublishAlert);
  registerInterceptor("logOut", (ctx) => ctx.replaceOutcome((lgoEvent) => runEndgame(lgoEvent)));

  registerBaseHandler("undoPurge", undoPurgeBaseHandler);
  registerBaseHandler("revokeSharedAccess", revokeSharedAccessHandler);

  // The Escalation_Ladder, in its own fixed order (the ladder sorts them).
  registerLadderStep(mariaLadderStep);
  registerLadderStep(purgeLadderStep);
  registerLadderStep(noteLadderStep);
  registerLadderStep(handoffLadderStep);
  registerLadderStep(ghostLadderStep);
  registerLadderStep(swapLadderStep);
  registerLadderStep(sessionSummaryLadderStep);
  registerLadderStep(earlierSessionsLadderStep);

  registerResidentTick(runResidentTick);
  registerPurgeJobTick(runPurgeJobTick);

  // After the Transfer the dispatcher refuses every action before any handler runs.
  setGuard(() =>
    store.getState().transferredSession.active
      ? { refuse: true, notification: { ...SESSION_TRANSFERRED_NOTIFICATION } }
      : { refuse: false },
  );
}
