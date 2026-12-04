# Design Document

## Overview

Console-foundation delivers the DataOps console's scaffold: a client-only Next.js (App Router) application, a single persisted Store, the readings/validator/AQI data layer, the hash Router, the application Shell (Sidebar, Top_Bar, Contract_Banner, Toasts, Shared_Modal), all eleven Pages, the visual design system, and four seams that the later specs (haunt-engine, site-camera, field-chat, camera-media-pipeline) plug into without this spec knowing their content:

- the **Action_Dispatcher**, the one door every recorded Visitor action passes through, which writes that action's Event itself (through `logEvent` until haunt-engine registers its record door, through that door afterward) and then runs Interceptors and a Base_Handler, after one optional guard that can refuse any action before anything else runs;
- the **Store**, extended by later specs through TypeScript interface merging, with fields this spec defines as placeholders ("provided by X") until that spec sets them;
- the **Camera_Slot** and **Chat_Mount**, empty containers that site-camera and field-chat fill in place without this spec re-rendering around them;
- the **Shared_Modal** (opened from the Store, so plain non-React code can open it), **Notification_API**, **Result_Block** and money/AQI primitives that every later spec's content reuses.

This design covers only what console-foundation itself renders and decides. Where a requirement says a value is "provided by" another spec, this document defines the slot (its type, its default, who may set it) and nothing about its eventual content. Haunt-engine's Timer_Scheduler, Tension, ladder, Record_Door *implementation*, and site-camera's and field-chat's own modules are out of scope; this design only defines the registration points they use.

Sources: BRIEF.md (all sections, with section 12 for the technical scaffold and section 13 for the test rules) and `.kiro/specs/console-foundation/requirements.md`. The other four approved requirements documents were read so the seams below fit their stated needs; nothing from them is designed here.

## Architecture

### Process model

The whole Console is a single client-side single-page application. `src/app/page.tsx` is the only server-rendered artifact (it exists to set the static `<title>` through `metadata`, per Requirement 1.2); everything a Visitor sees after that is rendered by `ConsoleRoot`, a client component that is never server-rendered.

```mermaid
graph TD
    subgraph Server [Server render - Requirement 1]
        PageTSX["src/app/page.tsx (Server Component, exports metadata)"]
    end
    PageTSX -->|renders| ConsoleRoot["ConsoleRoot (Client Component)"]
    ConsoleRoot -->|next/dynamic ssr:false| Console["Console (src/ui/Console.tsx)"]

    subgraph Boot [Console boot sequence, before first paint]
        Fresh["?fresh check + localStorage clear (Req 7)"]
        Restore["Persistence_Layer.restore() (Req 6)"]
        StoreInit["Store initial state"]
        Fresh --> StoreInit
        Restore --> StoreInit
    end
    Console --> Boot

    subgraph Shell [Shell - always mounted]
        Sidebar
        TopBar["Top_Bar + Session_Menu + Clock_Chip"]
        Banner["Contract_Banner / endgame banner"]
        Toasts
        Router["Router (hash -> Page)"]
        ChatMount["Chat_Mount (empty slot)"]
        ModalLayer["Shared_Modal layer"]
    end
    Boot --> Shell

    Router -->|renders exactly one| Page["current Page component"]
    Page -->|Stations Page only| CameraSlots["Camera_Slot x2 (empty slots)"]

    Store[("Store\n(src/lib/state)")]
    Shell <--> Store
    Page <--> Store

    subgraph Dispatcher [Action_Dispatcher seam]
        Dispatch["dispatch(action, payload)"]
        Interceptors["registered Interceptors"]
        Writer["event writer: logEvent OR recordDoor"]
        BaseHandlers["registered Base_Handlers"]
        Guard{"guard (setGuard)\nruns first, can refuse"}
        Dispatch --> Guard -->|allowed| Interceptors --> Writer --> BaseHandlers
        Guard -->|refused| Refusal["optional Notification,\nno Event, no handler"]
    end
    Page -->|button press| Dispatch
    Store --> Dispatch
    BaseHandlers --> Store

    LaterSpecs["haunt-engine / site-camera / field-chat\n(register Base_Handlers, Interceptors,\nthe guard, the record door, Store slices;\nopen/close the Shared_Modal through the Store)"]
    LaterSpecs -.register at startup.-> Dispatcher
    LaterSpecs -.mount into.-> CameraSlots
    LaterSpecs -.mount into.-> ChatMount
    LaterSpecs -.extend.-> Store
```

### Module layout (Requirement 2, BRIEF section 12)

```
src/
  app/
    page.tsx                 # server component, metadata, renders ConsoleRoot
    api/                     # reserved for field-chat's route (not created here)
  lib/
    data/                    # readings, validator, AQI, money format, resident step (Req 9-12)
    state/                   # store, persistence, ?fresh, action-dispatcher, shared-modal (Req 6,7,18,23)
    engine/                  # empty; reserved for haunt-engine (Req 2.3)
    camera/                  # empty; reserved for site-camera (Req 2.3)
    fieldchat/                # empty; reserved for field-chat (Req 2.3)
  pages-console/             # the eleven Page components (Req 2.2)
  ui/                        # Shell, Sidebar, TopBar, Toasts, Modal, charts, map, ResultBlock (Req 2.2)
    Console.tsx
  story/                     # typed story data: stations, Schedule B, runbook steps, event-code legend,
                              # initial event/note/ticket (Req 2.4-2.5); later specs add their own files here
public/
  cam/                       # reserved for camera-media-pipeline's output (not created here)
assets/
  data/readings.json
next.config.ts
tsconfig.json                 # path alias "@/" -> "src/" (Req 3.5)
.env.example
```

`next.config.ts` already carries the `outputFileTracingIncludes` entry that field-chat's route needs (Requirement 3.8 assigns that specific entry to field-chat, but Requirement 1 requires `next.config` to exist now); this design creates the file with an empty `outputFileTracingIncludes: {}` object that field-chat extends, so console-foundation does not merge code written by a later spec.

## Components and Interfaces

### `src/lib/data` — readings, AQI, validator, money, resident step

```ts
// src/lib/data/readings.ts
export type StationCode = "S1" | "S2" | "S3" | "S4" | "S5" | "S6" | "S7";
export type DayString = string; // "2026-11-22" .. "2026-11-28", as stored in readings.json

export interface ReadingsData {
  unit: string;
  days: DayString[];
  stations: StationCode[];
  readings: Record<DayString, Record<StationCode, Array<number | null>>>; // index 0 = 00:00
}

export interface StationInfo {
  code: StationCode;
  neighborhood: string;
  site: string;
  installed: string;      // "03/2018"
  decommissioned?: string; // set for S7 only
  coordinates: [lat: number, lon: number];
}

export const STATIONS: readonly StationInfo[]; // Requirement 9.1, values from src/story/stations.ts

// src/lib/data/aqi.ts
export type AqiCategory =
  | "Good" | "Moderate" | "Unhealthy for Sensitive Groups"
  | "Unhealthy" | "Very Unhealthy" | "Hazardous";

export interface AqiBand { category: AqiCategory; upperBound: number; color: string }
export const AQI_BANDS: readonly AqiBand[]; // Requirement 9.3-9.4, upper bounds inclusive, last band unbounded

export function classify(value: number): AqiCategory;       // Req 9.3
export function colorOf(category: AqiCategory): string;     // Req 9.4
export const NAAQS_24H = 35;

// src/lib/data/money.ts
export function formatMoney(amountDollars: number): string; // "$750", "$4,800" — Req 12.1
export function parseMoney(text: string): number;           // inverse of formatMoney — Req 12.3

// src/lib/data/liveValues.ts
export const LIVE_STEP_LISTS: Record<"S1"|"S2"|"S3"|"S4"|"S5", readonly number[]>; // Req 11.3
export const INITIAL_LIVE_VALUES: Record<"S1"|"S2"|"S3"|"S4"|"S5"|"S6", number>;   // Req 11.1
export function applyResidentStep(
  current: Record<"S1"|"S2"|"S3"|"S4"|"S5", number>
): Record<"S1"|"S2"|"S3"|"S4"|"S5", number>; // pure reducer, Req 11.2; caller (haunt-engine) decides *when*
export function networkPM25(live: Record<"S1"|"S2"|"S3"|"S4"|"S5", number>): string; // Req 11.4, pre-formatted

// src/lib/data/validator.ts
export interface SeriesCheckResult {
  station: StationCode;
  day: DayString;
  hoursWithData: number;
  valid: boolean;                 // hoursWithData >= 18, Req 10.3
  dailyMean?: number;             // rounded to 1 decimal, present only when valid — Req 10.8
  aqiCategory?: AqiCategory;
  repeatedValueFlag?: { value: number; fromHour: number; toHour: number };
  spikeFlags: Array<{ value: number; hour: number }>;
  s7ChannelSource?: { hours: number[] }; // Req 10.12, only for S6/11-28 while overlay marks S7 hours
}
export function seriesCheck(day: DayString, station: StationCode): SeriesCheckResult; // Req 10.1
```

