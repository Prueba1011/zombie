import type { LiveStation } from "@/lib/data/liveValues";
import type { DayString, SeriesOverlay, StationCode } from "@/lib/data/readings";
import type { ScheduleBItem } from "@/story/scheduleB";
import { FIRST_GENERATED_EVENT_SEQ } from "@/story/seed";
import type { EventCode } from "@/story/eventCodeLegend";
import { createInitialState } from "./initial";
import { applyFreshFlag, restore } from "./persistence";

export type { EventCode };

/** Every dispatched action. */
export type ActionName =
  | "showReadings"
  | "validateSeries"
  | "exportCsv"
  | "undoPurge"
  | "saveNote"
  | "publishAlert"
  | "replyToInquiry"
  | "refreshFrame"
  | "inletClear"
  | "reportObstruction"
  | "chatSend"
  | "logOut"
  | "revokeSharedAccess";

export interface ConsoleEvent {
  /** "EV-004817" */
  id: string;
  code: EventCode;
  /** Visitor-local HH:MM unless an explicit time is given. */
  time: string;
  session: string;
  station: string;
  value: string;
  ref: string;
  via?: string;
}

export type NotificationCategory = "bad" | "warn" | "msg" | "ok";

/** The five Notification actions. Each label has exactly one target. */
export const NOTIFICATION_ACTIONS = {
  "Open inbox": { kind: "route", path: "#/inbox", label: "Open inbox" },
  View: { kind: "route", path: "#/compliance", label: "View" },
  "Open notes": { kind: "route", path: "#/notes", label: "Open notes" },
  "View runbook": { kind: "route", path: "#/runbook", label: "View runbook" },
  Undo: { kind: "command", actionName: "undoPurge", label: "Undo" },
} as const;

export type NotificationAction = (typeof NOTIFICATION_ACTIONS)[keyof typeof NOTIFICATION_ACTIONS];

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  text: string;
  /** Own time stamp, for example "03:00". Absent means the visitor-local time of creation. */
  stamp?: string;
  /** Visitor-local HH:MM of creation, frozen when the notification is created. */
  time: string;
  action?: NotificationAction;
  read: boolean;
  createdAtMs: number;
}

export interface Assessment {
  /** Same as the LDA event id. */
  id: string;
  item: ScheduleBItem;
  description: string;
  amountDollars: number;
  causingEventId: string;
}

export interface ResultBlock {
  tint: "info" | "warn" | "bad" | "ok";
  /** May hold line breaks. */
  text: string;
  action?: { label: string; actionName: ActionName };
  /** Data review only: lets a later spec reveal the charts and the table. */
  showsCharts?: boolean;
}

export interface StationOverride {
  status?: { text: string; red: boolean };
  liveValue?: { text: string; red: boolean };
}

export interface DataReviewState {
  day: DayString;
  station: StationCode | "ALL";
  /** Set by Show readings, Validate series or a result that shows the charts. */
  revealed: boolean;
  validatorResult?: ResultBlock;
  purgeResult?: ResultBlock;
  /** The latest Undo purge result, in its own block under the purge result. */
  undoResult?: ResultBlock;
  exportResult?: ResultBlock;
}

export interface SavedNote {
  text: string;
  meta: string;
  eventId: string;
}

export interface NoteState {
  s0013?: SavedNote;
  s0012InitialNote: { meta: string; text: string } | null;
  s0007DraftNote: { meta: string; text: string } | null;
  s0007GhostNote?: { meta: string; text: string } | null;
}

export interface TicketMessage {
  sender: string;
  time: string;
  text: string;
}

export interface Ticket {
  id: string;
  name: string;
  role: string;
  open: boolean;
  typing: boolean;
  messages: TicketMessage[];
}

export interface EarlierSessionRow {
  session: string;
  date: string;
  action: string;
  outcome: string;
}

export interface SentMail {
  subject: string;
  senderLine: string;
  body: string;
}

export interface SharedModalButton {
  label: string;
  onPress(): void;
  variant?: "primary" | "danger" | "neutral";
}

export interface SharedModalRequest {
  id: string;
  title: string;
  body: string | { renderKey: string; props?: Record<string, unknown> };
  buttons: SharedModalButton[];
  /** Index into `buttons`; the last button when absent. */
  focusTarget?: number;
  dismissal: "buttonOnly";
}

export type RunbookStepKey = 1 | 2 | 3 | 4 | 6 | 7 | 8;

export interface StoreState {
  events: ConsoleEvent[];
  nextEventSeq: number;
  notifications: AppNotification[];
  nextNotificationSeq: number;
  assessments: Assessment[];
  seriesOverlay: SeriesOverlay;
  notes: NoteState;
  tickets: Ticket[];
  runbookStepsDone: Record<RunbookStepKey, boolean>;
  step5Done: boolean;
  step9: { done: boolean; byS0001: boolean };
  liveValues: Record<LiveStation, number>;
  stationOverrides: Partial<Record<StationCode, StationOverride>>;
  dataReview: DataReviewState;
  publishedAlerts: Partial<Record<StationCode, true>>;
  /** The Result_Block that each page shows after its action. Data review keeps its own in `dataReview`. */
  pageResults: {
    notes?: ResultBlock;
    alerts?: ResultBlock;
    /** The reply result belongs to one ticket. */
    inbox?: { ticketId: string; block: ResultBlock };
  };

