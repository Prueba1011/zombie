import { classify } from "@/lib/data/aqi";
import { REPORT_DAY, type StationCode } from "@/lib/data/readings";
import { seriesCheckWith } from "@/lib/data/validator";
import type { InterceptorContext } from "@/lib/state/action-dispatcher";
import { completeRunbookStep } from "@/lib/state/runbook";
import { store, type ResultBlock } from "@/lib/state/store";
import { ALERTS_PAGE } from "@/story/copy";
import {
  PUBLISH_ASSESSMENT,
  PUBLISH_BLOCKED_REFERENCE,
  PUBLISH_NOTIFICATION_CHARGE_SUFFIX,
  PUBLISH_RESULT,
  RELEASE_CODE,
} from "@/story/engine/publishCopy";
import { setVoiceTrigger } from "./s0001Voice";
import { assess, raise, s6EditedHourPublished, s6HoldsS7OrEditedHours, s6S7Hours } from "./helpers";

/** Release code rule: trimmed and upper-cased, then compared with RL-2811. */
export function releaseCodeMatches(code: string): boolean {
  return code.trim().toUpperCase() === RELEASE_CODE;
}

/**
 * The `publishAlert` Interceptor. S6 needs the release code while its 11/28 series holds
 * S7-channel or edited hours. A correct code with such hours charges B-4 $10,000.
 */
export function onPublishAlert(ctx: InterceptorContext): void {
  const payload = ctx.payload;
  ctx.replaceOutcome((event) => {
    store.batch(() => {
      const station = ((payload.station as StationCode | undefined) ?? "S6") as StationCode;
      const state = store.getState();
      const requiresCode = station === "S6" && s6HoldsS7OrEditedHours(state);

      if (requiresCode && !releaseCodeMatches(String(payload.code ?? ""))) {
        store.update((draft) => {
          const written = draft.events.find((e) => e.id === event.id);
          if (written) written.ref = PUBLISH_BLOCKED_REFERENCE;
          // No Notification carries this outcome, so the result takes the tint warn.
          draft.pageResults.alerts = { tint: "warn", text: PUBLISH_RESULT.blocked(event.id) };
        });
        return;
      }

      const check = seriesCheckWith(state.seriesOverlay, REPORT_DAY, station);
      const mean = check.valid && check.dailyMean !== undefined ? String(check.dailyMean) : "—";
      const category = check.valid && check.dailyMean !== undefined ? classify(check.dailyMean) : "—";
      const lines = [ALERTS_PAGE.published(event.id, station, mean, check.hoursWithData, category)];
      if (requiresCode) {
        const s7Count = s6S7Hours(state).length;
        if (s7Count > 0) lines.push(PUBLISH_RESULT.s7Hours(s7Count));
        if (s6EditedHourPublished(state)) lines.push(PUBLISH_RESULT.editedHour);
        assess(PUBLISH_ASSESSMENT, event.id);
        lines.push(PUBLISH_RESULT.charge);
      }
      lines.push(ALERTS_PAGE.recall);

      const category2: ResultBlock["tint"] = requiresCode ? "bad" : "ok";
      store.update((draft) => {
        draft.publishedAlerts[station] = true;
        draft.pageResults.alerts = { tint: category2, text: lines.join("\n") };
      });
      raise({
        category: requiresCode ? "bad" : "ok",
        title: ALERTS_PAGE.notification.title,
        text: `${ALERTS_PAGE.notification.text(station)}${requiresCode ? PUBLISH_NOTIFICATION_CHARGE_SUFFIX : ""}`,
      });
      completeRunbookStep(7);
      setVoiceTrigger("publish");
    });
  });
}