**Rounding rule (a technical choice with no behavioral ambiguity in practice — see decision 5).** `seriesCheck` sums the present hourly values as integer hundredths (each stored value rounded to 2 decimals, matching the precision already present in `readings.json`) and rounds the quotient half-up to one decimal, instead of summing floating-point numbers and dividing. Plain `average().toFixed(1)` on floating-point PM2.5 values disagrees with integer arithmetic on one series in the shipped data (S3, 11/27: float rounding gives 30.2, integer rounding gives 30.3); both values fall in the same AQI category (Moderate, ≤ 35.4), so the choice has no visible effect on any Page, but integer arithmetic is used throughout for determinism. The median for the spike flag (Requirement 10.10-10.11) is computed the same way, on the sorted integer-hundredths values, so "value above 1.8× the median" never disagrees between two renderings of the same series.

### `src/lib/state` — Store, persistence, `?fresh`, Action_Dispatcher

```ts
// src/lib/state/store.ts
export type EventCode =
  | "DEP" | "EDT" | "DEL" | "LDA" | "IMP" | "HND" | "CAM" | "QRY" | "VAL"
  | "HLD" | "RBK" | "EXP" | "NOT" | "AST" | "PUB" | "SMS" | "VIS" | "ACK" | "LGO";

export interface ConsoleEvent {
  id: string;            // "EV-004817", strictly increasing — Req 15.2
  code: EventCode;
  time: string;          // visitor-local HH:MM unless an explicit time is given — Req 8.4-8.5
  session: "S-0013" | "S-0001" | "S-0007" | "S-0012" | string;
  station: string;       // free text, e.g. "S6 11/28", "—"
  value: string;
  ref: string;
  via?: string;          // violet `via` line — Req 36.3
}

export type NotificationCategory = "bad" | "warn" | "msg" | "ok";
// The five Notification actions of BRIEF section 4 (Toasts) and Requirement 16.3-16.4. Each label has exactly one
// target; "View" always opens #/compliance. A caller picks an entry by its label and cannot name another target.
export const NOTIFICATION_ACTIONS = {
  "Open inbox":   { kind: "route", path: "#/inbox",      label: "Open inbox" },
  "View":         { kind: "route", path: "#/compliance", label: "View" },
  "Open notes":   { kind: "route", path: "#/notes",      label: "Open notes" },
  "View runbook": { kind: "route", path: "#/runbook",    label: "View runbook" },
  "Undo":         { kind: "command", actionName: "undoPurge", label: "Undo" }, // runs Undo purge through the Action_Dispatcher
} as const;
export type NotificationAction = (typeof NOTIFICATION_ACTIONS)[keyof typeof NOTIFICATION_ACTIONS];

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  text: string;
  stamp?: string;         // e.g. "03:00" — Req 8.5; absent => visitor-local time
  action?: NotificationAction;
  read: boolean;
  createdAtMs: number;    // for Toast lifetime and "newest first" ordering; not shown
}

export interface Assessment {
  id: string;             // same as the LDA event id
  item: "B-1" | "B-2" | "B-3" | "B-4" | "B-5";
  description: string;
  amountDollars: number;
  causingEventId: string; // Ref. column — Req 17.1-17.2, 35.7
}

export interface ResultBlock {
  tint: "info" | "warn" | "bad" | "ok";
  text: string;            // may embed "\n"; rendered with white-space: pre-line — Req 39.10
  action?: { label: string; actionName: ActionName };
  showsCharts?: boolean;   // Data review only — lets a later spec reveal the charts/table — Req 29.10
}

export interface SeriesOverlayEntry {
  removedHours?: number[];               // purged, leave the Effective_Series (become null)
  heldHours?: number[];                  // on review hold, also leave the Effective_Series
  s7ChannelHours?: number[];             // source tag only, value may or may not be overridden
  valueOverrides?: Record<number, number>; // hour index -> replacement value (edits, restores)
}
export type SeriesOverlay = Record<`${StationCode}|${DayString}`, SeriesOverlayEntry>;

export interface StationOverride {
  status?: { text: string; red: boolean };
  liveValue?: { text: string; red: boolean }; // text so "Under review" and numbers share one slot
}

export interface DataReviewState {
  day: DayString;
  station: StationCode | "ALL";
  revealed: boolean;          // set by Show readings / Validate series (Req 29.10)
  validatorResult?: ResultBlock;
  purgeResult?: ResultBlock;  // provided by haunt-engine
  exportResult?: ResultBlock;
}

export interface StoreState {
  events: ConsoleEvent[];               // newest-last internally, rendered newest-first (Req 15, 36)
  nextEventSeq: number;                 // starts at 4817 (Req 15.2)
  notifications: AppNotification[];
  assessments: Assessment[];
  seriesOverlay: SeriesOverlay;         // seeded per Req 10.13
  notes: NoteState;                     // see below
  tickets: TicketState;                 // see below
  runbookStepsDone: Record<1|2|3|4|6|7|8, boolean>; // steps 5 and 9 tracked separately, see Req 26
  step5Done: boolean;                   // set only by the function Field_Chat calls (Req 26.14)
  step9: { done: boolean; byS0001: boolean }; // Req 26.13, 26.15-26.16
  liveValues: Record<"S1"|"S2"|"S3"|"S4"|"S5"|"S6", number>;
  stationOverrides: Partial<Record<StationCode, StationOverride>>;
  dataReview: DataReviewState;
  publishedAlerts: Partial<Record<StationCode, true>>; // for the Overview "Published" KPI (Req 25.4)

  // Store fields explicitly named in Requirement 6.8, "provided by" a later spec until then:
  sharedModalRequest: SharedModalRequest | null;  // the Shared_Modal that is open, or null; opened/closed through openSharedModal/closeSharedModal; NOT persisted (see "Shared_Modal" under src/ui). Not in the Req 6.8 list; it is a Req 23 primitive that the later specs drive.
  sharedControl: boolean;                         // haunt-engine
  signedOut: { active: boolean; resultText: string }; // foundation sets on its own Log out Base_Handler (Req 38.2); haunt-engine overwrites via Revoke
  transferredSession: { active: boolean; sessionText: string }; // haunt-engine
  activityLogSubtitle: string;                    // default literal, Req 6.8 / 36.1; haunt-engine replaces
  endgameBannerText: string | null;                // null = show Contract_Banner instead (Req 21.4)
  parentInquiryStarted: boolean;                   // haunt-engine
  earlierSessions: EarlierSessionRow[];            // [] until haunt-engine's `list` ladder step
  openIncidents: string[];                         // [] until haunt-engine's ghost step
  sentMails: SentMail[];                           // [] until haunt-engine's `mail` ladder step
  purgeExists: boolean;                            // false by default, persisted, set by haunt-engine when it applies the Purge; the only field the Toast "Undo" action reads (Req 22.7). Not in the Req 6.8 list.

  schemaVersion: 1;
}

// Declaration merging convention: haunt-engine, site-camera and field-chat each add
//   export interface StoreState { engine?: EngineState }  (etc.)
// in their own src/lib/<module>/store-slice.ts, instead of console-foundation importing their types.
```

`NoteState`, `TicketState`, `EarlierSessionRow`, `SentMail` are plain records of the fields Requirement 32.2-32.4, 34.2-34.6 and 35.2/35.5/35.10 name; they hold no behavior and are listed in full in Data Models below.

```ts
// src/lib/state/store.ts (continued) — the Store API itself, Req 6.1-6.2
export interface Store {
  getState(): StoreState;
  update(fn: (draft: StoreState) => void): void; // Immer-style producer; notifies after one microtask batch. The producer must not call logEvent, notify, addAssessment, openSharedModal, closeSharedModal, update or batch (see "Batching" below).
  batch(fn: () => void): void;                   // transaction: groups several update/helper calls into one atomic change
  subscribe(listener: () => void): () => void;   // returns unsubscribe
}
export function createStore(initial: StoreState): Store;
export function logEvent(store: Store, input: Omit<ConsoleEvent, "id" | "time"> & { id?: string; time?: string }): ConsoleEvent; // Req 15.1, 15.3
export function notify(store: Store, input: Omit<AppNotification, "id"|"read"|"createdAtMs">): AppNotification; // Req 16.1-16.2
export function addAssessment(store: Store, input: {
  item: Assessment["item"]; description: string; amountDollars: number; causingEventId: string;
  ldaStation: string; ldaValue: string; // e.g. "B-1", "$750" — Req 17.2
}): { assessment: Assessment; ldaEvent: ConsoleEvent };
```

