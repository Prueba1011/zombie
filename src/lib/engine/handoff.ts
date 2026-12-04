import { openSharedModal, type SharedModalButton, type SharedModalRequest } from "@/lib/state/shared-modal";
import { store, type StoreState } from "@/lib/state/store";
import { HANDOFF_DIALOG, HANDOFF_EVENT, HANDOFF_NOTIFICATION } from "@/story/engine/handoffCopy";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import { generate, raise } from "./helpers";
import type { LadderStep } from "./ladder";
import { armRunbookUpdated } from "./miniScares";

type HandoffRequest = Omit<SharedModalRequest, "id" | "dismissal">;

/** The Handoff_Dialog. The ladder step and the reload recovery build it from here. */
export function buildHandoffRequest(): HandoffRequest {
  const buttons: SharedModalButton[] = HANDOFF_DIALOG.buttons.map((label) => ({
    label,
    onPress: () => grantHandoff(label),
  }));
  return { title: HANDOFF_DIALOG.title, body: HANDOFF_DIALOG.body, buttons };
}

/** Both buttons grant control. Tension stays as it is. */
export function grantHandoff(label: string): void {
  store.batch(() => {
    const event = generate({ code: HANDOFF_EVENT.code, station: HANDOFF_EVENT.station, value: HANDOFF_EVENT.value, ref: label.toLowerCase() });
    store.update((draft) => {
      draft.sharedControl = true;
    });
    raise({
      category: HANDOFF_NOTIFICATION.category,
      title: HANDOFF_NOTIFICATION.title,
      text: HANDOFF_NOTIFICATION.text(event.id),
    });
    armRunbookUpdated(true);
  });
}

export const handoffLadderStep: LadderStep = {
  id: "handoff",
  isDue(state: StoreState): boolean {
    return state.engine.tension >= LADDER_THRESHOLDS.handoff;
  },
  // The Endgame never releases the handoff.
  relaxedIsDue(): boolean {
    return false;
  },
  fire(): void {
    openSharedModal(buildHandoffRequest());
  },
};

/**
 * On load: the dialog was open at the reload (its step has fired and no HND Event exists), so it
 * opens again as if it had just opened. It writes no Event, raises no Notification and leaves
 * Tension alone.
 */
export function reopenHandoffIfPending(): void {
  const state = store.getState();
  const pending =
    !state.transferredSession.active &&
    state.engine.ladder.fired.handoff &&
    !state.events.some((e) => e.code === "HND");
  if (pending) openSharedModal(buildHandoffRequest());
}
