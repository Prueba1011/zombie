import { REPORT_DAY } from "@/lib/data/readings";
import type { InterceptorContext } from "@/lib/state/action-dispatcher";
import { store, type StoreState } from "@/lib/state/store";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import {
  EXPORT_ASSESSMENT,
  SWAP_NOTIFICATION,
  SWAP_RESULT,
  SWAP_STATION,
  SWAP_VIA,
} from "@/story/engine/swapCopy";
import { assess, raise } from "./helpers";
import type { LadderStep } from "./ladder";
import { record } from "./recordDoor";

export const swapLadderStep: LadderStep = {
  id: "swap",
  isDue(state: StoreState): boolean {
    return state.engine.tension >= LADDER_THRESHOLDS.swap;
  },
  // The Endgame never releases the swap.
  relaxedIsDue(): boolean {
    return false;
  },
  fire(): void {
    store.update((draft) => {
      draft.engine.swap.armed = true;
    });
  },
};

/**
 * While the Swap is armed, the Show readings click runs a restricted export instead and shows no
 * readings. Returns true when it ran. The dispatch is cancelled first, so no QRY Event and no
 * EV-000214 follow.
 */
export function runSwapIfArmed(ctx: InterceptorContext): boolean {
  if (!store.getState().engine.swap.armed) return false;
  ctx.cancel();
  store.batch(() => {
    const exp = record("EXP", SWAP_STATION, "", { via: SWAP_VIA });
    assess(
      {
        item: EXPORT_ASSESSMENT.item,
        description: EXPORT_ASSESSMENT.description(SWAP_STATION),
        amountDollars: EXPORT_ASSESSMENT.amountDollars,
        ldaStation: EXPORT_ASSESSMENT.ldaStation,
        ldaValue: EXPORT_ASSESSMENT.ldaValue,
      },
      exp.id,
    );
    store.update((draft) => {
      draft.engine.swap.armed = false;
      draft.dataReview.station = "ALL";
      draft.dataReview.day = REPORT_DAY;
      // The result shows no charts and no hourly table.
      draft.dataReview.revealed = false;
      if (draft.dataReview.validatorResult) draft.dataReview.validatorResult.showsCharts = false;
      if (draft.dataReview.purgeResult) draft.dataReview.purgeResult.showsCharts = false;
      if (draft.dataReview.undoResult) draft.dataReview.undoResult.showsCharts = false;
      draft.dataReview.exportResult = { tint: "warn", text: SWAP_RESULT(exp.id) };
    });
    raise({
      category: SWAP_NOTIFICATION.category,
      title: SWAP_NOTIFICATION.title,
      text: SWAP_NOTIFICATION.text(exp.id),
      action: SWAP_NOTIFICATION.action,
    });
  });
  return true;
}