`update` takes a mutator over a draft (Immer `produce`) rather than a full replacement object, so every later spec can patch only the slice it owns without reading and re-spreading the rest of `StoreState`; this is the concrete shape of "apply an update" in Requirement 6.1 and keeps Store extension (declaration merging) safe, since a spec that adds a new top-level key does not need to touch the reducers of any other key.

**Batching (`store.batch`).** `logEvent`, `notify`, `addAssessment`, `openSharedModal` and `closeSharedModal` each call `store.update` themselves. A multi-step effect (a haunt-engine ladder step, the Endgame, a Purge_Job_Tick) needs several of those calls, and its own `update` calls, to land as one change. `batch(fn)` provides that:

- Every `update`, `logEvent`, `notify`, `addAssessment`, `openSharedModal` and `closeSharedModal` call made while `fn` runs is applied in call order against one working state. A later call sees the result of an earlier one: `getState()` inside `fn` returns the working state, so the second `logEvent` gets the next Event ID, and an `addAssessment` after a `logEvent` sees the incremented counter.
- Subscribers are notified once, and `persist` runs once, when the outermost `fn` returns. A notification already pending from a standalone `update` is absorbed into that one call.
- `batch` calls nest. An inner `batch` neither notifies nor persists; only the outermost call does.
- If `fn` throws, the outermost `batch` restores the state it had on entry, notifies no one, persists nothing and rethrows. No half-applied effect is ever visible or saved.
- Outside a `batch`, each helper behaves as before: one `update`, one notification, one persist.

**The producer rule.** The producer passed to `update(producer)` runs against an Immer draft of the current state. It must not call `logEvent`, `notify`, `addAssessment`, `openSharedModal`, `closeSharedModal`, `update` or `batch`, because each of those starts another update against the same state while the first producer is still open, and one of the two results would be lost. A multi-step effect therefore calls `batch(() => { update(...); logEvent(...); notify(...); })`, not a producer that calls the helpers. In development builds `update` throws when it is entered while a producer is running; in production it is not checked. The helpers keep their `(store, input)` signatures and take no draft.

```ts
// src/lib/state/persistence.ts
export const STORAGE_KEY = "dataops:v1"; // see decision 6
export function restore(): StoreState | null;     // Req 6.4-6.5
export function persist(state: StoreState): void; // Req 6.3, called from a subscribe() listener, debounced to one microtask
export function applyFreshFlag(url: URL): { isFresh: boolean; cleanedUrl: URL }; // Req 7.1-7.2
```

`persist` writes only the fields enumerated in Requirement 6.6 and 6.8, `purgeExists` (it is part of the story state that must survive a reload, like the Assessment_Ledger the Undo action belongs to) and every slice a later spec has merged into `StoreState`, and always omits `sharedModalRequest` (its buttons hold functions, which cannot be serialized, and an open dialog is transient UI like the popovers of Requirement 6.7; `restore()` therefore always yields `sharedModalRequest: null`); `Toasts` (the currently-visible subset of notifications) and open popovers are tracked in local component state, never in `StoreState`, satisfying Requirement 6.7 by construction — there is no field for them to accidentally persist.

#### Action_Dispatcher (Requirement 18)

```ts
// src/lib/state/action-dispatcher.ts
export type ActionName =
  | "showReadings" | "validateSeries" | "exportCsv" | "undoPurge" | "saveNote"
  | "publishAlert" | "replyToInquiry" | "refreshFrame" | "inletClear"
  | "reportObstruction" | "chatSend" | "logOut" | "revokeSharedAccess";

export interface ActionPayload { [field: string]: unknown } // page field values, per action

export interface EventSpec {
  // Derives the Event fields from the payload. Pure; no side effects; called once per dispatch.
  describe(payload: ActionPayload): { code: EventCode; station: string; value: string; ref: string };
}

export type Interceptor = (ctx: {
  action: ActionName;
  payload: ActionPayload;
  cancel(): void;
  // `run` replaces the Base_Handler. It runs after the Event write (step 3) and receives that
  // ConsoleEvent as its argument, so it never has to look the Event up in the Store.
  replaceOutcome(run: (event: ConsoleEvent) => void): void;
}) => void;

// Runs before every Interceptor, Event write and Base_Handler, for every action name.
export type GuardDecision =
  | { refuse: false }
  | {
      refuse: true;
      // If present, the dispatcher raises it through the Notification_API (Toast + Notifications list).
      notification?: Omit<AppNotification, "id" | "read" | "createdAtMs">;
    };
export type DispatchGuard = (ctx: { action: ActionName; payload: ActionPayload }) => GuardDecision;

export type BaseHandler = (ctx: { payload: ActionPayload; event: ConsoleEvent }) => void;
export type RecordDoor = (code: EventCode, station: string, ref: string, options?: { value?: string; via?: string }) => ConsoleEvent;

export interface ActionDispatcher {
  registerEventSpec(action: ActionName, spec: EventSpec): void;     // every action needs exactly one
  registerBaseHandler(action: ActionName, handler: BaseHandler): void;
  registerInterceptor(action: ActionName, interceptor: Interceptor): void;
  registerRecordDoor(door: RecordDoor): void;                      // haunt-engine calls this once, at startup
  setGuard(guard: DispatchGuard | null): void;                     // at most one guard; a later call replaces it, null removes it
  dispatch(action: ActionName, payload: ActionPayload): void;
}
```

**Dispatch algorithm (answers "how haunt-engine registers its record door without double logging"):**