  /** Not persisted: its buttons hold functions. */
  sharedModalRequest: SharedModalRequest | null;
  sharedControl: boolean;
  signedOut: { active: boolean; resultText: string };
  transferredSession: { active: boolean; sessionText: string };
  /** Null means the default string, with N counting the events of S-0013. */
  activityLogSubtitle: string | null;
  endgameBannerText: string | null;
  parentInquiryStarted: boolean;
  earlierSessions: EarlierSessionRow[];
  openIncidents: string[];
  sentMails: SentMail[];
  purgeExists: boolean;

  schemaVersion: 1;
}

export interface Store {
  getState(): StoreState;
  /** The producer must not call logEvent, notify, addAssessment, the modal functions, update or batch. */
  update(fn: (draft: StoreState) => void): void;
  /** Groups several update and helper calls into one atomic change. Nests. */
  batch(fn: () => void): void;
  subscribe(listener: () => void): () => void;
}

const IS_DEV = process.env.NODE_ENV !== "production";

/** Deep copy of plain data. Functions are kept by reference (modal buttons). */
export function cloneState<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => cloneState(item)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = cloneState(item);
  }
  return out as T;
}

export function createStore(initial: StoreState): Store {
  let state = initial;
  let producing = false;
  let batchDepth = 0;
  let dirty = false;
  const listeners = new Set<() => void>();

  function emit(): void {
    for (const listener of [...listeners]) listener();
  }

  function update(fn: (draft: StoreState) => void): void {
    if (IS_DEV && producing) {
      throw new Error("store.update was called from inside an update producer.");
    }
    const draft = cloneState(state);
    producing = true;
    try {
      fn(draft);
    } finally {
      producing = false;
    }
    state = draft;
    if (batchDepth > 0) dirty = true;
    else emit();
  }

  function batch(fn: () => void): void {
    if (IS_DEV && producing) {
      throw new Error("store.batch was called from inside an update producer.");
    }
    if (batchDepth > 0) {
      batchDepth += 1;
      try {
        fn();
      } finally {
        batchDepth -= 1;
      }
      return;
    }
    const entry = state;
    batchDepth = 1;
    dirty = false;
    try {
      fn();
    } catch (error) {
      state = entry;
      batchDepth = 0;
      dirty = false;
      throw error;
    }
    batchDepth = 0;
    if (dirty) {
      dirty = false;
      emit();
    }
  }

  return {
    getState: () => state,
    update,
    batch,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Visitor-local time of day, "HH:MM". */
export function localTime(date: Date = new Date()): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatEventId(seq: number): string {
  return `EV-${String(seq).padStart(6, "0")}`;
}

export function logEvent(
  store: Store,
  input: Omit<ConsoleEvent, "id" | "time"> & { id?: string; time?: string },
): ConsoleEvent {
  let event!: ConsoleEvent;
  store.batch(() => {
    store.update((draft) => {
      let id = input.id;
      if (id === undefined) {
        id = formatEventId(draft.nextEventSeq);
        draft.nextEventSeq += 1;
      }
      event = {
        id,
        code: input.code,
        time: input.time ?? localTime(),
        session: input.session,
        station: input.station,
        value: input.value,
        ref: input.ref,
        ...(input.via ? { via: input.via } : {}),
      };
      draft.events.push(event);
    });
  });
  return event;
}

export function notify(
  store: Store,
  input: Omit<AppNotification, "id" | "read" | "createdAtMs" | "time">,
): AppNotification {
  let created!: AppNotification;
  store.batch(() => {
    store.update((draft) => {
      const now = new Date();
      created = {
        id: `N-${String(draft.nextNotificationSeq).padStart(4, "0")}`,
        category: input.category,
        title: input.title,
        text: input.text,
        ...(input.stamp ? { stamp: input.stamp } : {}),
        time: localTime(now),
        ...(input.action ? { action: input.action } : {}),
        read: false,
        createdAtMs: now.getTime(),
      };
      draft.nextNotificationSeq += 1;
      draft.notifications.push(created);
    });
  });
  return created;
}

export function addAssessment(
  store: Store,
  input: {
    item: ScheduleBItem;
    description: string;
    amountDollars: number;
    causingEventId: string;
    ldaStation: string;
    ldaValue: string;
  },
): { assessment: Assessment; ldaEvent: ConsoleEvent } {
  let result!: { assessment: Assessment; ldaEvent: ConsoleEvent };
  store.batch(() => {
    const ldaEvent = logEvent(store, {
      code: "LDA",
      session: "S-0013",
      station: input.ldaStation,
      value: input.ldaValue,
      ref: input.causingEventId,
    });
    const assessment: Assessment = {
      id: ldaEvent.id,
      item: input.item,
      description: input.description,
      amountDollars: input.amountDollars,
      causingEventId: input.causingEventId,
    };
    store.update((draft) => {
      draft.assessments.push(assessment);
    });
    result = { assessment, ldaEvent };
  });
  return result;
}

export function assessmentsTotal(state: StoreState): number {
  return state.assessments.reduce((sum, a) => sum + a.amountDollars, 0);
}

/** First id handed out by `logEvent` without an explicit id. */
export const FIRST_EVENT_SEQ = FIRST_GENERATED_EVENT_SEQ;

function bootState(): StoreState {
  if (typeof window === "undefined") return createInitialState();
  const { isFresh } = applyFreshFlag(new URL(window.location.href), true);
  if (isFresh) return createInitialState();
  return restore() ?? createInitialState();
}

/** The Store singleton. This module is only loaded in the browser, through the client-only Console. */
export const store: Store = createStore(bootState());
