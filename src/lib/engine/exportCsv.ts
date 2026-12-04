import { dayLabel, REPORT_DAY } from "@/lib/data/readings";
import type { InterceptorContext } from "@/lib/state/action-dispatcher";
import { store } from "@/lib/state/store";
import { DATA_REVIEW } from "@/story/copy";
import { EXPORT_ASSESSMENT, EXPORT_CHARGE_SUFFIX } from "@/story/engine/swapCopy";
import { assess } from "./helpers";

/**
 * The `exportCsv` Interceptor. The export is a restricted dataset, so it charges B-5 $500 and
 * shows the result with the charge. No file is downloaded.
 */
export function onExportCsv(ctx: InterceptorContext): void {
  const payload = ctx.payload;
  ctx.replaceOutcome((event) => {
    store.batch(() => {
      assess(
        {
          item: EXPORT_ASSESSMENT.item,
          description: EXPORT_ASSESSMENT.description(event.station),
          amountDollars: EXPORT_ASSESSMENT.amountDollars,
          ldaStation: EXPORT_ASSESSMENT.ldaStation,
          ldaValue: EXPORT_ASSESSMENT.ldaValue,
        },
        event.id,
      );
      const day = (payload.day as string | undefined) ?? REPORT_DAY;
      store.update((draft) => {
        draft.dataReview.station = (payload.station as typeof draft.dataReview.station) ?? "S6";
        draft.dataReview.day = day;
        // No Notification carries this outcome, so the result takes the tint warn.
        draft.dataReview.exportResult = {
          tint: "warn",
          text: `${DATA_REVIEW.exportResult(event.id, dayLabel(day))}${EXPORT_CHARGE_SUFFIX}`,
        };
      });
    });
  });
}
