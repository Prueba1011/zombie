import { classify } from "@/lib/data/aqi";
import { dayLabel, REPORT_DAY, type DayString, type StationCode } from "@/lib/data/readings";
import { reportText, seriesCheckWith } from "@/lib/data/validator";
import { ALERTS_PAGE, DATA_REVIEW, INBOX_PAGE, NOTES_PAGE, SIGNED_OUT } from "@/story/copy";
import {
  registerBaseHandler,
  registerEventSpec,
  registerPlaceholderSpecs,
  type ActionPayload,
} from "./action-dispatcher";
import { navigate } from "./router";
import { completeRunbookStep, markStep9ByVisitor } from "./runbook";
import { localTime, notify, store, type ResultBlock } from "./store";

function stationOf(payload: ActionPayload): StationCode | "ALL" {
  return (payload.station as StationCode | "ALL") ?? "S6";
}

function dayOf(payload: ActionPayload): DayString {
  return (payload.day as DayString) ?? REPORT_DAY;
}

/** "S6 11/28" or "* 11/28" for all stations. */
function seriesRef(payload: ActionPayload): string {
  const station = stationOf(payload);
  return `${station === "ALL" ? "*" : station} ${dayLabel(dayOf(payload))}`;
}

let registered = false;

/**
 * Registers the EventSpec and Base_Handler of the seven actions that the foundation owns and the
 * placeholder EventSpec of the six that later specs handle.
 */
export function registerFoundationActions(): void {
  if (registered) return;
  registered = true;
  registerPlaceholderSpecs();

  // Show readings
  registerEventSpec("showReadings", { describe: (p) => ({ code: "QRY", station: seriesRef(p), value: "", ref: "" }) });
  registerBaseHandler("showReadings", ({ payload }) => {
    store.update((draft) => {
      draft.dataReview.station = stationOf(payload);
      draft.dataReview.day = dayOf(payload);
      draft.dataReview.revealed = true;
    });
  });

  // Validate series
  registerEventSpec("validateSeries", { describe: (p) => ({ code: "VAL", station: seriesRef(p), value: "", ref: "" }) });
  registerBaseHandler("validateSeries", ({ payload }) => {
    const station = stationOf(payload);
    if (station === "ALL") return;
    const day = dayOf(payload);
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
    if (station === "S6" && day === REPORT_DAY) completeRunbookStep(4);
  });

  // Export CSV
  registerEventSpec("exportCsv", { describe: (p) => ({ code: "EXP", station: seriesRef(p), value: "", ref: "" }) });
  registerBaseHandler("exportCsv", ({ payload, event }) => {
    store.update((draft) => {
      draft.dataReview.station = stationOf(payload);
      draft.dataReview.day = dayOf(payload);
      draft.dataReview.exportResult = {
        tint: "info",
        text: DATA_REVIEW.exportResult(event.id, dayLabel(dayOf(payload))),
      };
    });
  });

  // Save note
  registerEventSpec("saveNote", { describe: () => ({ code: "NOT", station: "", value: "", ref: "" }) });
  registerBaseHandler("saveNote", ({ payload, event }) => {
    const text = String(payload.text ?? "");
    if (text.trim() === "") return;
    store.update((draft) => {
      draft.notes.s0013 = { text, meta: `today · ${localTime()} · ${event.id}`, eventId: event.id };
      draft.pageResults.notes = { tint: "ok", text: NOTES_PAGE.saved(event.id) };
    });
    notify(store, {
      category: "ok",
      title: NOTES_PAGE.notification.title,
      text: NOTES_PAGE.notification.text(event.id),
    });
    completeRunbookStep(6);
  });

  // Publish alert
  registerEventSpec("publishAlert", {
    describe: (p) => ({ code: "PUB", station: `${String(p.station ?? "S6")} 11/28`, value: "", ref: "" }),
  });
  registerBaseHandler("publishAlert", ({ payload, event }) => {
    const station = (payload.station as StationCode) ?? "S6";
    const result = seriesCheckWith(store.getState().seriesOverlay, REPORT_DAY, station);
    const mean = result.valid && result.dailyMean !== undefined ? String(result.dailyMean) : "—";
    const category = result.valid && result.dailyMean !== undefined ? classify(result.dailyMean) : "—";
    const text = `${ALERTS_PAGE.published(event.id, station, mean, result.hoursWithData, category)}\n${ALERTS_PAGE.recall}`;
    store.update((draft) => {
      draft.publishedAlerts[station] = true;
      draft.pageResults.alerts = { tint: "ok", text };
    });
    notify(store, {
      category: "ok",
      title: ALERTS_PAGE.notification.title,
      text: ALERTS_PAGE.notification.text(station),
    });
    completeRunbookStep(7);
  });

  // Reply to an inquiry
  registerEventSpec("replyToInquiry", {
    describe: (p) => ({ code: "SMS", station: "", value: "", ref: String(p.ticketId ?? "") }),
  });
  registerBaseHandler("replyToInquiry", ({ payload, event }) => {
    const ticketId = String(payload.ticketId ?? "");
    const text = String(payload.text ?? "");
    if (text.trim() === "") return;
    store.update((draft) => {
      const ticket = draft.tickets.find((t) => t.id === ticketId);
      if (!ticket) return;
      ticket.messages.push({ sender: INBOX_PAGE.signature, time: localTime(), text });
      draft.pageResults.inbox = { ticketId, block: { tint: "warn", text: INBOX_PAGE.notDelivered(event.id) } };
    });
  });

  // Log out
  registerEventSpec("logOut", { describe: () => ({ code: "LGO", station: "", value: "", ref: "" }) });
  registerBaseHandler("logOut", ({ event }) => {
    store.update((draft) => {
      draft.signedOut = { active: true, resultText: SIGNED_OUT.logoutResult(event.id) };
    });
    markStep9ByVisitor();
    navigate("#/signed-out");
  });
}
