import { store, type StoreState } from "@/lib/state/store";
import { EARLIER_SESSIONS } from "@/story/engine/earlierSessions";
import { COMPLIANCE_UPDATED_NOTIFICATION, LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import { raise } from "./helpers";
import type { LadderStep } from "./ladder";

export const earlierSessionsLadderStep: LadderStep = {
  id: "list",
  isDue(state: StoreState): boolean {
    return state.engine.ladder.fired.maria && state.assessments.length >= LADDER_THRESHOLDS.listAssessments;
  },
  // The Endgame releases the list always.
  relaxedIsDue(): boolean {
    return true;
  },
  fire(): void {
    store.batch(() => {
      store.update((draft) => {
        draft.earlierSessions = EARLIER_SESSIONS.map((row) => ({ ...row }));
      });
      raise({ ...COMPLIANCE_UPDATED_NOTIFICATION });
    });
  },
};
