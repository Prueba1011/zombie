import {
  addAssessment,
  logEvent,
  NOTIFICATION_ACTIONS,
  notify,
  store,
  type AppNotification,
  type ConsoleEvent,
  type EventCode,
  type NotificationCategory,
  type StoreState,
} from "@/lib/state/store";
import {
  effectiveSeries,
  overlayKey,
  REPORT_DAY,
  type EffectiveHour,
  type SeriesOverlayEntry,
} from "@/lib/data/readings";
import { GHOST_EDIT } from "@/story/engine/ghostCopy";
import type { ScheduleBItem } from "@/story/scheduleB";
import type { NotificationActionLabel } from "@/story/engine/selfActs";

export interface RaiseInput {
  category: NotificationCategory;
  title: string;
  text: string;
  stamp?: string;
  action?: NotificationActionLabel;
}

/** Raises a Notification, taking its action from the foundation's fixed table by label. */
export function raise(input: RaiseInput): AppNotification {
  return notify(store, {
    category: input.category,
    title: input.title,
    text: input.text,
    ...(input.stamp ? { stamp: input.stamp } : {}),
    ...(input.action ? { action: NOTIFICATION_ACTIONS[input.action] } : {}),
  });
}

export interface GeneratedEventInput {
  code: EventCode;
  station: string;
  value?: string;
  ref?: string;
  via?: string;
  session?: string;
  time?: string;
  id?: string;
}

/** Writes a Generated_Event through `logEvent` under S-0013 unless another session is named. */
export function generate(input: GeneratedEventInput): ConsoleEvent {
  return logEvent(store, {
    code: input.code,
    session: input.session ?? "S-0013",
    station: input.station,
    value: input.value ?? "",
    ref: input.ref ?? "",
    ...(input.via ? { via: input.via } : {}),
    ...(input.time ? { time: input.time } : {}),
    ...(input.id ? { id: input.id } : {}),
  });
}

export interface AssessmentDefinition {
  item: ScheduleBItem;
  description: string;
  amountDollars: number;
  ldaStation: string;
  ldaValue: string;
}

/** Adds an Assessment through the ledger, with its LDA Event, caused by the given Event. */
export function assess(definition: AssessmentDefinition, causingEventId: string) {
  return addAssessment(store, { ...definition, causingEventId });
}

/** "03:00" for hour 3. */
export function hourText(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

// ---------------------------------------------------------------- the S6 11/28 series

/** The overlay entry of S6 11/28 in a draft, created when missing. */
export function s6Entry(draft: StoreState): SeriesOverlayEntry {
  const key = overlayKey("S6", REPORT_DAY);
  if (!draft.seriesOverlay[key]) draft.seriesOverlay[key] = {};
  return draft.seriesOverlay[key];
}

/** The hours of S6 11/28 with the overlay applied. */
export function s6Hours(state: StoreState): EffectiveHour[] {
  return effectiveSeries(state.seriesOverlay, "S6", REPORT_DAY);
}

/** How many of the 24 hours of S6 11/28 have no value. */
export function s6MissingHours(state: StoreState): number {
  return s6Hours(state).filter((h) => h.value === null).length;
}

/** The hours of S6 11/28 that came through the S7 channel and still have a value. */
export function s6S7Hours(state: StoreState): number[] {
  return s6Hours(state)
    .filter((h) => h.status === "s7" && h.value !== null)
    .map((h) => h.hour);
}

/** Whether hour 19:00 of S6 11/28 carries the edited value. */
export function s6EditedHourPublished(state: StoreState): boolean {
  return s6Hours(state)[GHOST_EDIT.hour]?.value === GHOST_EDIT.toValue;
}

/** Whether the S6 11/28 series holds S7-channel or edited hours. */
export function s6HoldsS7OrEditedHours(state: StoreState): boolean {
  return s6S7Hours(state).length > 0 || s6EditedHourPublished(state);
}
