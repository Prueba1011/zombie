import { store, type StoreState } from "@/lib/state/store";
import {
  GHOST_ASSESSMENT,
  GHOST_EDIT,
  GHOST_INCIDENT,
  GHOST_NOTIFICATION,
} from "@/story/engine/ghostCopy";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import { assess, generate, raise, s6Entry, s6Hours } from "./helpers";
import type { LadderStep } from "./ladder";

export const ghostLadderStep: LadderStep = {
  id: "ghost",
  /** Tension 5 or more and an hour 19:00 that still has a value. */
  isDue(state: StoreState): boolean {
    return state.engine.tension >= LADDER_THRESHOLDS.ghost && s6Hours(state)[GHOST_EDIT.hour].value !== null;
  },
  // The Endgame never releases the ghost edit.
  relaxedIsDue(): boolean {
    return false;
  },
  fire(): void {
    store.batch(() => {
      store.update((draft) => {
        const entry = s6Entry(draft);
        entry.valueOverrides = { ...(entry.valueOverrides ?? {}), [GHOST_EDIT.hour]: GHOST_EDIT.toValue };
      });
      const edit = generate({ code: "EDT", station: GHOST_EDIT.station, value: GHOST_EDIT.eventValue });
      assess(GHOST_ASSESSMENT, edit.id);
      store.update((draft) => {
        draft.openIncidents.push(GHOST_INCIDENT);
      });
      raise({ category: GHOST_NOTIFICATION.category, title: GHOST_NOTIFICATION.title, text: GHOST_NOTIFICATION.text, action: GHOST_NOTIFICATION.action });
    });
  },
};