0. **Guard.** If a guard is set, call it with `{ action, payload }`. If it returns `{ refuse: true }`, raise `notification` through the Notification_API when one is given, and stop: no Interceptor runs, no `EventSpec` is read, no Event is written (neither through `logEvent` nor through the record door), no Base_Handler or replacement runs. If it returns `{ refuse: false }`, or no guard is set (the foundation's own default), continue with step 1. The guard runs for every one of the thirteen action names, so a later spec registers it once instead of once per action. It must be a cheap read of the Store (it runs on every dispatch).
1. Run every registered Interceptor for `action`, in registration order. An Interceptor may call `cancel()` (dispatch stops here, nothing is written, no Base_Handler runs — this is the hook Requirement 18.3 describes, even though no approved requirement currently uses it to cancel) or `replaceOutcome(run)` (the supplied function runs in place of the Base_Handler, after the event write below, and is called with the `ConsoleEvent` that step 3 wrote, the same object a Base_Handler would receive as `ctx.event`).
2. Unless cancelled, call `describe(payload)` on the action's registered `EventSpec` to get `{code, station, value, ref}`.
3. Write exactly one Event:
   - if no `RecordDoor` has been registered, call `logEvent(store, {code, session: "S-0013", station, value, ref})` directly (Requirement 18.4);
   - if a `RecordDoor` is registered, call `door(code, station, ref, { value })` instead (Requirement 18.5). The door's own implementation (owned by haunt-engine) is what does the extra work (Tension, Self_Act, Advance) for Requirements the foundation does not define; from the dispatcher's side it still results in exactly one `ConsoleEvent` existing for this dispatch, because the door itself calls the same `logEvent` function internally. There is exactly one call site that ever calls `logEvent` for a dispatched action — this `dispatch` method — so "double logging" cannot occur: the two branches are mutually exclusive, not sequential.
4. Call the registered `BaseHandler` for `action` with `{ payload, event }`, or, if an Interceptor called `replaceOutcome(run)`, call `run(event)` instead (if several Interceptors replace, the last registered one wins). Either way the handler receives the written `event`, so a handler that needs to show "EV-…" in its result text has the id already assigned, consistent with site-camera Requirement 5.7 ("the CAM Event is written before the stage change is applied").

Console-foundation itself calls `registerEventSpec` and `registerBaseHandler` for the seven actions it owns outright (`showReadings`, `validateSeries`, `exportCsv`, `saveNote`, `publishAlert`, `replyToInquiry`, `logOut` — Requirement 18.6); it registers an `EventSpec` for the other six (`undoPurge`, `refreshFrame`, `inletClear`, `reportObstruction`, `chatSend`, `revokeSharedAccess`) with a station/value/ref deriver of `{code: <fixed per Requirement 2.16>, station: "", value: "", ref: ""}` as a placeholder default, but registers **no** `BaseHandler` for them — Requirement 18.7 assigns those Base_Handlers to haunt-engine, site-camera and field-chat, which call `registerBaseHandler` for the action they own at their own startup, overwriting console-foundation's placeholder `EventSpec` with their own at the same time. Requirement 18.8's "no Event for navigation / opening a dialog / dismissing a Toast" holds because none of those three interactions is ever passed to `dispatch` — they are handled by the Router and the Toast/Modal components directly.

**The guard and what it does not touch.** The foundation registers no guard, so until a later spec calls `setGuard` every dispatch behaves exactly as steps 1 to 4 describe. Haunt-engine calls `setGuard` once at startup with a function that returns `{ refuse: true, notification: { category: "warn", title: "Session transferred", text: "Session S-0013 is the console's service session." } }` while `transferredSession.active` is true and `{ refuse: false }` otherwise; that single guard is how haunt-engine Requirement 31.1-31.2 ("refuse every action after the Transfer, run no Base_Handler, show the 'Session transferred' Notification") is implemented, and it replaces any per-action interceptor for the purpose. Only calls to `dispatch` pass through the guard. Dismissing a Toast, pressing Acknowledge on the camera alert, navigating, pressing a Shared_Modal button and typing and sending in the trapped terminal are not dispatched actions, so the guard never sees them (haunt-engine Requirements 31.3 to 31.5). The one caveat is `chatSend`: it is one of the thirteen action names, so the guard refuses it after the Transfer; field-chat must therefore not route the trapped terminal's Reply through `dispatch("chatSend", ...)`.

**No interceptor for the inquiry reply.** The dispatcher needs no Interceptor for `replyToInquiry`. Its Event (SMS) comes from the `EventSpec`, and its whole result is the foundation Base_Handler's text (Requirement 34.7), which no later spec varies. No Interceptor is registered for it by this spec, and later specs have no reason to add one.

The special-case "do nothing" branches that several requirements describe (Validate series with "All stations" selected, Save note / chat Send with empty text, a second Undo purge beyond what Haunt_Engine defines, etc.) are guarded by the Page or Composer *before* calling `dispatch`, not by the dispatcher or an Interceptor; this keeps the one-Event-per-dispatch rule in step 3 simple and matches every requirement that says the Console "shall do nothing" / "write no Event" for those cases (Requirements 29.5, 32.6, 34.8).

#### Router (Requirement 13)

```ts
// src/lib/state/router.ts
export type RouteHash =
  | "#/overview" | "#/runbook" | "#/stations" | "#/data" | "#/notes" | "#/alerts"
  | "#/inbox" | "#/compliance" | "#/activity" | "#/notifications" | "#/signed-out";
export function currentRoute(): RouteHash; // falls back to "#/overview" for empty/unknown hash — Req 13.3
export function useRoute(): RouteHash;     // React hook, subscribes to the hashchange event
```

`Console.tsx` renders `<Shell>{PAGE_COMPONENTS[useRoute()]}</Shell>` — a single `switch`/lookup with no array of mounted Pages, no CSS `display: none` on inactive Pages, and no keep-alive cache. Only one Page component is ever instantiated at a time, which is what gives Requirement 13.4 ("only the current Page in the DOM") structurally rather than by a cleanup effect: React never created the DOM nodes for the other ten Pages in the first place. Toasts, the Shared_Modal and the Camera_Alert (owned by site-camera) are rendered through a separate always-mounted portal root that is empty when nothing is open (Requirement 13.6), so they are never confused with "the current Page".

#### Re-render-while-typing rule (Requirement 14)

```ts
// src/lib/state/typing-guard.ts
export function useTypingGuard(): {
  isTyping: boolean;                 // true while a text input/textarea on the current Page has focus
  markTyping(active: boolean): void; // called from onFocus/onBlur of every text field
};
```

`Console.tsx` subscribes to the Store and holds the last-rendered Page snapshot in a ref. On a Store change: if `isTyping` is false, it re-renders the current Page immediately (Requirement 14.1); if `isTyping` is true, it re-renders only the Shell (Sidebar badges, Contract_Banner, Toasts — everything that does not live inside the current Page's subtree) and defers the Page re-render until the field's `onBlur` fires (Requirement 14.2-14.3). This is implemented by keeping the Page subtree behind `React.memo` keyed on a "page data version" number that `Console.tsx` only bumps on blur while typing, so React's own reconciliation — not a manual DOM diff — is what leaves the input's value alone; the Camera_Slot and Chat_Mount containers are *children of* the memoized Page element only insofar as the Page renders them in its own tree (for Stations), so they re-render on the Page's own schedule, honoring Requirement 14.4 ("keep the content that site-camera and field-chat place" — console-foundation never unmounts those containers itself, since it never removes the Page that contains them while typing elsewhere; the one Page where this matters, Stations, has no text field as of this spec, so the common case is "no Page has both a text field and a Camera_Slot").

### `src/ui` — shell and shared primitives

```ts
// src/ui/ResultBlock.tsx
export function ResultBlock(props: { block: ResultBlock; onAction?: (actionName: ActionName) => void }): JSX.Element;

// src/ui/SharedModal.tsx
export interface SharedModalButton {
  label: string;
  onPress(): void;                       // plain function; may be called from engine code that is not a component
  variant?: "primary" | "danger" | "neutral"; // default "primary"
}
export interface SharedModalRequest {
  id: string;                            // assigned by openSharedModal; identifies this request when the dialog closes itself
  title: string;                         // also the dialog's accessible label (Req 23.8)
  body: string | { renderKey: string; props?: Record<string, unknown> }; // text (line breaks kept, white-space: pre-line) or a key into a registry of body components
  buttons: SharedModalButton[];          // one or more, in display order (Req 23.1)
  focusTarget?: number;                  // index into `buttons`; default is the last button (Req 23.3)
  dismissal: "buttonOnly";               // the only value: Escape and backdrop presses are ignored (Req 23.4)
}
// Reads the Store; re-exports the two plain functions below so components and non-components share one path.
export function useSharedModal(): { request: SharedModalRequest | null; open: typeof openSharedModal; close: typeof closeSharedModal };
// Requirement 23.3: focus moves to the last button in `buttons`.
// Requirement 23.6: SharedModal's portal is mounted above the Camera_Alert's portal (site-camera renders at a lower z-index layer by convention, documented, not enforced by this module).

// src/ui/Toasts.tsx — reads store.notifications, keeps its own `visibleIds` (<=3) and per-toast 9s timers locally.
// It also reads `purgeExists` (and no other engine state) to decide whether an "Undo" action button shows; see "Toast actions" below.

// src/ui/NotificationApi.ts
export function notificationApi(store: Store): {
  create(input: Omit<AppNotification,"id"|"read"|"createdAtMs">): AppNotification; // Req 16
};

// src/ui/CameraSlot.tsx — two named, empty <div> slots on the Stations Page:
export const CAMERA_LIVE_SLOT_ID = "camera-live-slot";       // site-camera mounts the Live_Tile (Req 27.4)
export const CAMERA_BELOW_SLOT_ID = "camera-below-slot";     // analytics list + visual check (Req 27.5)

// src/ui/ChatMount.tsx — one empty <div id="chat-mount"> fixed at the bottom right on every Page (Req 24.1)

// src/ui/charts/BarChart.tsx, RadialChart.tsx, Heatmap.tsx, Gauge.tsx, Sparkline.tsx — inline SVG, Req 31
// src/ui/map/LiveMap.tsx — Leaflet, Req 28
```

#### Toast actions (Requirements 16.3, 16.4, 22.1, 22.7)

A Toast shows at most one action button, built from the Notification's `action`, which is always one entry of `NOTIFICATION_ACTIONS`. The five entries follow BRIEF section 4 (Toasts) exactly:

| Button label | What it does |
|---|---|
| Open inbox | navigates to `#/inbox` |
| View | navigates to `#/compliance` (never another route) |
| Open notes | navigates to `#/notes` |
| View runbook | navigates to `#/runbook` |
| Undo | dispatches `undoPurge` through the Action_Dispatcher |

A route action sets `location.hash`; it is a navigation, so it writes no Event (Requirement 18.8) and is not dispatched. The "Undo" button is rendered only while `StoreState.purgeExists` is true (Requirement 22.7). The check is made at render time, so a Toast created while `purgeExists` is false never shows "Undo", and a visible Toast keeps showing it for as long as `purgeExists` holds. When the button is hidden, the Toast shows the rest of its content unchanged. Haunt-engine sets `purgeExists` when it applies the Purge; the Toast reads only this field and never an engine-owned one, so console-foundation compiles and runs without any `src/lib/engine` module.

#### Shared_Modal driven from the Store (Requirement 23)

The Shared_Modal is open exactly while `StoreState.sharedModalRequest` is non-null. Opening and closing go through two plain functions that call `store.update` on the Store singleton, so haunt-engine's ladder, handoff and endgame code can open it from outside React. Like `logEvent`, `notify` and `addAssessment`, they may be called inside `store.batch` (they then apply with the rest of the batch) and never inside an `update` producer:

```ts
// src/lib/state/shared-modal.ts
export function openSharedModal(request: Omit<SharedModalRequest, "id">): SharedModalRequest; // assigns `id`, sets the Store field, returns the stored request
export function closeSharedModal(): void;        // sets the Store field to null; no-op when already null
export function isSharedModalOpen(): boolean;    // sharedModalRequest !== null
```

`SharedModalHost`, rendered once in the Shell's always-mounted portal root, subscribes to the Store and renders the dialog for the current request; `useSharedModal()` returns the same request and the same two functions, so a component and an engine module use one code path. Behavior:

- **Opening while one is open** replaces the current request (last call wins); focus moves again for the new request.
- **Button press** calls the button's `onPress()` and then closes the modal, unless `onPress` already replaced or closed it (the host compares `request.id` before closing). So a handler may open a follow-up modal, and a handler that calls `closeSharedModal()` itself is harmless.
- **Focus and accessibility** are unchanged from Requirements 23 and 42: `role="dialog" aria-modal="true" aria-labelledby` the title, focus moves into the dialog on open to `buttons[focusTarget ?? buttons.length - 1]` (the last button by default), focus is kept inside while open, and focus returns to the previously focused element on close. Because the host lives in the portal root and not in a Page, a Store update that opens or closes the modal never re-renders the Page, so the typing guard of Requirement 14 is not involved.
- **Stacking.** The host is mounted above the Camera_Alert's portal; how Site_Camera layers its own alert below it stays site-camera's concern.
- **Persistence.** `sharedModalRequest` is not persisted (see Persistence above): its buttons are functions and cannot be saved, and haunt-engine Requirement 9.1 does not list an open dialog among the Engine_State it keeps across a reload, nor does any requirement there ask for the Handoff_Dialog or the "Logged out" dialog to reappear. After a reload the Console therefore starts with no modal open. A consequence for haunt-engine: if the page is reloaded while the Handoff_Dialog is open, the `handoff` step is already recorded as fired and no HND Event or shared-control flag exists; whether to re-open it on load is a haunt-engine decision (it would call `openSharedModal` again from its own boot code), and is listed under open questions.
- **Heartbeat.** `isSharedModalOpen()` is the single check haunt-engine Requirements 4.2 and 4.3 need; it reads only this Store field, so no other dialog affects it (Requirement 4.4).

### `src/pages-console`

One file per Page (`Overview.tsx`, `Runbook.tsx`, `Stations.tsx`, `DataReview.tsx`, `Notes.tsx`, `Alerts.tsx`, `Inbox.tsx`, `Compliance.tsx`, `ActivityLog.tsx`, `Notifications.tsx`, `SignedOut.tsx`). Each Page is a plain function component that reads `store.getState()` through small selector hooks (e.g. `useAssessmentsTotal()`, `useLiveValues()`) and dispatches through `useDispatcher()`; none of them imports another Page or any module under `src/lib/engine`, `src/lib/camera` or `src/lib/fieldchat`.

### `src/story`

```
src/story/
  stations.ts        # StationInfo[] — Req 9.1, 44 (station catalogue)
  scheduleB.ts        # the five Schedule B rows — Req 2.5, 35.8
  runbook.ts          # the nine step texts, which steps have an Open button — Req 2.5, 26.5/26.7
  eventCodeLegend.ts  # the 19-entry legend string — Req 36.6
  seed.ts             # initial Event EV-004812, initial note (S-0012), initial ticket (#2033) — Req 2.5, 15.4, 32.4, 34.6
  copy.ts             # every other literal UI string this spec owns (page heads, subtitles, button labels, result-block templates)
```

Later specs add their own files here (`src/story/camera.ts`, `src/story/engine.ts`, `src/story/fieldchat.ts`) rather than editing these files, per Requirement 2.4's intent that "every line of copy... lives in typed Story_Data files" scoped to the spec that owns the behavior.

## Data Models

### Readings and Effective_Series

`assets/data/readings.json` matches `ReadingsData` above exactly: `unit`, `days` (7 ISO dates), `stations` (7 codes), `readings[day][station]` as a 24-entry array, `null` for no reading, values with up to 2 decimal places. No normalization step changes these numbers; `seriesCheck` and the charts read them through the overlay function below.

```ts
export interface EffectiveHour {
  hour: number;              // 0-23
  value: number | null;      // null if missing, purged or held
  originalValue: number | null; // the Readings_Data value, for chart rendering of purged hours (Req 31.6)
  status: "s7" | "purged" | "held" | null; // Req 30.3; "s7" and the others are not mutually exclusive in the brief's story (an hour is either s7-sourced or purged/held, never both in this story, but the type allows a station/day with both an s7 tag and, independently, a later purge of a different hour)
}
export function effectiveSeries(overlay: SeriesOverlay, station: StationCode, day: DayString): EffectiveHour[];
```

`effectiveSeries` starts from `readings[day][station]`, applies `valueOverrides` (replacing the stored value, e.g. 19:00 52.3 → 58.4, or 03:00 restored to 61), then nulls every hour listed in `removedHours` or `heldHours` for the purposes of `value` (so they drop out of `hoursWithData`, the mean and the median) while keeping `originalValue` for the bar chart's dashed-outline rendering, then tags `status` from `s7ChannelHours`/`removedHours`/`heldHours` in that priority order. `seriesCheck` calls `effectiveSeries` and only ever sees `value`/`hour`, so the Validator's count/mean/flags are automatically consistent with whatever the Hourly readings table renders from the same function — which is the mechanism behind the correctness property in Requirement 44.10.

Requirement 10.13 seeds the Store's initial `seriesOverlay` with `"S6|2026-11-28": { s7ChannelHours: [6,7,8] }` (no `valueOverrides` yet — hours 06:00-08:00 already hold their S7-channel values in `readings.json` itself) — this is the only non-empty overlay entry console-foundation creates; haunt-engine adds `removedHours`, `heldHours` and the 19:00 `valueOverrides` entry later through `store.update`.

### Event, Notification, Assessment

Already typed above (`ConsoleEvent`, `AppNotification`, `Assessment`). The Activity log (Requirement 36) renders `events` reversed (newest first); the code-chip color and session-chip color are pure functions of `code`/`session` (Requirement 36.4-36.5), not stored per event.

### Notes and tickets

```ts
export interface NoteState {
  s0013?: { text: string; meta: string; eventId: string }; // one slot, replaced on each save (Req 32.7-32.8)
  s0012InitialNote: { meta: string; text: string } | null; // null once haunt-engine's `note` step removes it (Req 19.1)
  s0007DraftNote: { meta: string; text: string } | null;   // created by the Data review mini-scare, removed by `note` step
}
export interface TicketMessage { sender: string; time: string; text: string }
export interface Ticket {
  id: string;     // "#2033", "#2041"
  name: string;
  role: string;
  open: boolean;
  typing: boolean;
  messages: TicketMessage[];
}
export type TicketState = Ticket[]; // seeded with #2033 only (Req 34.6); #2041 added by haunt-engine
```

### Compliance extras

```ts
export interface EarlierSessionRow { session: string; date: string; action: string; outcome: string }
export interface SentMail { subject: string; senderLine: string; body: string } // Delivered/Opened pills are always shown once a mail exists (Req 35.5)
```

## The Validator Algorithm (Requirement 10)

Given `station`, `day`:

1. `hours = effectiveSeries(overlay, station, day)`.
2. `present = hours.filter(h => h.value !== null)`.
3. `hoursWithData = present.length`; `valid = hoursWithData >= 18`.
4. If `valid`: `dailyMean = roundHalfUp(sum(present.map(h => round2(h.value))) / hoursWithData, 1)`, both sums and the rounding done on values scaled to hundredths as integers, then scaled back; `aqiCategory = classify(dailyMean)`.
5. Repeated-value flag: scan `present` for a run of 3 or more consecutive hours (by `hour` index, gaps from missing/removed hours break the run) with the identical stored value; report the first qualifying run only (BRIEF's one worked example has exactly one such run per series that has one at all; no approved requirement asks for more than one reported run).
6. Spike flag, only `where hoursWithData >= 12`: compute the median of `present` values on the hundredths-integer scale (average of the two middle sorted entries when `hoursWithData` is even, matching Requirement 10.11); report every present value whose hundredths-integer value exceeds `1.8 * median` (strict `>`, computed as `10 * value > 18 * median` in integer arithmetic to avoid a floating-point `1.8` literal).
7. `s7ChannelSource`: present only for `station === "S6" && day === "2026-11-28"`, taken verbatim from `overlay["S6|2026-11-28"].s7ChannelHours`.

This produces exactly the lines Requirement 10.6-10.12 names for the initial S6/11-28 series (24 of 24 hours, mean 44.7, the 03:00-05:00 repeated-value flag, the 06:00/07:00/08:00 S7-channel source line) and no spike flag for that series (its largest value, 54.9, is below 1.8× its median).

## Hash Router and "one Page in the DOM"

Covered under Components and Interfaces above. The mechanism is structural (a single-branch lookup table rendering one component), not a runtime assertion, so there is nothing to additionally test beyond "did the right heading show and did the previous one disappear" (Requirement 44.7-44.8) and the fast-check sweep (Requirement 44.4) that also exercises Toasts/Modal opening at the same time, to catch a future regression where a Page component is kept around for animation purposes.

## Persistence, `?fresh`, and Boot Order

1. Before React renders anything, `ConsoleRoot`'s effectless top-level module code (run once, on the client only, since the module itself is dynamically imported with `ssr:false`) reads `window.location`.
2. If the URL has `?fresh` (or `&fresh`): clear every `localStorage` key this Console owns (just `dataops:v1` — no other key is ever written), strip the parameter from the URL via `history.replaceState` while preserving the hash (Requirement 7.2), and initialize the Store from `INITIAL_STATE`.
3. Otherwise: call `restore()`. It reads `localStorage.getItem("dataops:v1")`, `JSON.parse`s it, and uses it only if `schemaVersion === 1` and the shape passes a light structural check (an array of expected top-level keys exists); on any failure (missing key, parse error, wrong version) it falls back to `INITIAL_STATE` (Requirement 6.5) and does not throw.
4. The resulting `StoreState` is used to construct the `Store` singleton; only then does `createRoot(...).render(<Console/>)` run (conceptually — in practice this is `ConsoleRoot`'s client-only render path, since Next.js already mounted the DOM node server-side as an empty boundary for the dynamic import).
5. `store.subscribe(() => persist(store.getState()))` is wired up after the initial render, so the very first render is never immediately re-persisted with itself.

Because steps 1-3 run before the first paint and read no network resource, there is no flash of the wrong state and no server/client markup mismatch — `page.tsx` renders nothing but the `<ConsoleRoot/>` boundary server-side, and `ConsoleRoot` renders `null` (or a minimal static shell) until it has resolved steps 1-3, matching the guidance that a component depending on `localStorage`/`window`/the URL hash must stay out of the server render (Next.js: "Skipping SSR" with `next/dynamic(..., { ssr: false })` keeps a Client Component's module itself off the server bundle; `ssr: false` is only accepted inside a Client Component, which is why `ConsoleRoot` — not `page.tsx` — is the one that calls `dynamic()`; see [Next.js lazy-loading guide](https://nextjs.org/docs/app/guides/lazy-loading)).

## The Visitor-Local Clock

`useClockChip()` is a small hook that calls `setInterval(() => setNow(new Date()), 1000)` (plain `setInterval`, not the Timer_Scheduler — see decision 10) and formats `HH:MM` in 24-hour time. Any Event or Notification created without an explicit `time`/`stamp` reads `new Date()` at the moment of creation and freezes that string into the record (Requirement 8.4); the Clock_Chip itself is the only place that keeps ticking after render.

## Next.js Scaffold (Requirement 1, 3; BRIEF section 12)

- **Framework**: Next.js with the App Router, TypeScript, on the `next@16` line — the current stable line as of this design is 16.5 (see [Next.js 16.5 announcement](https://nextjs.org/blog/next-16-5); 16.6 is canary and is not used) — with 16.5 as the version to install, recorded in `package.json` as `^16.5.0` so patch/minor fixes on the 16 line apply; see decision 1.
- `src/app/page.tsx`: a Server Component (no `"use client"`), exports `export const metadata = { title: "DataOps · Zone Ozone Monitoring for Black-carbon and Inhalable Emissions" }` (Requirement 1.2, 8.6) and returns `<ConsoleRoot/>`.
- `src/ui/ConsoleRoot.tsx`: `"use client"`; calls `const Console = dynamic(() => import("@/ui/Console"), { ssr: false })` and renders `<Console/>`. `ssr: false` is accepted here because `next/dynamic` with that option is only valid inside a Client Component — using it directly in `page.tsx` (a Server Component) throws `NEXT_DYNAMIC_BAILOUT_REASON` at build time, which is why the indirection through `ConsoleRoot` exists at all (Requirement 1.3-1.4).
- `next.config.ts`: `{ outputFileTracingIncludes: {} }` today (field-chat adds its own entry for `/api/field-chat`), no other custom config needed for this spec.
- `tsconfig.json`: `"paths": { "@/*": ["./src/*"] }` (Requirement 3.5).
- `.env.example`: already lists `MODEL_URL`, `MODEL_API_KEY`, `MODEL_NAME`, `CODEX_BIN` (verified present; Requirement 3.6 is already satisfied by the existing file, nothing to add here).
- npm scripts (`package.json`):
  - `dev`: `next dev` (Requirement 3.2).
  - `build`: `next build`.
  - `start`: `next start`.
  - `test`: a single script that runs the whole Playwright suite once (`playwright test`) — see Testing Strategy; this is the **only** test script in `package.json` for this spec (Requirement 3.3-3.4); `frames`/`clips` (camera-media-pipeline) are added later by that spec, not here.
- `readings.json` and (once it exists) `public/cam/manifest.json` are imported as JSON modules (`import readings from "@/../assets/data/readings.json"`), which TypeScript's `resolveJsonModule` supports without extra tooling; Requirement 1.7 is conditioned on the manifest file existing, so this spec's own import of it is guarded (`existsSync`-style check is unnecessary for a build-time JSON import — instead, the manifest import is deferred to site-camera/camera-media-pipeline's own modules; console-foundation does not import a file that does not exist yet in this spec's scope).

## Charts and Map

- **Charts**: every chart (`BarChart`, `RadialChart`, `Heatmap`, `Gauge`, `Sparkline`) is hand-written inline SVG (Requirement 31.1) — no charting library. This keeps every visual detail (the dashed purge outline, the violet S7 hatch, the staggered growth animation) expressible as plain SVG attributes/CSS, and keeps the "text twin" requirement easy to satisfy since the same data that drives the SVG also drives a plain-text summary rendered alongside it.
- **Map**: Leaflet **1.9.4**, the current npm-stable release (`leaflet@1.9.4`; Leaflet 2.0 is in beta as of this design — see [Leaflet 2.0 migration notes](https://github.com/Leaflet/Leaflet/blob/main/MIGRATION.md) — and changes the import style to ES classes, which is not worth adopting for a beta dependency; see decision 2). Imported only inside a client component (`src/ui/map/LiveMap.tsx`, `"use client"`, dynamically imported with `ssr: false` the same way `Console` is, since Leaflet reads `window`/`document` at import time) — Requirement 2.6.
  - Tile layer: Esri `World_Dark_Gray_Base` plus its `Reference` layer at 70% opacity, both from the ArcGIS Online `Canvas` export service: `https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}` and `.../Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, each as a plain Leaflet `L.tileLayer`, the reference layer added second with `opacity: 0.7` (Requirement 28.2).
  - Station markers: `L.marker` with a `divIcon` (a styled `<div>`, not an image), so the glow/pulsing-ring/label are plain CSS on the icon element; the 2.4s pulse is a CSS `@keyframes` animation disabled under `prefers-reduced-motion` the same way as every other UI animation.
  - Wind particles: a `L.divOverlay`-style custom pane holding an absolutely-positioned `<canvas>` that the component redraws on a `requestAnimationFrame` loop (paused, not removed, under `prefers-reduced-motion`, so the chips stay but motion stops — Requirement 28.12); 140 particles are plain objects `{x,y,vx,vy}` reset to a random edge position when they drift off the canvas. This is custom code, not a Leaflet plugin, since no first-party Leaflet plugin ships a wind-particle layer and pulling in a third-party one for 140 drifting dots is not worth the dependency.

## CSS Approach and Design Tokens

CSS Modules (`*.module.css`) per component, plus one global stylesheet `src/ui/tokens.css` that defines every color, radius, shadow and spacing value from Requirement 39 as CSS custom properties (`--ink`, `--accent-cyan`, `--radius-card`, etc.), imported once from the root layout. No CSS-in-JS runtime and no utility-class framework (Tailwind) — see decision 3. Status pills, Result_Block tints and code chips are each a small set of modifier classes (`.pill--ok`, `.resultBlock--warn`, `.chip--red`) reading the same tokens, so a later spec that needs a new chip color (e.g., violet for HND/IMP/CAM — Requirement 36.4) adds a modifier class, not a new color value.

Responsive behavior (Requirement 40) is plain CSS media queries at the two named breakpoints (1240px, 820px) — no JS-driven layout switch except where a component's *behavior* (not just layout) changes at 820px (the Sidebar becoming a nav list, the Launcher showing only its avatar — both owned by later specs for the chat, the Sidebar collapse is this spec's own CSS + a `nav`/`aside` semantic swap at the breakpoint).

`prefers-reduced-motion: reduce` is honored centrally: `tokens.css` sets `--motion-scale: 1` normally and `0` inside an `@media (prefers-reduced-motion: reduce)` block; every `transition`/`animation-duration` in the stylesheet is expressed as `calc(<base> * var(--motion-scale))`, except the camera video element itself, which site-camera is responsible for keeping unaffected (Requirement 41.4, BRIEF section 11's "Respect `prefers-reduced-motion` for UI transitions; the camera video keeps playing").

## Accessibility (Requirement 42)

- Every button/form control gets an explicit `aria-label` or visible `<label>`; the Sidebar's active item carries `aria-current="page"` (Requirement 42.6).
- `SharedModalHost` (it renders whatever `StoreState.sharedModalRequest` holds, however `openSharedModal` or `useSharedModal().open` was called) sets `role="dialog" aria-modal="true" aria-labelledby` on open and moves focus to the DOM node of `buttons[focusTarget]`, which is the last button unless a request names another index; on close, focus returns to the element that had focus before the modal opened (standard focus-trap behavior, implemented with a small local `FocusTrap` component rather than a dependency, since the Shared_Modal's behavior is fully specified by this one requirement and does not need a general-purpose library).
- The Toast container is one `<div role="status" aria-live="polite">` list; each Toast's title+text is the text content announced (Requirement 42.4).
- Keyboard reachability: every interactive element is a native `<button>`/`<a>`/`<input>`, so tab order and `:focus-visible` styling come from the browser/CSS without extra ARIA plumbing; `tokens.css` defines one consistent `:focus-visible` outline.

## Error Handling

| Condition | Handling |
|---|---|
| `localStorage` read/parse fails, or `schemaVersion` mismatches | `restore()` returns `null`; boot falls back to `INITIAL_STATE` (Req 6.5). No error is shown to the Visitor — a corrupt or old save is indistinguishable from a first visit. |
| `public/cam/manifest.json` does not exist yet (before camera-media-pipeline runs) | Requirement 1.7 only requires the import "where that file exists"; console-foundation itself never imports it, so there is nothing to fail. Site-camera's own design handles the missing-manifest case per its Requirement 10.6-10.7. |
| The Reference_Frame image (`public/cam/ref_day.gif`) is missing | Requirement 27.6: the first Stations tile still renders its caption/stamp with an empty image area; the `<img>` has `onError` that swaps to a transparent placeholder, no thrown error, no console warning surfaced to the Visitor. |
| Leaflet tiles fail to load (offline, blocked host) | Requirement 28.11: markers, labels and HUD chips still render; Leaflet's own tile-error handling (a transparent tile) is sufficient, no custom retry logic is added. |
| A later spec calls `setGuard` twice | The later guard replaces the earlier one (there is at most one); `setGuard(null)` removes it. A `console.warn` in development builds, since two specs both guarding is a programming error. |
| `openSharedModal` is called while a Shared_Modal is already open | The new request replaces the open one and focus moves again. The replaced request's buttons never run. |
| A later spec calls `registerBaseHandler`/`registerEventSpec` for an action twice | Last registration wins; this is a developer-time programming error, not a Visitor-facing one, so it is not guarded beyond a `console.warn` in development builds. |
| `dispatch()` is called for an action with no registered `EventSpec` (should never happen once all specs have registered at startup) | Throws synchronously in development (`NODE_ENV !== "production"`), silently no-ops in production rather than crashing the Console for the Visitor. |
| A Visitor types in a field, then the Console is reloaded mid-keystroke | Nothing to recover — a reload is a fresh page load; Requirement 14 only protects against a *Store-triggered re-render* clobbering a field, not against navigation away. |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This spec exposes pure data/formatting functions (`seriesCheck`, `classify`, `formatMoney`) with large input spaces, and BRIEF section 13 and Requirement 44 already describe exactly this kind of randomized, browser-driven property-based testing (fast-check driving sequences of Visitor actions and clock advances), so it applies here. The properties below were produced from the acceptance-criteria prework above; properties that tested the same underlying invariant from two angles (the ledger total and the ledger's back-references to Activity-log rows, both exercised by the same random walk in Requirement 44.6) were combined into one property rather than kept separate.

### Property 1: Single current Page

*For any* sequence of navigations and other Visitor actions that trigger a re-render, the DOM contains the rendered content of the current Page and of no other Page.

**Validates: Requirements 13.4, 13.5, 44.4**

### Property 2: No forbidden word

*For any* sequence of Visitor actions and Page states, no visible text, tab title or DOM attribute contains the word "ZOMBIE" in any letter case.

**Validates: Requirements 43.5, 43.7, 44.5**

### Property 3: Assessment ledger integrity

*For any* sequence of Assessments added to the Assessment_Ledger, the total shown equals the sum of the amounts in the Assessments table, and every Assessment in that table has a matching LDA Event under Session_S0013 in the Activity log.

**Validates: Requirements 17.6, 17.7, 44.6**

### Property 4: Money format round trip

*For any* amount the Console renders as formatted money (the Contract_Banner, the Sidebar badge, a KPI tile, the Compliance table, an LDA Event's value), stripping the "$" and "," characters from the rendered text and parsing the remaining digits returns the original integer amount.

**Validates: Requirements 12.3**

### Property 5: Event ID uniqueness and order

*For any* sequence of `logEvent` calls made without an explicit ID, the assigned IDs are unique, strictly increasing, and each matches the format "EV-" followed by six digits.

**Validates: Requirements 15.6**

### Property 6: Validator/table agreement

*For any* station and day reachable through the Data review Page's selects, the hour count, the rounded daily mean and the flagged spike hours that the Validator's report shows equal the values computed directly from that same station/day's Hourly readings table, using the median-of-the-two-middle-values rule for an even count and the 18-hour validity threshold.

**Validates: Requirements 44.10**

### Property 7: AQI category/color consistency

*For any* value present in the Readings_Data or in the Live_Values, the AQI category and color shown for that value agree across every rendering of it (the hourly table tag, the bar chart bar, the heatmap cell, the map marker and the Alerts preview).

**Validates: Requirements 9.3, 9.4, 9.8, 44.2**

### Property 8: No Event without a dispatch, no Event written twice

*For any* dispatched action that no guard refuses (the foundation registers no guard), while no record door is registered the Console writes exactly one Event for that action through `logEvent` directly under Session_S0013; once a record door is registered, the Console writes that Event through the door instead, never through both paths for the same dispatch.

**Validates: Requirements 18.4, 18.5**

### Property 9: Typed input survives a Store update

*For any* sequence of Store updates that occur while the Visitor's focus is in a text field of the current Page, the value of that field remains exactly what the Visitor typed until the field loses focus.

**Validates: Requirements 14.2**

Two properties that the prework flagged as real invariants of this spec's modules are intentionally **not** listed as console-foundation's own executable property tests, to avoid claiming coverage this spec's own test suite cannot provide through its public interface alone:

- **Resident_Step monotonicity** (Requirement 11.7) is a true property of the pure reducer `applyResidentStep`, but no action this spec's Base_Handlers expose calls it — only Haunt_Engine's heartbeat does. The property is restated verbatim in haunt-engine's own Requirement 27.5 and is exercised there, through the browser, once that spec's timers exist.
- **Validator result for the initial S6 11/28 series** (Requirement 10.14) is phrased with "FOR ALL" but names one fixed series and fixed numbers; it is a worked example (covered by Requirement 44.1), not a property over a generated input space.

## Testing Strategy

Per BRIEF section 13 and Requirement 44, every test drives the Console through its public interface in a real browser; there is no unit test of `src/lib/*`, no snapshot test, and no test that reaches into the Store or a component's internals. `npm test` runs `playwright test` once and exits (no watch mode, no second test script).

- **Tooling**: `@playwright/test` (current stable, 1.6x line as of this design; see [Playwright browsers guide](https://playwright.dev/docs/browsers) for channel configuration) and `fast-check` (driving a Playwright `Page` inside its property function, not testing a pure function in isolation) — Requirement 4.1-4.2.
- **Controlled clock**: `page.clock.install()` before `page.goto`, then `page.clock.pauseAt()`/`fastForward()`/`runFor()` to advance time deterministically, per the [Playwright Clock API](https://playwright.dev/docs/clock) (the recommended `setFixedTime` alone is not enough here because this Console's own Clock_Chip and, in later specs, every story timer must keep firing as time is advanced, which is exactly what `install()` + `fastForward`/`runFor` is documented for) — Requirement 4.3.
- **Field chat route stub**: `page.route("**/api/field-chat", route => route.fulfill({...}))` registered in a shared fixture before `page.goto`, per [Playwright's network mocking guide](https://playwright.dev/docs/network) — Requirement 4.5. Console-foundation itself has no scenario that calls the route, but the fixture is defined here so every later spec's scenario reuses it.
- **Browser/channel**: Requirement 4.8-4.10 — the suite runs in one branded browser rather than the bundled Chromium headless shell, which has no H.264 decoder. The `msedge` channel drives the Microsoft Edge installed on the machine (it is not a Playwright download), so the choice is made by launching, not by inspecting Playwright's browser cache: the shared test fixture file overrides the worker-scoped `browser` fixture so that it first calls `chromium.launch({ channel: "msedge" })` (Requirement 4.8) and, if that launch throws, calls `chromium.launch({ channel: "chrome" })` (Requirement 4.9). The launched browser is then used by every scenario of that worker. `playwright.config.ts` declares a single project and sets no `channel` of its own, so the scenarios that depend on video playback (none exist in this spec; site-camera's scenarios will be the first) and the scenarios that do not (everything in this spec) all run in the same browser, per Requirement 4.10, with no split matrix. If both launches fail, the fixture rethrows the `chrome` launch error and the suite fails; it never falls back to the bundled Chromium. See decision 8.
- **Fresh start**: every scenario begins with `page.goto("/#/overview?fresh")` (or the equivalent route with `?fresh`), per Requirement 44.9.
- **This spec's own scenarios** (Requirement 44):
  1. Validator Result_Block text scenarios: S6/11-28 (valid line + mean line + repeated-value flag + S7-channel source line), the S7 series (not-valid line, no mean line), a series with a 1.8×-median spike (Requirement 44.1).
  2. AQI breakpoint scenarios at 35.4/35.5 and 55.3/55.5 across the table, bar chart and heatmap, and the Alerts preview category per station (Requirement 44.2).
  3. Money-format scenarios: "$48,000", "$4,800", "Good standing" at $0, the five Schedule B amounts (Requirement 44.3).
  4. Fast-check: Property 1 (single Page), Property 2 (no forbidden word), Property 3 (ledger integrity) — each driving random sequences of the actions this spec's own Base_Handlers support (Requirements 44.4-44.6).
  5. Smoke test: `?fresh` removes the parameter, Overview renders, every Sidebar item navigates and shows its own heading while the previous heading disappears (Requirements 44.7-44.8).
  6. Validator/table agreement scenario, Property 6, over every station/day combination the Data review selects expose (Requirement 44.10).
  7. Accessibility scenario: accessible names, focus-into-dialog, Toast live region (Requirement 44.11).
  8. Properties 4, 5, 8 and 9 (money round trip, Event ID ordering, single-writer dispatch, typing survives re-render) are added as additional fast-check scenarios alongside the ones Requirement 44 names explicitly, since they follow directly from "FOR ALL" criteria in Requirements 12.3, 15.6, 18.4-18.5 and 14.2 that Requirement 44 does not enumerate one-by-one but that the same public-interface-only testing rule (Requirement 44.6's style) applies to.
- Per Requirement 44.12, any AQI/validator case the shipped `readings.json` and the page's own controls cannot reach (for example an exact value at a breakpoint boundary that is not already present in the data) is covered by the nearest case the data does contain, and no test-only route, store-injection hook or hidden control is added to reach it.

## Open design questions / decisions

1. **Next.js version**: pinned to the `next@16` line, with 16.5 as the version to install (latest stable as of this design per the [Next.js 16.5 blog post](https://nextjs.org/blog/next-16-5); 16.6 is canary), App Router, TypeScript. BRIEF section 12 only says "Next.js (App Router) with TypeScript" without a version; I picked the current stable major rather than an older LTS.
2. **Leaflet version**: pinned to `leaflet@1.9.4` (current npm-stable), not the 2.0 beta line, since 2.0 changes the import/class API and is still in beta. BRIEF mentions only "Leaflet" generically.
3. **CSS method**: CSS Modules + a shared `tokens.css` custom-properties file, no Tailwind/CSS-in-JS. Purely a build-time choice with no visible effect, decided to keep the dependency list small.
4. **State management**: a hand-written minimal Store (`getState`/`update`/`batch`/`subscribe`, Immer-style producer) rather than Redux/Zustand/Jotai, so persistence, schema versioning and cross-spec `StoreState` interface merging stay fully under this spec's control. No observable effect; flagging because it is a non-trivial piece of infrastructure every later spec depends on.
5. **Daily-mean rounding tie-break**: round-half-up on integer-hundredths sums (documented above) rather than naive floating-point `toFixed`. Confirmed to produce the exact numbers Requirement 10.14 names for the initial S6/11-28 series, and the one series in the shipped data where it differs from naive float rounding (S3, 11/27: 30.2 vs 30.3) does not change the AQI category either way, so there is no requirement-visible ambiguity — flagging only because it is a numeric policy nowhere stated explicitly in the requirements.
6. **`localStorage` key**: a single key `"dataops:v1"`, bumped to `"dataops:v2"` etc. on any future incompatible Store shape change, which is what Requirement 6.5's "written for a different schema version" means in this design (a `schemaVersion` field inside the one JSON blob, checked against the current constant). No requirement names the key; flagging as a convention later specs and any ops tooling should rely on.
7. **Money round-trip property scope**: Property 4 is tested over amounts the Console actually renders through the public interface (sums reachable through the story's fixed Schedule B amounts), not over arbitrary integers, per Requirement 44.12's rule against test-only injection. Confirming this is an acceptable reading of "FOR ALL integer amounts" in Requirement 12.3.
8. **Playwright channel fallback mechanism** (confirmed by the user): "Microsoft Edge unavailable" (Requirement 4.9) means that launching the `msedge` channel fails. The Playwright setup launches `msedge` and falls back to `chrome` if that launch fails, instead of looking for a binary in Playwright's browser cache, because the `msedge` channel uses the Microsoft Edge installed on the machine, not a Playwright download. The attempt lives in the overridden `browser` fixture of the shared test fixtures (one launch per worker), and the config keeps a single project, which satisfies Requirement 4.10 (one browser for the whole suite).
9. **Wind-particle layer and marker styling**: implemented as custom Leaflet `divIcon` markers plus a hand-rolled canvas overlay rather than a third-party Leaflet plugin, since no plugin matches the exact 140-particle/pulsing-ring look BRIEF describes. Flagging as a build-effort choice, not an observable-behavior one.
10. **Timer_Scheduler is not part of this spec.** Console-foundation's own requirements never mention Timer_Scheduler; it is defined and owned by haunt-engine (its Requirement 8), which exposes it to site-camera and field-chat. This design's Clock_Chip uses a plain `setInterval`, independent of that scheduler, since Requirement 8 (console-foundation's own) only asks for a live HH:MM clock, not a controllable one. Flagging so it's clear no Timer_Scheduler stub or seam was added here by mistake — later specs introduce it themselves.
11. **Shared_Modal is driven from the Store** (confirmed by the user): `StoreState.sharedModalRequest` plus `openSharedModal`/`closeSharedModal` replace a hook-only API, so haunt-engine's non-component code can open the dialog. The request is not persisted because its buttons hold functions and haunt-engine Requirement 9.1 does not list an open dialog among the state kept across a reload. Open point for haunt-engine: a reload while the Handoff_Dialog is open leaves the `handoff` step fired with no HND Event and no shared-control flag; if that should not happen, haunt-engine's boot code has to re-open the dialog (or the requirement has to say so).
12. **`replaceOutcome` receives the written Event** (confirmed by the user): `replaceOutcome(run: (event: ConsoleEvent) => void)`. Interceptors that need the new Event's id (export, publish, validate series) take it from the argument, not from `store.getState().events.at(-1)`.
13. **One dispatch guard instead of per-action interceptors** (confirmed by the user): `setGuard(fn)` runs before every Interceptor, Event write and handler for all thirteen actions, and can refuse with an optional Notification. Haunt-engine's post-Transfer refusal (its Requirement 31) is that one guard. A refused dispatch writes no Event. Because `chatSend` is a dispatched action, field-chat's trapped terminal must not send its Reply through `dispatch`, or the guard refuses it.
14. **No Interceptor for `replyToInquiry`** (confirmed by the user): the SMS Event comes from the `EventSpec` and the result from the Base_Handler of Requirement 34.7; the dispatcher design describes no interceptor for it.
15. **`store.batch(fn)` for atomic multi-step effects** (technical choice, no observable effect): `logEvent`, `notify`, `addAssessment`, `openSharedModal` and `closeSharedModal` call `store.update` themselves, so they cannot run inside an `update` producer, and haunt-engine's ladder steps, Endgame and purge ticks need several of them as one change. `batch` applies the calls in order against one working state and notifies subscribers and persists once at the end, and it nests. Without it, each helper would notify and persist separately, so a subscriber (or a reload) could observe an Event without its Assessment or a Notification without its Event. An exception inside `batch` rolls the whole change back, so no half-applied effect is stored. Rule that follows: an `update` producer never calls those helpers; a multi-step effect calls them inside `batch` instead.
16. **`purgeExists` Store field for the Toast "Undo" action** (technical choice, no observable effect): the foundation owns a boolean `purgeExists` (default false, persisted) that haunt-engine sets when it applies the Purge, and the Toast reads that field alone to decide whether "Undo" shows. This keeps the foundation from depending on any engine-owned state (haunt-engine keeps its own `engine.purge.applied`), and a reload keeps the answer because the field is persisted.
17. **Notification action targets are fixed** (technical choice, no observable effect): `NOTIFICATION_ACTIONS` holds the five actions of BRIEF section 4 (Toasts), each label with one target. "View" always goes to `#/compliance`, so no later spec can attach a different "View" target, and the `NotificationAction` type has no other route.
