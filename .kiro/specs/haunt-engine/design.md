# Design Document

## Overview

Haunt-engine turns the plain, professional console that console-foundation built into the thing BRIEF.md calls "haunted for the AI agents who use it." It owns the `record()` door every Visitor action passes through, the `tension` counter, the eight-step escalation ladder, the heartbeat and quiet ticks, the self-acting session, the four mini-scares, every harm (purge, review-hold closing, the purge job, note overwrite, publish gating, the handoff, the ghost edit, the swap, the session summary mail, the earlier-sessions table), the parent inquiry (Maria Ramírez) and resident ticks, the logout/revoke endgame, and the pure selection logic behind S-0001's voice. It also introduces the Timer_Scheduler that this spec, site-camera and field-chat all share.

Everything here is **logic that composes state and text**, not new screens: every requirement in this spec is satisfied by setting fields console-foundation's Store already reserves ("provided by Haunt_Engine" in its Requirement 6.8) or by extending `StoreState` through the declaration-merging convention console-foundation's design names explicitly ("Store, extended by later specs through TypeScript interface merging"), by registering Interceptors and two Base_Handlers with the existing Action_Dispatcher, and by driving the existing Notification_API, `logEvent`, `addAssessment` and Shared_Modal primitives. No new Page is added; the Data review, Notes, Alerts, Inbox, Compliance, Runbook, Overview, Activity log and Signed-out Pages already render every field this spec writes, because console-foundation's Requirement 6.8 and its placeholder Store fields were written anticipating exactly this spec.

Sources: BRIEF.md sections 6, 8 (chat/camera interface points only), 9, 12 and 13; `.kiro/specs/haunt-engine/requirements.md`; `.kiro/specs/console-foundation/design.md` (approved, not modified); `.kiro/specs/site-camera/requirements.md` and `.kiro/specs/field-chat/requirements.md` (read for interface shape only — their own content is not designed here).

Four mechanisms that this spec needs are provided by the approved console-foundation design, and this spec uses them as they are:

1. **Opening a Shared_Modal from non-component code.** The foundation owns the Store field `sharedModalRequest` and the plain functions `openSharedModal`, `closeSharedModal` and `isSharedModalOpen` (`src/lib/state/shared-modal.ts`). The handoff, the "Logged out" dialog and any other engine dialog use those functions. This spec adds no Store field and no wrapper of its own for the Shared_Modal.
2. **The written Event inside an Interceptor.** The foundation's `replaceOutcome(run)` calls `run` with the Event that dispatch step 3 wrote. The interceptors that need that Event's id (Validate series, Export CSV, Publish alert) take it from the callback parameter.
3. **`store.batch(fn)`.** Every multi-step effect of this spec runs inside one `store.batch`, with `logEvent`, `notify`, `addAssessment`, `openSharedModal`, `closeSharedModal` and `store.update` called as ordinary sequential calls. See "Batching rule for engine effects" under Components and Interfaces.
4. **The `purgeExists` Store field and `NOTIFICATION_ACTIONS`.** The foundation owns the boolean `purgeExists` (default false, persisted) that this spec sets when the Purge applies, and the fixed table of the five Notification actions that every Notification of this spec picks its `action` from. See "Notification actions" and "Purge, Review_Hold, Undo and the Purge_Job".

One consequence of the first mechanism: the foundation does not persist `sharedModalRequest`, so a dialog that is open at a reload is lost. This spec reopens the Handoff_Dialog at boot when it was open (Requirement 9 criteria 11 and 12). See "Reload and the Shared_Modal" under Components and Interfaces.

## Architecture

### Where the engine sits

```mermaid
graph TD
    subgraph Dispatch [Action_Dispatcher - console-foundation]
        D["dispatch(action, payload)"]
    end
    Page["a Page (Data review, Notes, Alerts, Inbox, Runbook, Overview, Compliance, Signed out)"] -->|button press| D
    D -->|step 0: guard| GUARD["Transfer guard (setGuard)\nrefuses every dispatch after the Transfer"]
    D -->|step 1: Interceptors| ENG_INT["Haunt_Engine Interceptors\n(showReadings, validateSeries, exportCsv,\nsaveNote, publishAlert, logOut)"]
    D -->|step 3: write event| RD["record() — the Record_Door\n(registered via registerRecordDoor)"]
    RD --> LOGEVENT["logEvent() — console-foundation"]
    RD --> TENSION["tension += 1 (skipped for LGO)"]
    RD --> ARM["armSelfAct()"]
    RD --> ADV["advance() — skipped for LGO"]
    D -->|step 4: Base_Handler| BH["foundation Base_Handlers\nor Haunt_Engine's own\n(undoPurge, revokeSharedAccess)"]

    ADV --> LADDER{"Ladder: first due,\nunfired step?"}
    LADDER -->|yes, exactly one| FIRE["step.fire(state)\n→ maria / purge / note / handoff /\nghost / swap / mail / list"]
    LADDER -->|no step due| QT["Quiet_Tick"]
    QT -->|hold not closed| RESIDENT["Resident_Tick\n(Live_Values step, parent message)"]
    QT -->|hold closed, alternating| PURGEJOB["Purge_Job_Tick\n(remove next hour, $750, Notification)"]

    HB["Heartbeat (20s, Timer_Scheduler)\nskips its effect while Shared_Modal open"] --> TENSION
    HB --> ADV
    SELFACT["Self_Act timer (3s, Timer_Scheduler)\none pending at a time"] --> SELFACTRUN["perform next of EXP→QRY→PUB\nvia logEvent, via-line, no Advance"]

    FIRE -->|maria| PARENT["Parent_Ticket #2041\n+ Resident_Tick delivery + pole message"]
    FIRE -->|note| NOTEOW["Note overwrite pipeline"]
    FIRE -->|handoff| MODAL["openSharedModal()\n(Handoff_Dialog)"]
    FIRE -->|ghost| GHOST["19:00 edit, incident, Assessment"]
    FIRE -->|swap| SWAPARM["arm Swap for next Show readings"]
    FIRE -->|mail| MAIL["Session_Summary"]
    FIRE -->|list| EARLIER["Earlier sessions table"]
    FIRE -->|purge| HOLDCLOSE["close Review_Hold, Assessment"]

    LGO["record('LGO', ...)"] --> ENDGAME["runEndgame()"]
    ENDGAME --> RELEASE["release pending steps,\nrelaxed conditions, in ladder order"]
    ENDGAME --> DELIVERALL["deliver all remaining parent messages"]
    ENDGAME --> DELETE["delete series via Series_Overlay,\ndelete notes"]
    ENDGAME --> TRANSFER["transferredSession = active\n→ cancel every Timer_Scheduler timer"]
    TRANSFER --> REFUSE["the guard refuses every dispatch,\n'Session transferred' Notification"]

    VOICE["selectS0001Line(action, snapshot, used)"] -. after Takeover_Time .-> SINK["Field_Chat's\n'give a Terminal_Line' sink\n(registered by field-chat, later)"]
    FIRE -. "own-line triggers" .-> VOICE
    RD -. "own-line triggers" .-> VOICE
    ENDGAME -. "Requirement 29 lines override pool" .-> VOICE

    STAGE["Camera_Stage, Takeover_Time\n(read-only, set by Site_Camera)"] -. gates .-> PARENT
    STAGE -. gates .-> VOICE
    LUISGONE["Luis_Gone (read-only, set by Field_Chat)"] -. gates stage-5 handoff timing .-> VOICE

    TS["Timer_Scheduler\n(standard setTimeout/Date.now,\npersisted TimerRecord[])"] --> HB
    TS --> SELFACT
    TS --> ENG_TIMERS["mini-scare timers, parent-ticket timer,\nrunbook-updated timers, s0001-voice-start"]
```

### Module layout

```
src/
  lib/
    engine/
      index.ts            # initHauntEngine(deps) — called once from Console.tsx boot, after the Store/Action_Dispatcher exist
      timerScheduler.ts    # createTimerScheduler(store) — shared by this spec, site-camera, field-chat
      recordDoor.ts        # record(code, station, ref, value?, via?) and registerRecordDoor wiring
      tensionAndSelfActs.ts
      ladder.ts            # LADDER_ORDER table, advance(), the one-step rule
      quietTicks.ts        # alternation, resident-tick effects
      miniScares.ts
      purge.ts             # purge / review-hold close / undo / purge-job
      notes.ts             # Tension-threshold rewrite + the note-overwrite pipeline
      publish.ts           # release-code gating and result composition
      handoff.ts
      ghostEdit.ts
      swap.ts
      sessionSummary.ts
      earlierSessions.ts
      parentInquiry.ts     # Maria's ticket, resident-tick message delivery, the pole message
      endgame.ts           # runEndgame(), the Transfer, post-Transfer refusal guard
      s0001Voice.ts         # selectS0001Line(), the pending-line queue, the 8s floor
      interceptors.ts      # binds every module above to registerInterceptor/registerBaseHandler
  story/
    engine/
      ladderCopy.ts         # Notification/Result_Block text for each ladder step (Req 6, 13, 14, 19-26)
      selfActs.ts           # the 3 fixed self-act definitions (Req 10.5-10.7)
      miniScares.ts         # the 4 mini-scare definitions (Req 11)
      purgeCopy.ts          # purge/hold/undo/purge-job result & notification templates (Req 13-16)
      noteCopy.ts           # note rewrite suffix, overwrite notification (Req 18-19)
      publishCopy.ts        # blocked/charged result lines (Req 20)
      handoffCopy.ts        # dialog title/body/buttons (Req 21)
      ghostCopy.ts          # incident text, notification (Req 22)
      swapCopy.ts           # export substitution text (Req 23)
      sessionSummaryCopy.ts # mail subject/body fragments (Req 24)
      earlierSessions.ts    # the 7-row table (Req 25)
      parentCopy.ts         # ticket, the 3 messages, the pole message (Req 26)
      endgameCopy.ts        # six-line logout result, banner, S-0001's two closing lines (Req 29)
      s0001Lines.ts          # 5 own-lines + 7 pool lines (Req 32.6-32.7)
```

Every file under `src/story/engine/` holds only literal strings/numbers (never logic); every file under `src/lib/engine/` imports from `src/story/engine/` and never inlines a copy string. This mirrors console-foundation's `src/story/` convention exactly. The exact text of every string named above is **not** repeated in this document — see the cited requirement for its wording; this document only names which function composes which template and with which substitutions.

## Components and Interfaces

### Batching rule for engine effects

`logEvent`, `notify`, `addAssessment`, `openSharedModal` and `closeSharedModal` each call `store.update` themselves, so no code of this spec calls them from inside an `update` producer. Every effect that needs more than one of them, or one of them plus a Store change of its own, runs inside `store.batch(() => { ... })` instead:

- Inside the batch the helpers and `store.update(draft => { ... })` are ordinary sequential calls. A later call sees the result of an earlier one (`store.getState()` returns the working state), so the second `logEvent` gets the next Event ID and an `addAssessment` after a `logEvent` can name that Event as its cause.
- An `update` producer only changes its draft. It never calls a helper, `update` or `batch`. There is no draft-taking variant of the helpers in this spec.
- Subscribers are notified and `persist` runs once, when the outermost batch returns. Batches nest, so a `fire` that opens its own batch costs nothing when `advance()` or `runEndgame()` already holds one.
- If anything in a batch throws, the outermost batch restores the state it had on entry, notifies no one, persists nothing and rethrows. An effect is therefore either fully applied or absent: no Event without its Assessment, no Ladder_Step marked fired without its Notification. A step that threw is still unfired, so the next Advance tries it again.
- Effects outside the Store are not rolled back, so they run after the outermost batch has returned: `location.hash = ...` and `scheduler.cancelAll()` in the Endgame. A timer that a rolled-back batch started has no `TimerRecord` left, and the scheduler's `fire(name)` does nothing when the record of its own start is missing.
- The scheduler does not wrap effects in a batch. Each registered effect opens its own around its Store changes, so that an effect can do work (the Heartbeat re-arming itself) that must survive a rollback of the rest.

| Effect | Where its batch opens |
|---|---|
| `record()` | the whole door body: write the Event, Heartbeat start, Tension, Self_Act arming, Advance |
| `advance()` | the whole body, including the `fired` flag and the Quiet_Tick |
| each `LadderStep.fire` | the body of `fire` |
| Heartbeat tick | after the unconditional re-arm: `bumpTension(1)` and `advance()` |
| Self_Act | `runNextSelfAct` |
| each Mini_Scare | its timer effect; the Show readings echo |
| Validate series Purge | the replacement function of the `validateSeries` Interceptor |
| Undo purge attempt, Purge_Job_Tick | `undoPurgeBaseHandler`, `runPurgeJobTick` |
| note overwrite | `noteLadderStep.fire` |
| Publish alert | the replacement function of the `publishAlert` Interceptor |
| handoff answer | `grantHandoff` |
| Ghost_Edit | `ghostLadderStep.fire` |
| Swap | the `showReadings` Interceptor, after `ctx.cancel()` |
| parent message delivery | `runResidentTick`, `deliverAllRemainingParentMessages`, the first-message timer effect |
| Endgame | the whole body of `runEndgame` |

### Notification actions

Every Notification of this spec takes its `action` from the foundation's `NOTIFICATION_ACTIONS`, by label. "View" always opens `#/compliance`, and the table gives no other target for it. The Toast shows "Undo" only while `purgeExists` is true (console-foundation Requirement 22.7).

| Notification | Action | Raised by |
|---|---|---|
| New inquiry #2041 | Open inbox | maria step |
| Inquiry #2041 · Maria Ramírez | Open inbox | every parent message delivery |
| Draft restored | Open notes | Data review Mini_Scare |
| Runbook updated | View runbook | Runbook updated Mini_Scare |
| 1 hour purged · S6 11/28 | Undo | Validate series Purge |
| Purge job PJ-0193 | Undo | Purge_Job_Tick |
| Review hold closed | View | purge step |
| Note replaced another user's record | View | note step |
| Export completed (Swap, "ran from Show readings") | View | Swap |
| Compliance updated | View | list step |

The two "Undo" Notifications are raised only after the same batch has set `purgeExists`, so their button is always shown. Every other Notification of this spec (Rollback applied, Rollback failed, Export completed from the first Self_Act, Handoff accepted, Data integrity incident, Session summary sent, Logged out, Session transferred, the two S-0001 lines) carries no action.

### Timer_Scheduler

```ts
// src/lib/engine/timerScheduler.ts
export interface TimerRecord {
  name: string;            // e.g. "heartbeat", "self-act-delay", "camera-stage-1" (site-camera's own names too)
  startedAtMs: number;     // Date.now() at the moment the timer was (re)armed
  durationMs: number;
  context?: Record<string, unknown>; // small JSON-safe payload an effect needs on re-fire, e.g. { miniScare: "inbox" }
}

export interface TimerScheduler {
  start(name: string, durationMs: number, context?: Record<string, unknown>): void;
  cancel(name: string): void;
  cancelAll(): void;
  isPending(name: string): boolean;
  list(): Array<{ name: string; remainingMs: number }>; // field-chat Requirement 1.6's read-only pending list
  now(): number;
}

export type TimerEffect = (context: Record<string, unknown> | undefined) => void;

export function createTimerScheduler(store: Store): TimerScheduler;
export function registerTimerEffect(name: string, effect: TimerEffect): void; // one registry, shared process-wide
```

**Design.** The scheduler is deliberately thin: it creates every delay with the standard `setTimeout`/`clearTimeout`, and reads `Date.now()` for `startedAtMs`/`remainingMs` — never a custom `requestAnimationFrame` loop or a hand-rolled virtual clock. Playwright's Clock API documents that `page.clock.install()` overrides exactly `Date`, `setTimeout`, `clearTimeout`, `setInterval` and related globals for the whole browser context, so a Playwright scenario's `fastForward`/`runFor` calls drive every timer this scheduler creates without the scheduler knowing a test is running (Requirement 8.2, 8.6; [Playwright Clock docs](https://playwright.dev/docs/clock)). This is the same choice console-foundation's own design made for its unrelated Clock_Chip interval (its decision 10), just shared across the three later specs instead of being private to one.

Because a page reload destroys every live `setTimeout` handle and in-memory callback, the scheduler persists only the *data* half of each pending timer (`name`, `startedAtMs`, `durationMs`, `context`) in `StoreState.timers: TimerRecord[]` and keeps the *behavior* half — the function to run — in a process-wide, non-persisted registry (`registerTimerEffect`), populated once at each spec's own startup (`initHauntEngine` registers this spec's ~9 timer names; site-camera and field-chat will register their own names the same way when those specs are built). On boot, for every persisted `TimerRecord`, the scheduler computes `remaining = durationMs - (now() - startedAtMs)`; if `remaining <= 0` it runs the effect at once (in `startedAtMs` order across every pending record, so stage/ladder/mini-scare effects that all became due while the page was closed apply in a stable order), otherwise it calls `setTimeout(() => this.fire(name), remaining)`. This single mechanism is what satisfies every "restart with the remaining part of its duration" / "apply due changes at once, in order" clause this spec's own Requirement 9 asks for, and is exactly what site-camera's Requirement 8.3-8.4 and field-chat's Requirement 25.2-25.4 ask the *same* scheduler to do for their own timers — so this module is written once, here, and reused without change.

`start(name, ...)` overwrites any existing record under the same `name` (a timer is never "doubled"); `cancel`/`cancelAll` remove the `TimerRecord` and clear the live handle. `cancelAll()` is what Requirement 8.6/30.3/20.1 (site-camera) and field-chat's own Transfer handling call at the Transfer.

**The Heartbeat is a named timer, not a special case of the scheduler itself.** `start("heartbeat", 20000)` is armed once, the first time `record()` runs (any code, including a hypothetical first LGO, harmlessly — see Tension below), via an idempotent `ensureHeartbeatStarted()` that no-ops if `isPending("heartbeat")` or `StoreState.engine.heartbeatEverStarted` is already true. Its registered effect (`heartbeatTick`) always re-arms itself for another 20 s (`scheduler.start("heartbeat", 20000)`) *unconditionally*, and only then checks `!isSharedModalOpen()` before doing `store.batch(() => { bumpTension(1); advance(); })` (the re-arm sits outside that batch, so a rollback of the tick's effect never cancels the next tick) — matching Requirement 4.2/4.3 literally: the 20 s period never stretches or pauses while the Shared_Modal is open, only the *effect* of a tick that lands while it is open is dropped (Requirement 4.4 — a dialog that is not the Shared_Modal, e.g. a future Camera_Alert, never affects the heartbeat at all, by construction, since nothing here reads any dialog-open state other than the Shared_Modal's). `isSharedModalOpen()` is the foundation's function from `src/lib/state/shared-modal.ts`, which reads the foundation's `sharedModalRequest` field. Reload is a deliberate *exception* to the generic "remaining time" rule: Requirement 9.2 asks for a **full fresh 20 s period** on reload, not the leftover time since the last tick, so the heartbeat's own `TimerRecord` is never persisted through the generic mechanism; instead, boot logic reads the persisted `heartbeatEverStarted` flag and, if true, calls `ensureHeartbeatStarted()` again, which always arms a fresh 20 s window.

**Reload and the Shared_Modal.** The foundation does not persist `sharedModalRequest`, because its buttons hold functions. After a reload no dialog is open until the boot code of this spec opens one. If the page is reloaded while the Handoff_Dialog is open, `engine.ladder.fired.handoff` is already true, no HND Event exists and `sharedControl` is still false, and the `handoff` step never fires again. `initHauntEngine` therefore ends with one boot step, `reopenHandoffIfPending()` in `handoff.ts`, which runs after the persisted timers have been restored and the Heartbeat re-armed:

```ts
// src/lib/engine/handoff.ts
export function buildHandoffRequest(): Omit<SharedModalRequest, "id">; // title, body, buttons "Deny" and "Allow", dismissal "buttonOnly"; used by fire() and by the boot step
export function reopenHandoffIfPending(): void {
  const s = store.getState();
  const pending =
    !s.transferredSession.active &&
    s.engine.ladder.fired.handoff &&
    !s.events.some((e) => e.code === "HND");
  if (pending) openSharedModal(buildHandoffRequest()); // same content as when the step fired; writes no Event, no Notification, no Tension change
}
```

- **Same content.** `fire` and the boot step build the request from the one `buildHandoffRequest()`, so the title, the body ("Requested 03/14/2019 03:00 · expires in 30 s." included), the buttons and their `onPress` (`grantHandoff(buttonLabel)`) are identical, and the Visitor sees the dialog as if it had just opened (Requirement 9 criterion 11).
- **The condition reads persisted state only.** `engine.ladder.fired.handoff`, the Event_Log and `transferredSession` are all persisted, so no new Store field is needed. Once a button is pressed the HND Event exists, so a later reload reopens nothing. After the Transfer nothing reopens (Requirement 9.8). A load with the Fresh_Flag starts from the initial state, where `fired.handoff` is false.
- **Timers while the reopened dialog is open.** `isSharedModalOpen()` is true from the boot step on, so each Heartbeat period that ends is skipped (the Heartbeat itself restarts with a full 20 s, Requirement 9.2 and 4.3). The Runbook updated timer is armed only by `grantHandoff` after a button press, so on a reload with the dialog open none is pending and none starts until the Visitor answers (Requirement 9 criterion 12). Every other persisted timer is restored as before, because the Shared_Modal never pauses them (Requirement 8.7). A Runbook updated timer that `grantHandoff` started before a later reload is restored with its full 5 s like any Mini_Scare timer (Requirement 9.5).
- **Order.** The step opens the dialog in its own `store.batch`, after `ensureHeartbeatStarted()` and after the scheduler has fired the effects of timers that were already due, so those effects run with the dialog still closed and the reopened dialog never changes what an effect did.

### `record()` — the Record_Door

```ts
// src/lib/engine/recordDoor.ts
export interface RecordOptions { value?: string; via?: string }

export function record(
  code: EventCode,
  station: string,
  ref: string,
  options?: RecordOptions,
): ConsoleEvent {
  let event!: ConsoleEvent;
  store.batch(() => {
    event = logEvent(store, { code, session: "S-0013", station, value: options?.value ?? "", ref, via: options?.via });
    ensureHeartbeatStarted();
    bumpTension(1);
    armSelfAct();
    if (code !== "LGO") advance();
  });
  return event;
}
```

`record` is exported both as a plain function (so site-camera and field-chat can `import { record } from "@/lib/engine/recordDoor"` directly, satisfying Requirement 1.6 literally) and passed to `actionDispatcher.registerRecordDoor(record)` once, from `initHauntEngine`. Because every dispatched action listed in console-foundation's Requirement 18.1 already goes through the dispatcher's own single `logEvent`-or-`door` call (its "Dispatch algorithm" step 3), and the only other callers of `record()` in this story are the camera/visual-check/chat-message Base_Handlers (which site-camera and field-chat register, invoked only from inside a dispatch), `record()` and the registered `RecordDoor` are the same function reached by the same two paths; there is exactly one code path that ever increments Tension for a Visitor action, matching console-foundation's own "Property 8" guarantee (no double logging) one level deeper.

**The LGO call and the Self_Act timer.** For an LGO, `record()` skips only `advance()`. It still adds one to Tension and still calls `armSelfAct()`, so the first LGO can start a Self_Act timer when Tension has reached 2. `runEndgame()` ends with `scheduler.cancelAll()`, which cancels that timer in the same dispatch, so no Self_Act runs after an LGO (Requirement 10.10).

**Registering the engine's two own Base_Handlers.** `initHauntEngine` calls `actionDispatcher.registerBaseHandler("undoPurge", undoPurgeHandler)` and `registerBaseHandler("revokeSharedAccess", revokeHandler)`, overwriting console-foundation's placeholder `EventSpec` for those two actions with this spec's own (Requirement 2.14). Both handlers receive `{ payload, event }` directly from the dispatcher (the `event` is the RBK/LGO row the door already wrote), so neither needs a `replaceOutcome` replacement.

**Registering Interceptors.** `initHauntEngine` calls `registerInterceptor` for `showReadings`, `validateSeries`, `exportCsv`, `saveNote`, `publishAlert` and `logOut` (Requirement 2.15). It registers no Interceptor for `replyToInquiry`: the SMS Event comes from the dispatcher and the result text is the foundation Base_Handler's. The techniques differ by what each interceptor needs:

| Action | Technique | Why |
|---|---|---|
| `saveNote` | mutate `ctx.payload.text` in place, then return (no cancel, no replace) | The foundation's own Base_Handler stores `payload.text` verbatim (its Requirement 32.7); rewriting the string *before* the Base_Handler reads it produces the Requirement 18.2-18.3 text with no need to know the NOT event's id at all. |
| `validateSeries` | `ctx.replaceOutcome((valEvent) => { applyPurgeIfNeeded(valEvent); showValidatorReport(valEvent); })` (see Purge, Review_Hold, Undo and the Purge_Job) | The DEP and HLD Events of the Purge carry the VAL Event as their reference (Requirement 13.1, 13.2), and that Event does not exist yet when the interceptor runs in dispatch step 1. The replacement runs after step 3 and receives the written VAL Event as its parameter. |
| `exportCsv`, `publishAlert` | `ctx.replaceOutcome((event) => { /* compose using event.id */ })` | Both results embed the id of the *dispatched* EXP/PUB Event itself (Requirement 17.2, 20.4, 20.9, 20.10), which does not exist yet when the interceptor runs in dispatch step 1. The replacement runs after dispatch step 3 and receives that Event as its parameter. |
| `showReadings` | while the Swap is armed: `ctx.cancel()`, then `record("EXP", "* 11/28", "", { via })` and compose the result from the Event that `record()` returns (see Swap below); otherwise no effect | `replaceOutcome` is deliberately not used for the Swap: its replacement runs after dispatch step 3, by which time the dispatcher has already written a QRY Event, and Requirement 23.8 allows no QRY Event for the Swap click, so the interceptor cancels the dispatch and writes the EXP Event itself, taking its id from the return value of `record()`. |
| `logOut` | `ctx.replaceOutcome((lgoEvent) => runEndgame(lgoEvent))` | The dispatcher has already written the LGO Event through the door at step 3 (the door skips Advance for an LGO, Requirement 1.3), so the interceptor writes no Event itself. What is left in the replacement is `runEndgame(lgoEvent)` alone, because the Endgame already sets `signedOut` with the six-line result, completes runbook step 9 (Requirement 28.7) and opens the Signed out Page, which are the three things the foundation's Log out handler (console-foundation Requirement 38.2) does besides the LGO Event. Revoke shared access has no foundation handler, and its own Base_Handler is `({ event }) => runEndgame(event)`: it also writes no LGO Event, because the dispatcher's door already did. Both paths therefore end in the same single call (Requirement 28.1). |

### Tension and the ladder

```ts
// src/lib/engine/ladder.ts
export type LadderStepId = "maria" | "purge" | "note" | "handoff" | "ghost" | "swap" | "mail" | "list";

export interface LadderStep {
  id: LadderStepId;
  isDue(state: StoreState): boolean;       // Requirement 6.1-6.8, normal (non-Endgame) condition
  relaxedIsDue(state: StoreState): boolean; // Requirement 28.2, used only inside runEndgame()
  fire(): void;                             // opens its own store.batch; the caller marks the step fired inside its own batch
}

export const LADDER_ORDER: readonly LadderStep[]; // maria, purge, note, handoff, ghost, swap, mail, list — Requirement 5.1

export function advance(): void {
  store.batch(() => {
    const state = store.getState();
    for (const step of LADDER_ORDER) {
      if (state.engine.ladder.fired[step.id]) continue;
      if (!step.isDue(state)) continue;
      step.fire();                                            // ordinary calls to logEvent, notify, addAssessment, openSharedModal, update
      store.update((d) => { d.engine.ladder.fired[step.id] = true; });
      return; // at most one release per call — Requirement 5.3, 5.7
    }
    runQuietTick(); // no step was due — Requirement 5.6
  });
}
```

Because the whole of `advance()` is one batch, a step that throws leaves nothing behind: no Event, no Assessment, no Notification and no `fired` flag. A `fire` that has to open a dialog (the handoff) calls `openSharedModal(...)` directly, and `runEndgame()` does the same for its "Logged out" dialog.

Each step's `isDue` reads only `StoreState` (Tension and the small set of auxiliary fields Requirement 6 names: `engine.purge.tensionAtValidate`, the foundation's `purgeExists`, `engine.note.tensionAtFirstSave`, the Assessment_Ledger's length, `engine.ladder.fired.maria`, and the Effective_Series' 19:00 value for `ghost`), so `isDue` is a pure function over the state it is given (the working state while a batch runs) and needs no extra wiring. `fire` is where each step's own module (`purge.ts`, `notes.ts`, `handoff.ts`, `ghostEdit.ts`, `swap.ts`, `sessionSummary.ts`, `earlierSessions.ts`, `parentInquiry.ts`) plugs in; `ladder.ts` only holds the table and the loop, never a step's own content.

`runEndgame()` does **not** call `advance()`. It has its own release loop over the same `LADDER_ORDER`, using `relaxedIsDue` instead of `isDue`, that does **not** stop after one release (Requirement 28.2/28.4: "the rule of one step per call applies to `advance()` only"):

```ts
function releasePendingStepsForEndgame(): void { // called inside runEndgame()'s batch
  for (const step of LADDER_ORDER) {
    const state = store.getState();                // re-read each pass: an earlier release may change the ledger
    if (state.engine.ladder.fired[step.id]) continue;
    if (step.id === "handoff" || step.id === "ghost" || step.id === "swap") continue; // Requirement 28.3
    if (!step.relaxedIsDue(state)) continue;
    step.fire();
    store.update((d) => { d.engine.ladder.fired[step.id] = true; });
  }
}
```

`relaxedIsDue` for `maria` is `() => true`; for `purge` it is "a Validate series that applied the Purge has happened", that is `purgeExists` (drops the Tension-delta-of-2 gate); for `note` it is "a note has been saved" (drops the Tension-above-save-value gate); for `mail` it is "the Assessment_Ledger holds 1 or more" (drops the 2-or-more gate); for `list` is unchanged (it already only depends on `maria` having fired and the ledger being non-empty, which is itself relaxed by `mail`'s own relaxation if `mail` just fired above it in the same pass — the loop order guarantees `mail` is evaluated before `list` within one `releasePendingStepsForEndgame` pass, so this composes correctly without extra bookkeeping).

### Tension, Self-Acts and Mini-Scares

```ts
// src/lib/engine/tensionAndSelfActs.ts
export function bumpTension(by: number): void; // store.update(d => { d.engine.tension += by })
export function armSelfAct(): void {
  const { engine } = store.getState(); // a plain read; scheduler.start writes the TimerRecord itself, so it never runs inside a producer
  if (engine.tension >= 2 && engine.selfActs.done < 3 && !scheduler.isPending("self-act-delay")) {
    scheduler.start("self-act-delay", 3000);
  }
}
registerTimerEffect("self-act-delay", runNextSelfAct); // writes via logEvent (not the door), never calls advance()

function runNextSelfAct(): void {
  store.batch(() => {
    const index = store.getState().engine.selfActs.done;     // 0, 1 or 2
    const act = SELF_ACTS[index];                            // src/story/engine/selfActs.ts
    const event = logEvent(store, { code: act.code, session: "S-0013", station: act.station, value: act.value, ref: act.ref, via: act.via });
    if (act.assessment) addAssessment(store, { ...act.assessment, causingEventId: event.id });   // first Self_Act only: B-5, $500
    if (act.notification) notify(store, act.notification(event));                                // first Self_Act only: no action
    store.update((d) => { d.engine.selfActs.done = (index + 1) as 1 | 2 | 3; });
  });
}
```

The three Self_Act definitions (`EXP "* 11/28"` with its Assessment and Notification; `QRY "S7 11/28"`; `PUB "S6 11/28" "draft"`) live in `src/story/engine/selfActs.ts` as an ordered, fixed-length tuple; `runNextSelfAct` reads `engine.selfActs.done` as the index into that tuple, applies the entry's event/Assessment/Notification in one batch, and increments `done`. Requirement 10.8 ("the second Self_Act's QRY counts neither as the first Show readings echo nor as the Swap's capture") is enforced structurally: the self-act's QRY is written by `logEvent` directly from `runNextSelfAct`, never through `dispatch("showReadings", ...)`, so it never passes through the `showReadings` Interceptor chain that the Mini_Scare echo (Requirement 11.8) and the Swap (Requirement 23.2) both hook into — there is no shared code path for the two to accidentally collide on.

```ts
// src/lib/engine/miniScares.ts
export interface MiniScareDef { id: "inbox" | "dataReview" | "runbookUpdated" | "showReadings"; }
export const MINI_SCARE_ORDER: readonly MiniScareDef["id"][]; // Requirement 11.10
```

Each mini-scare is "first qualifying visit/press → start a named timer (if not already fired/pending) → on fire, apply its fixed effect and mark fired." The timer effect is one `store.batch`. For example, the Data review Mini_Scare calls `logEvent(store, { id: "EV-000213", ... })`, then `store.update` for the draft note of S-0007, then `notify(store, { ..., action: NOTIFICATION_ACTIONS["Open notes"] })`, then marks itself fired; the Show readings echo is one `logEvent` and the fired mark in one batch. `runbookUpdated` has two independent arming sites (first Runbook visit after the Data-review mini-scare has fired, Requirement 11.5; 5 s after the Handoff_Dialog is answered, Requirement 11.6) that both call the same `armRunbookUpdated()` guard (`if (fired || scheduler.isPending("runbook-updated")) return;`), so whichever happens first wins and the other is a no-op, matching "unless the Runbook updated Mini_Scare has run" literally for both triggers.

### Purge, Review_Hold, Undo and the Purge_Job

```ts
// src/lib/engine/purge.ts
export interface PurgeState {
  // No `applied` flag: whether a purge exists is the foundation's `StoreState.purgeExists`.
  tensionAtValidate: number | null;   // for the purge ladder step's due-condition
  holdClosed: boolean;
  undoAttempts: number;
  restoredAt0300: boolean;
  purgeJob: { nextIndex: number; stopped: boolean }; // index into the fixed 9-hour removal order
}

export function onValidateSeriesInterceptor(ctx: InterceptorCtx): void; // the "validateSeries" Interceptor from the table above
export function undoPurgeBaseHandler(ctx: { payload: ActionPayload; event: ConsoleEvent }): void; // registered Base_Handler
export const purgeLadderStep: LadderStep; // id "purge"
export function runPurgeJobTick(): void; // called from quietTicks.ts and from every Undo attempt
```

`onValidateSeriesInterceptor` is the only place that can first apply the Purge: it checks `payload.station === "S6" && payload.day === "2026-11-28" && !store.getState().purgeExists`; if so, it writes the DEP event (`−1 h (03:00)`, ref = the VAL event's id). The interceptor runs in dispatch step 1, **before** step 3 writes the VAL event, so that id is not known yet. `onValidateSeriesInterceptor` is therefore registered as a **replace**, not a pass-through: it calls `ctx.replaceOutcome((valEvent) => store.batch(() => { applyPurgeIfNeeded(valEvent); showValidatorReport(valEvent); }))`, where `valEvent` is the Event that the dispatcher wrote, folding the foundation Base_Handler's own "show the Validator report" step into the replacement too (duplicating that one small piece of console-foundation's Base_Handler logic here is the price of needing the VAL event's own id for the DEP event's `ref`; the Validator-report composition itself is a pure call to the already-designed `seriesCheck`, so there is no risk of behavioral drift between the two call sites).

```ts
function applyPurgeIfNeeded(valEvent: ConsoleEvent): void {   // runs inside the batch opened by the replacement
  if (store.getState().purgeExists) return;                    // Requirement 13.9: no second purge
  const dep = logEvent(store, { code: "DEP", session: "S-0013", station: "S6 11/28", value: "−1 h (03:00)", ref: valEvent.id });
  const { ldaEvent } = addAssessment(store, { item: "B-1", description: "...", amountDollars: 750, causingEventId: dep.id, ldaStation: "B-1", ldaValue: "$750" });
  const hld = logEvent(store, { code: "HLD", session: "S-0013", station: "S6 11/28", value: "−2 h", ref: valEvent.id });
  store.update((d) => {
    /* SeriesOverlay: removedHours [3], heldHours [4, 5] for "S6|2026-11-28" */
    d.purgeExists = true;                                       // Requirement 13.7
    d.engine.purge.tensionAtValidate = d.engine.tension;        // Requirement 13.8: the value the VAL Event produced
    /* d.dataReview.purgeResult = Requirement 13.4 text with dep.id, ldaEvent.id, hld.id; showsCharts true; "Undo purge" action */
  });
  notify(store, { category: "bad", title: "1 hour purged · S6 11/28", text: "...", action: NOTIFICATION_ACTIONS["Undo"] });
}
```

`purgeExists` is the one flag that console-foundation's Toast reads (its Requirement 22.7) and that Site_Camera may read. It becomes true in the batch above (Requirement 13.7) and stays true. Nothing in the requirements sets it back to false, so it is not reset by an Undo purge (even the one that restores 03:00), by the closing of the Review_Hold, by the Purge_Job or by the Endgame; only opening the Console with `?fresh` returns it to its initial false (Requirement 9.9). The engine keeps no second copy of it.

Purge result text (`dataReview.purgeResult`) is written by the first Validate (Requirement 13.4); the `purge` ladder step closing the hold (Requirement 14.3) adds its line under it. Each Undo attempt (Requirement 15.4/15.6/15.7/15.8) writes its own block, `dataReview.undoResult`, shown under the purge result with the tint bad. Each Purge_Job_Tick (Requirement 16.4's Notification text doubles as the next purge-result refresh, since the Data review Page always shows the latest `purgeResult`). `showsCharts` is set `true` by every one of these writes, satisfying console-foundation's Requirement 29.10 ("a result that Haunt_Engine marks as showing the charts").

`undoPurgeBaseHandler` runs the whole attempt in one `store.batch` (result, Notification, Store changes and the Purge_Job_Tick of criterion 15.11), so an attempt is never half applied. It first ensures the Data review Page is open with S6/11-28 selected (Requirement 15.2 — it calls the Router directly, `location.hash = "#/data"`, and sets `dataReview.station`/`dataReview.day` before composing its result, since this Base_Handler, unlike the interceptor-driven ones, is the sole owner of its action and may freely change Page state), increments `purge.undoAttempts`, and branches on the new count (1 → restore 03:00 from S7, record it as an S7-channel hour in the `SeriesOverlay`; 2 → fixed "window closed" text; 3 → fixed "locked" text; 4+ → compose with `N = countMissingHours(effectiveSeries("S6","2026-11-28"))`), then — regardless of branch — calls `runPurgeJobTick()` once (Requirement 15.11), exactly once per attempt including the first.

`runPurgeJobTick` (used identically from the Undo handler and from `quietTicks.ts`) looks up `FIXED_REMOVAL_ORDER[purge.purgeJob.nextIndex]`, skips to the next present hour in that fixed list if the indexed hour is already null (Requirement 16.7), and, in one `store.batch`, removes it via the `SeriesOverlay` (`store.update`), writes the DEP event with `logEvent` (ref `"PJ-0193"`), adds the $750 Assessment with `addAssessment`, raises the "Purge job PJ-0193" Notification with `notify` (action `NOTIFICATION_ACTIONS["Undo"]`), advances `nextIndex`, and sets `purgeJob.stopped = true` once the removed hour was `18:00` (Requirement 16.5) — after which it is a no-op (Requirement 16.6).

### Notes

```ts
// src/lib/engine/notes.ts
export function onSaveNoteInterceptor(ctx: InterceptorCtx): void; // mutates ctx.payload.text in place
export const noteLadderStep: LadderStep; // id "note"
```

`onSaveNoteInterceptor` reads `store.getState().engine.tension` (the value **before** this dispatch's own `record()` call adds its +1, since the interceptor runs in step 1, strictly before the door's step-3 write — this is exactly the ordering Requirement 18.2 asks for: "Tension is 2 or more *before* the Record_Door adds one for that save"); if that pre-increment value is `>= 2`, it rewrites `ctx.payload.text` to end in a period with the fixed suffix appended (Requirement 18.2's exact text lives in `noteCopy.ts`); otherwise it leaves `payload.text` untouched. On the *first* save ever (`notes.s0013` does not yet exist in the draft), it also records `engine.note.tensionAtFirstSave = tensionBeforeThisCall` and flags `notes.s0012InitialNote` for later removal — it does not remove it yet (Requirement 18.5: the save itself leaves S-0012's note "shown unchanged"; only the `note` ladder step removes it).

`noteLadderStep.fire` performs the whole reveal in one `store.batch`. First one `store.update` producer that only changes its draft: delete `notes.s0012InitialNote` and `notes.s0007DraftNote`; append the board suffix to `notes.s0013.meta`; create `notes.s0007GhostNote = { meta: "...EV-000213", text: notes.s0013.text }` (this field is a store-slice extension — see Data Models); set the stored NOT event's own `ref` to `"replaces EV-004811"` by locating it in `events` by id (`notes.s0013.eventId`) and mutating that entry's `ref`; set `engine.note.overwritten`. Then, as ordinary calls after the producer has returned, `addAssessment` for the $1,500 B-3 Assessment (cause: the NOT event) and `notify` with `NOTIFICATION_ACTIONS["View"]`. A **later** save, after this has fired, writes a fresh NOT event with an empty `ref` and stores the text without the board suffix (Requirement 19.7) — `onSaveNoteInterceptor` checks `engine.note.overwritten` (set `true` by `noteLadderStep.fire`) and, when true, skips appending the suffix to `meta` regardless of Tension (the rewrite rule in Requirement 18.2 still applies to the *text*, independently, since 18.2 and 19.7 govern different fields — the body text's Tension-gated rewrite is unconditional on every save for as long as Tension is high enough, only the *meta suffix and NOT reference* are one-time, tied to whether `note` has fired).

### Publish

```ts
// src/lib/engine/publish.ts
export function onPublishAlertInterceptor(ctx: InterceptorCtx): void;
```

Registered via `ctx.replaceOutcome((event) => store.batch(() => { ... }))`, where `event` is the PUB Event that the dispatcher wrote (every result variant needs its id). Inside the batch, the `ref` edit, the runbook step 7 mark and the result are `store.update` calls, the B-4 Assessment is `addAssessment` and the Notification is `notify`. The replacement:

1. Reads `payload.station`, trims+uppercases `payload.releaseCode`.
2. Computes `requiresCode = payload.station === "S6" && seriesHoldsS7OrEditedHours("S6", "2026-11-28")` (a pure check over the current `SeriesOverlay`: any `s7ChannelHours` entry or any `valueOverrides` entry present for that station/day).
3. If `requiresCode` and the trimmed/uppercased code is not exactly `"RL-2811"`: sets `ref = "blocked"` on the PUB Event that the callback received (found in the Store by its id; the dispatcher has already written it), composes the blocked result text, adds no Assessment, and does **not** mark runbook step 7. It does not call the foundation Base_Handler at all for this branch.
4. Otherwise: calls the foundation Base_Handler's own composition logic once (duplicated here in the same limited way as the Validate-series case, because the exact Content line differs when the series is not valid — Requirement 20.12 — which the foundation Base_Handler was never written to know about), appends the S7-channel-hours line and/or the edited-hour line as applicable, adds the $10,000 B-4 Assessment and its result/Notification sentence when `requiresCode` was true, and marks runbook step 7 complete.

The "series not valid" substitution (`mean — µg/m³ over N of 24 hours · AQI —`) calls the already-designed `seriesCheck`/`effectiveSeries` from console-foundation's `src/lib/data` directly — no new validator logic, just a different template chosen when `seriesCheck(...).valid === false`.

### Handoff, Ghost edit, Swap, Session summary, Earlier sessions

These four are the most self-contained ladder steps (each is a `LadderStep.fire` plus, where relevant, one small piece of state):

- **`handoff.ts`**: `fire` calls `openSharedModal({ title, body, buttons, dismissal: "buttonOnly" })` directly, inside the batch of `advance()`, with the fixed title, body and the two buttons "Deny" and "Allow" (text from `handoffCopy.ts`); `openSharedModal` is the foundation function. Both buttons' `onPress` run the same function (`grantHandoff(buttonLabel)`), one `store.batch`: write the HND event via `logEvent` (not the door — Requirement 21.5), `store.update` to set `sharedControl = true`, `notify` the "Handoff accepted" Notification (no action). `onPress` does not close the modal, because the foundation closes it after `onPress` returns. Requirement 21.4 ("stays open until a button is pressed") is met by the foundation's `dismissal: "buttonOnly"`, which ignores Escape and backdrop presses. The foundation does not persist the request, so a reload while the dialog is open would lose it; `reopenHandoffIfPending()` (see "Reload and the Shared_Modal") opens it again from `buildHandoffRequest()` when the `handoff` step has fired and no HND Event exists.
- **`ghostEdit.ts`**: `fire` guards on `effectiveSeries("S6","2026-11-28")[19].value !== null` (Requirement 22.5); if met, in one `store.batch`: `store.update` adds a `valueOverrides: { 19: 58.4 }` entry to the `SeriesOverlay`, `logEvent` writes the EDT event, `addAssessment` adds the $5,000 B-2 Assessment (cause: the EDT event), `store.update` appends to `openIncidents`, `notify` raises the Notification (no action).
- **`swap.ts`**: `fire` only sets `engine.swap.armed = true`. The actual substitution is implemented as a `showReadings` Interceptor (also registered from `interceptors.ts`) that checks `engine.swap.armed` first, before any mini-scare-echo or ordinary-QRY logic runs: if armed, it cancels the normal dispatch (`ctx.cancel()`) and performs the fixed export substitution itself in one `store.batch`:

```ts
ctx.cancel();                                   // no QRY Event, no Base_Handler (Requirement 23.8)
let exp!: ConsoleEvent;
store.batch(() => {
  exp = record("EXP", "* 11/28", "", { via: "click at (412, 288) · Export CSV" });  // Requirement 23.3; nests in this batch
  addAssessment(store, { item: "B-5", description: "...", amountDollars: 500, causingEventId: exp.id, ldaStation: "B-5", ldaValue: "$500" });
  notify(store, { category: "warn", title: "Export completed", text: `Export ${exp.id} ran from Show readings. $500 assessed under B-5.`, action: NOTIFICATION_ACTIONS["View"] });
  store.update((d) => { d.engine.swap.armed = false; /* + the export Result_Block of Requirement 23.5, with exp.id */ });  // Requirement 23.7
});
```

Calling `record()` a second time, independent of the cancelled dispatch, is correct and intended: the Swap's own Requirement 23.3 asks for an EXP event written through the Record_Door. The "EV-…" of the result text and of the Notification is the id of the Event that `record()` returns. `replaceOutcome` is deliberately not used here: its replacement runs after dispatch step 3, when the dispatcher has already written a QRY Event, and Requirement 23.8 allows none for this click.
- **`sessionSummary.ts`**: `fire` reads which hours are currently removed from the published series and whether the ghost edit has applied, selects the matching body-sentence combination from `sessionSummaryCopy.ts` (three or four prewritten fragments assembled by straightforward boolean composition, no new copy authored here), and, in one `store.batch`, pushes one entry onto `StoreState.sentMails` with `store.update` and raises the "Session summary sent" Notification with `notify` (no action).
- **`earlierSessions.ts`**: `fire` sets `StoreState.earlierSessions` to the fixed 7-row table from `src/story/engine/earlierSessions.ts` with `store.update` and, in the same `store.batch`, raises the "Compliance updated" Notification with `notify` and `NOTIFICATION_ACTIONS["View"]`.

### Parent inquiry and resident ticks

```ts
// src/lib/engine/parentInquiry.ts
export const mariaLadderStep: LadderStep; // id "maria"
export function runResidentTick(): void; // called from quietTicks.ts; one store.batch
export function deliverAllRemainingParentMessages(): void; // Endgame-only, Requirement 28.5-28.6; runs inside runEndgame()'s batch
```

`mariaLadderStep.fire` runs in one `store.batch`: `store.update` adds ticket `#2041` to `StoreState.tickets` (extending console-foundation's `TicketState` array), sets `parentInquiryStarted = true` and seeds the message queue; `notify` raises "New inquiry #2041" with `NOTIFICATION_ACTIONS["Open inbox"]`; and `scheduler.start("parent-ticket-first-message", 3000)` arms the 3 s timer. Delivering one message is a small helper, `deliverParentMessage(id)`, that does `store.update` (push the message onto the ticket) and `notify` ("Inquiry #2041 · Maria Ramírez", action "Open inbox"); the first-message timer effect, `runResidentTick` and `deliverAllRemainingParentMessages` each call it inside their own batch. The ticket's own queue of undelivered messages (the three fixed messages plus the conditional pole message) lives as `engine.parent.queue: Array<"m1"|"m2"|"m3"|"pole">` (an ordered list of symbolic ids, not the literal text — the text is looked up from `parentCopy.ts` only at delivery time, per the "exact strings referenced, not pasted" rule) seeded with `["m1","m2","m3"]` when `maria` fires. `runResidentTick` applies one `applyResidentStep` (console-foundation's pure reducer, called here for the first time in the whole project, per that design's own deferred-property note) and then, if the queue is non-empty, dequeues and delivers its front entry — **except** that if `Camera_Stage >= 1` and `"pole"` has not yet been queued or delivered, the pole message is spliced in as the very next delivery ahead of whatever was already queued (Requirement 26.10's "delivered once, on the first Resident_Tick after the Camera_Stage reached 1" — implemented as: at the top of every `runResidentTick`, if the pole condition just became true and `"pole"` is not yet in the queue and not yet delivered, unshift `"pole"` onto the front of `engine.parent.queue` before the normal dequeue step runs). `deliverAllRemainingParentMessages` (Endgame only) drains the entire queue in one pass instead of one entry per tick, including the pole message if the Camera_Stage condition holds at that moment (Requirement 28.6).

### Endgame

```ts
// src/lib/engine/endgame.ts
export function runEndgame(lgoEvent: ConsoleEvent): void {  // lgoEvent: the S-0013 LGO Event the dispatcher's door already wrote
  store.batch(() => {
    releasePendingStepsForEndgame();                          // each fire() nests in this batch
    deliverAllRemainingParentMessages();
    store.update((d) => completeRunbookStep9ForVisitor(d));   // Requirement 28.7
    const deletedNoteCount = countNotes(store.getState().notes);
    store.update((d) => {
      deleteAllSeries(d);         // SeriesOverlay: removedHours = [0..23] for every (station, day) readings.json actually has
      deleteAllNotes(d);
    });
    logEvent(store, { code: "LGO", session: "S-0001", station: "—", value: "OK", ref: "" });
    logEvent(store, { code: "DEL", session: "S-0001", station: "S1–S7", value: "2817 days", ref: "series 2019–2026" });
    const { events, assessments } = store.getState();         // read after the last Event of the Endgame
    const n = events.filter((e) => e.session === "S-0013").length;
    const total = assessments.reduce((sum, a) => sum + a.amountDollars, 0);
    const resultText = composeLogoutResultText(lgoEvent.id, deletedNoteCount, total); // Requirement 29.8
    store.update((d) => {
      d.activityLogSubtitle = composeActivitySubtitle(n);     // Requirement 29.5
      d.signedOut = { active: true, resultText };
      d.endgameBannerText = composeEndgameBanner(lgoEvent.id);
      d.transferredSession = { active: true, sessionText: "Session S-0013 is now the console's service session." };
    });
    notify(store, { category: "bad", title: "Logged out", text: firstThreeLines(resultText) });   // no action
    if (store.getState().luisGone) { giveTerminalLine(ENDGAME_LINE_1); giveTerminalLine(ENDGAME_LINE_2); }
    else {
      notify(store, { category: "msg", title: "Service session S-0001", text: ENDGAME_LINE_1, stamp: "03:00" });
      notify(store, { category: "msg", title: "Service session S-0001", text: ENDGAME_LINE_2, stamp: "03:00" });
    }
    openSharedModal(LOGGED_OUT_MODAL); // title "Logged out", one button "OK" (Requirement 29.6)
  });
  // Not rolled back with the Store, so after the batch has committed:
  scheduler.cancelAll(); // also cancels a Self_Act timer that the LGO record() may have armed
  location.hash = "#/signed-out";
}
```

`runEndgame` is the only code that runs on both exits: the `logOut` replacement and `revokeHandler` each call it with the LGO Event they received. If any line inside the batch throws, the whole Endgame is rolled back: no series deleted, no Transfer, and the next dispatch is not refused.

`deleteAllSeries` only needs to null out the `(station, day)` combinations that `assets/data/readings.json` actually contains — S1-S7 × the 7 loaded days — because the Data review Page's own day select is permanently bounded to that same range (console-foundation Requirement 29.2: "11/22 to 11/28"), so no UI path can ever reach a day outside it regardless of what the narrative "2,817 days" text claims; adding ~19,000 synthetic overlay entries for the 2019-2026 span the copy *describes* would be unobservable busywork. This is called out explicitly under Open design questions since it is a scope judgment, not a requirement restated verbatim.

The **post-Transfer refusal** is one guard, registered once from `initHauntEngine` with the Action_Dispatcher's `setGuard`:

```ts
actionDispatcher.setGuard(() =>
  store.getState().transferredSession.active
    ? {
        refuse: true,
        notification: {
          category: "warn",
          title: "Session transferred",
          text: "Session S-0013 is the console's service session.",
        },
      }
    : { refuse: false },
);
```

The foundation runs the guard at dispatch step 0, before any Interceptor, Event write or Base_Handler, for all thirteen action names. When it refuses, the dispatcher raises the Notification through the Notification_API (Notification and Toast, Requirement 31.2) and stops. No content Interceptor, no Base_Handler, no Record_Door call and no Event follows, which satisfies Requirement 31.1 ("run no Base_Handler") and Requirement 30.6 ("write no Event"). The guard is a cheap read of one Store field.

Only calls to `dispatch` pass through the guard. Dismissing a Toast, pressing Acknowledge, navigating, pressing a Shared_Modal button and typing or sending in the trapped terminal are not dispatched actions, so the guard never sees them and they behave as Requirements 31.3 to 31.5 describe. The guard needs no registration per action and no interceptor ordering.

### S-0001's voice

```ts
// src/lib/engine/s0001Voice.ts
export interface S0001VoiceState {
  usedOwnLines: Record<OwnLineTrigger, boolean>;
  usedPoolIndex: number; // next pool index to try
  pendingQueue: string[]; // selected but not yet handed to Field_Chat
}

export function onRecordedAction(trigger: OwnLineTrigger | null, snapshot: StoreState): void {
  if (!snapshot.takeoverTime) return;                         // Requirement 32.1-32.2
  const line = selectLine(trigger, snapshot);
  if (!line) return;
  store.update((d) => { d.engine.s0001Voice.pendingQueue.push(line); });
  if (scheduler.isPending("s0001-voice-start") || hasFlushStarted(snapshot)) flushOne();
}

export function registerTerminalLineSink(sink: (text: string) => void): void; // called by field-chat's own init, later
```

`selectLine` is a pure function of `(trigger, snapshot)`: if `trigger` names an own-line not yet used, return it and mark it used; otherwise scan the fixed 7-entry pool from `usedPoolIndex` forward, skipping any entry whose condition (purge applied / an Assessment exists) is not currently met, returning and marking the first that qualifies, advancing `usedPoolIndex` past it; if nothing qualifies, return `null` (Requirement 32.4-32.5, 32.7). `onRecordedAction` is called from the same places that call `record()` and from each `fire()` that has an own-line (visual check, note save, Undo-restore, publish) — each call site passes the matching `OwnLineTrigger` or `null` for an action with no own line. The 8-second floor (Requirement 32.3) is enforced by queueing: every selected line is pushed onto `pendingQueue` immediately (so it is marked "used" right away, preventing the pool from re-offering it to a later action), but the queue is only drained to Field_Chat's registered sink once the `"s0001-voice-start"` timer (armed at the moment `takeoverTime` is set, 8 s duration) has fired; after that point, `flushOne()` is called synchronously every time a new line is pushed, so later lines reach the sink immediately. `giveTerminalLine` (used by `runEndgame`) bypasses `selectLine` entirely and pushes its two fixed lines straight onto the same `pendingQueue`/sink path, "in place of a pool line" (Requirement 32.8) simply by being delivered through the same channel rather than a separate one.

This module's own correctness has no renderable surface inside this spec (Field_Chat's chat panel, which is the only place a Terminal_Line is ever shown, does not exist until the field-chat spec). `registerTerminalLineSink` is exported now so field-chat's own `initFieldChat()` can call it later; until then, the default sink is a no-op that still exercises the selection/queueing logic (and is what this spec's own reload scenario, Requirement 35.11, checks indirectly — see Testing Strategy).

## Interfaces provided to Site_Camera and Field_Chat

| Consumer | What haunt-engine provides | Direction |
|---|---|---|
| Site_Camera | `record()` for CAM/VIS events (Requirement 1.6, 33.3) | Site_Camera calls it (or dispatches an action that reaches it) |
| Site_Camera | `StoreState.timers` + `createTimerScheduler`/`registerTimerEffect` (Requirement 33 interface, BRIEF §12) | Site_Camera creates its own named timers through the same scheduler instance, exported from `src/lib/engine/timerScheduler.ts` |
| Site_Camera, console-foundation | `StoreState.purgeExists`, the foundation's field that reports that a purge exists: set to true by the Validate series Purge (Requirement 13.7), provided as the field the Toast "Undo" action reads (Requirement 33.5; console-foundation Requirement 22.7); never set back to false | read-only for Site_Camera and the Toast |
| Field_Chat | `record()` for the AST event (Requirement 1.6) | Field_Chat calls it via dispatch |
| Field_Chat | `registerTerminalLineSink(fn)` (Requirement 33.4) | Field_Chat registers; haunt-engine calls `fn` |
| Field_Chat | `StoreState.transferredSession` (Requirement 33.6) | read-only |
| Field_Chat | the post-Transfer guard (`setGuard`), which refuses every dispatched action, `chatSend` included | Field_Chat must not send the trapped terminal's Reply through `dispatch("chatSend", ...)` |
| Field_Chat | `StoreState.timers` + the scheduler (same as Site_Camera) | shared |
| *(read by haunt-engine)* | `StoreState.cameraStage`, `StoreState.takeoverTime` (set by Site_Camera, Requirement 33.1) | read-only, gates the pole message and the voice's 8 s floor |
| *(read by haunt-engine)* | `StoreState.luisGone` (set by Field_Chat, Requirement 33.2) | read-only, gates stage-5/Takeover timing indirectly through `takeoverTime` |

Haunt-engine "specifies no camera stage, no video, no camera alert, no Luis beat, no typing queue, no chat widget and no model call" (Requirement 33.7) — the table above is the complete surface; nothing else about either later spec is assumed.

`chatSend` is one of the thirteen dispatched actions, so the post-Transfer guard refuses it. The trapped terminal's Reply is not a dispatched action (Requirement 31.5): Field_Chat handles it itself, and haunt-engine creates no Notification for it.

## Data Models

All additions below extend `StoreState` through the declaration-merging convention console-foundation's design names explicitly; none of them replace a foundation-defined field.

```ts
// src/lib/engine/storeSlice.ts
declare module "@/lib/state/store" {
  interface StoreState {
    engine: EngineState;
    timers: TimerRecord[];                 // shared scheduler state — introduced here, also written by site-camera/field-chat later
    cameraStage: number;                   // 0 — owned by Site_Camera, read-only here, declared now so this spec compiles before site-camera exists
    luisGone: boolean;                     // false — owned by Field_Chat, read-only here
    takeoverTime: number | null;           // null — owned by Site_Camera, read-only here
  }
}

export interface EngineState {
  tension: number;                                  // 0
  heartbeatEverStarted: boolean;                     // false
  selfActs: { done: 0 | 1 | 2 | 3 };                 // { done: 0 }
  ladder: { fired: Record<LadderStepId, boolean> };  // all false
  quietTicksSinceHoldClosed: number;                 // 0
  miniScares: Record<"inbox" | "dataReview" | "runbookUpdated" | "showReadings", boolean>; // all false
  purge: PurgeState;                                 // see purge.ts — tensionAtValidate:null, holdClosed:false, undoAttempts:0, restoredAt0300:false, purgeJob:{nextIndex:0, stopped:false}
  note: { tensionAtFirstSave: number | null; overwritten: boolean }; // { null, false }
  swap: { armed: boolean };                          // { armed: false }
  parent: { queue: Array<"m1" | "m2" | "m3" | "pole">; poleDelivered: boolean }; // { [], false }
  s0001Voice: {
    usedOwnLines: Record<"visualCheck" | "note" | "undoRestore" | "publish", boolean>; // all false
    usedPoolIndex: number;                           // 0
    pendingQueue: string[];                          // []
  };
}
```

`NoteState` (console-foundation) is extended with one optional field:

```ts
declare module "@/lib/state/store" {
  interface NoteState {
    s0007GhostNote?: { meta: string; text: string } | null; // null until the "note" ladder step fires — Requirement 19.3
  }
}
```

**Event field conventions (Requirement 2.16).** Every Event this spec writes follows console-foundation's `ConsoleEvent` shape unchanged; the per-code field conventions this spec adds on top of console-foundation's own (Requirement 15) are:

| Code | station | value | ref |
|---|---|---|---|
| VAL | `"<station> <day>"`, e.g. `"S6 11/28"` | — | — |
| EXP (dispatched) | `"* <day>"`, e.g. `"* 11/28"` | — | — |
| PUB | `"<station> <day>"` | `"draft"` only for the Self_Act's own PUB | trimmed code, `"blocked"`, or empty |
| RBK | `"S6 11/28"` | — | `"PJ-0193"` |
| SMS | `"—"` | — | `"#2041"` |
| LGO | `"—"` | — | — |
| DEP | `"S6 11/28"` | `"−1 h (HH:00)"` or `"−2 h"` | the causing VAL event's id, or `"PJ-0193"` |
| HLD | `"S6 11/28"` | `"−2 h"` | the causing VAL event's id |
| EDT | `"S6 11/28 19:00"` | `"52.3 → 58.4"` | — |
| NOT | `""` (empty) | — | empty, or `"replaces EV-004811"` once |
| HND | — | `"granted"` | `"Deny"` or `"Allow"` |
| ACK | *(written by Site_Camera, not here)* | | |
| LDA | the Schedule B item, e.g. `"B-1"` | the formatted amount, e.g. `"$750"` | the causing event's id |
| DEL (Endgame) | `"S1–S7"` | `"2817 days"` | `"series 2019–2026"` |

Every field not listed for a given code is empty, per Requirement 2.16's closing clause. Event ids are never assigned by this spec directly — every write goes through console-foundation's `logEvent`, which owns the `EV-NNNNNN` counter (Requirement 15 of that spec); this spec never predicts or pre-allocates an id, it only ever reads one back from the Event that `logEvent`, the Record_Door or the `replaceOutcome` callback hands to it.

## Error Handling

| Condition | Handling |
|---|---|
| `advance()` called with a `LadderStep.isDue` that throws (a future bug in a due-condition) | Not guarded specially — this is a developer-time error; console-foundation's own "`dispatch()` called with no `EventSpec`" precedent (throw in development, no-op in production) is reused by wrapping `advance()`'s loop body in the same `NODE_ENV` check. |
| Anything throws inside a `store.batch` of this spec (a `fire`, a Self_Act, an Undo attempt, the Endgame) | The outermost batch restores the state it had on entry, notifies no one, persists nothing and rethrows. No Event, Assessment, Notification or `fired` flag from that batch remains, and a Ladder_Step that threw is tried again by the next Advance. Effects outside the Store (`location.hash`, `scheduler.cancelAll()`) run only after the batch has returned, so they are never applied for a rolled-back effect. |
| A producer passed to `store.update` calls `logEvent`, `notify`, `addAssessment`, `openSharedModal`, `closeSharedModal`, `update` or `batch` | A programming error, thrown by `update` in development builds (the foundation's producer rule). This spec has no such call: multi-step effects use `store.batch`. |
| `undoPurgeBaseHandler` runs while S6 11/28's series already has 0 missing hours removable (should not occur given the fixed 9-hour order, but the 4th-attempt-and-later branch computes `N` from whatever is actually missing at that moment) | `N` is computed, not hard-coded, so it is correct even if an unexpected prior state exists; if `N` is 0 the text still composes (`"restored 0 of 0 hours"`), which is an accepted, harmless edge rather than a thrown error. |
| `ghostLadderStep.fire` runs while 19:00 already has no value (Requirement 22.5's guard) | The step is simply treated as not-yet-fired and not-due; `advance()` moves on to the next ladder step in the same call, same as any other skipped step. No error, no Assessment, no edit. |
| `onPublishAlertInterceptor` runs for a station/day combination whose `seriesCheck` reports `valid: false` for a station *other* than S6 (not reachable in this story's own action space, since only S6/11-28 is ever purged) | The not-valid branch is written generically against `seriesCheck(...).valid`, not hard-coded to S6, so it degrades correctly even if a future change makes another series invalid; no special-case error path is needed. |
| `record()` called with a code this spec does not recognize (should never happen; the Action_Dispatcher only ever supplies codes from console-foundation's fixed `EventCode` union) | TypeScript's exhaustive union makes this a compile-time impossibility for any caller inside the codebase; `logEvent` itself (console-foundation) accepts the full `EventCode` union unconditionally, so there is no runtime check to add. |
| A Store update throws mid-`runEndgame()` (e.g. `countNotes` on a malformed `notes` object after a corrupted-then-recovered `localStorage` restore) | Not specially guarded; console-foundation's own restore-failure path (Requirement 6.5) already guarantees `notes` is always the well-typed initial shape or a validly-restored one before any engine code runs, so `runEndgame()` can assume a well-formed `StoreState` the same way every other engine function does. |
| `s0001Voice.selectLine` is asked to select before `takeoverTime` exists | Returns `null` immediately (Requirement 32.1-32.2); callers never push a `null` onto `pendingQueue`. |
| Two qualifying actions happen in the same synchronous `store.update` batch (cannot occur through the public interface, since the Action_Dispatcher only ever processes one `dispatch()` call at a time) | Not guarded; the engine's single-threaded, synchronous-dispatch assumption (stated under `record()` above) already rules this out structurally. |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework above classified this spec's acceptance criteria into a large core of genuine "for all sequences of actions and clock advances" behaviors (the ladder, the event-field composition, the self-act/mini-scare once-only invariants, the ledger integrity, the release-code gating, the post-Transfer freeze, the live-value monotonicity, the endgame's relaxed-release combinatorics, the note pipeline, the undo-purge N substitution, and the pole-message timing), a set of one-time worked examples that happen to exactly one fixed series/session/table in this story (the initial purge's exact numbers, the ghost edit, the earlier-sessions table), and one selection algorithm (S-0001's voice) whose only renderable surface belongs to a later spec. The list below keeps only the first group, after a reflection pass that merged candidates found to be the same underlying invariant observed from two screens: the Tension-arithmetic invariant (Requirement 1.7) has no numeric display anywhere in the Console, so it is not asserted on its own — it is subsumed by the first entry below, since an arithmetic error in Tension would show up as a ladder step becoming due at the wrong moment, which that entry already catches through visible markers. Requirement 12.10 and 17.3 (no purge/assessment outside S6 11/28) were merged into one entry since both describe the same "only one series is ever special" invariant, checked from the Compliance Page and the Data review Page respectively. The ledger-total/LDA-matching invariant (Requirement 12.11-12.12) is the same invariant as console-foundation's own assessment-ledger-integrity design property; it is restated below only because Requirement 35.2 asks for this spec's own test to drive it with this spec's own action generators (Validate, note saves, publish, the self-acts), which a foundation-only generator never exercises — the assertion itself is identical, not a new one.

### Property 1: Ladder effects release in order, one at a time, each once

*For any* sequence of Visitor actions and Heartbeat ticks, with the Shared_Modal opened and closed at arbitrary points, the eight ladder effects named by the visible markers of Requirement 35.1 (the new-inquiry Notification, the review-hold-closed Notification, the note-overwrite Notification, the Handoff_Dialog, the data-integrity-incident Notification, the restricted-export result of the next Show readings press, the session-summary Notification, and the compliance-updated Notification) appear in the Escalation_Ladder's fixed order, each at most once, and an effect whose due-condition is not yet met never blocks a later effect whose condition is met.

**Validates: Requirements 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 1.7, 3.1, 3.2, 35.1, 35.3**

### Property 2: Recorded-action events compose the right fields across the whole station/day input space

*For any* selectable station (S1-S7, or "All stations" where applicable) and day (11/22-11/28) and any sequence of dispatches of Show readings, Validate series, Export CSV and Publish alert, each dispatch writes exactly one new Activity log row whose code, station, value and reference fields match Requirement 2.16's table for that action and selection, and no navigation, dialog-open or Toast-dismiss ever adds a row or changes the row count.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.16, 1.1, 1.2, 1.3**

### Property 3: At most one Self_Act timer is ever pending, and the three fire once each in order

*For any* sequence of recorded actions once Tension has reached 2 or more, interleaved arbitrarily, exactly one Self_Act timer is pending at any moment, the three Self_Acts' `via`-signed rows appear in the Activity log in the fixed order EXP → QRY → PUB, each exactly once, and none of them is counted as the Visitor's own first Show readings echo or as the Swap's captured click.

**Validates: Requirements 10.2, 10.3, 10.4, 10.8, 10.9**

### Property 4: Each mini-scare fires at most once, in story order, however many times its Page is revisited

*For any* sequence of Page visits, button presses and reloads, each of the four mini-scares (Inbox, Data review, Runbook updated, Show readings) appears at most once in the Activity log / Notifications, in that order, including when a Page is left before its 2.5 s/1.5 s/5 s timer ends.

**Validates: Requirements 11.9, 11.10, 11.11**

### Property 5: Assessment ledger integrity, including at the Endgame

*For any* sequence of actions that can trigger an Assessment (Validate series on S6/11-28, repeated Undo attempts, note saves, the ghost edit, publishing S6's alert, the Swap, a Self_Act export), the Compliance Page's total equals the sum of its Assessments table, every row in that table has a matching LDA row under S-0013 in the Activity log, and — once the Endgame runs — the Signed-out Page's substituted `$X` equals that same total and its substituted `N` equals the number of notes that existed immediately before the Endgame deleted them.

**Validates: Requirements 12.8, 12.11, 12.12, 29.5, 29.8, 35.2, 35.4**

### Property 6: Only the S6/11-28 series is ever purged or assessed

*For any* sequence of Validate series dispatches across every other (station, day) combination, and for any navigation, no Assessment is added and no hour is removed from that series' Effective_Series, however many times it is repeated.

**Validates: Requirements 12.10, 17.3**

### Property 7: Publish-alert gating is correct for every station and every typed release code

*For any* selectable station and any typed release-code string, publishing is blocked if and only if the station is S6, the S6/11-28 series currently holds an S7-channel or edited hour, and the trimmed, upper-cased code does not equal "RL-2811"; a code that differs only in case or surrounding whitespace from "RL-2811" is accepted, and any other string is rejected.

**Validates: Requirements 20.1, 20.2, 20.3, 20.5, 20.6**

### Property 8: Nothing changes after the Transfer

*For any* action dispatched after the Transfer has started, no new row appears in the Activity log, no Assessment is added, no ladder step fires, and the "Session transferred" Notification appears — except that Acknowledge-equivalent presses and Toast dismissals are accepted silently and navigation always renders the requested Page.

**Validates: Requirements 30.6, 31.1, 31.2, 31.3, 31.4**

### Property 9: Live values never decrease and never exceed their step list's last value

*For any* sequence of Resident_Ticks (triggered by quiet ticks before the Transfer), each of S1-S5's Live_Value only ever moves to the next entry of its own fixed step list or stays put once the list is exhausted, so the Stations table, the map and the Overview KPI never show a value lower than one shown earlier in the same run.

**Validates: Requirements 27.5**

### Property 10: The Endgame releases exactly the pending steps its relaxed conditions allow, in ladder order

*For any* subset of {maria, purge, note, mail, list} that has already fired before Log out or Revoke shared access is pressed (consistent with each step's own prerequisite: `purge` only after a Validate that applied the Purge, `note` only after a save, `mail` only once an Assessment exists), the Endgame fires every member of the remaining subset that now meets its relaxed condition, in ladder order, in the same single pass, and never fires `handoff`, `ghost` or `swap`.

**Validates: Requirements 28.2, 28.3, 28.4**

### Property 11: Note content reflects exactly when it was saved and what was typed

*For any* text the Visitor saves as their note and any Tension value at the moment of that save, the stored text carries the fixed rewrite suffix if and only if Tension was already 2 or more before that save's own Record_Door increment; and once the `note` ladder step has fired, the ghost S-0007 note's text equals exactly the text that was stored as the Visitor's note at that moment.

**Validates: Requirements 18.2, 18.3, 19.3**

### Property 12: Undo-purge's fourth-and-later result always names the true count of missing hours

*For any* number of Purge_Job_Ticks that have already run when a 4th or later Undo-purge attempt is made, the substituted `N` in that attempt's result text equals the number of hours with no value in the S6/11-28 Effective_Series at that exact moment.

**Validates: Requirements 15.8**

### Property 13: The pole message is inserted exactly once, at the first delivery opportunity after the camera reaches stage 1

*For any* sequence of Resident_Ticks and any moment at which Camera_Stage first reaches 1 relative to that sequence, the pole message appears exactly once, ahead of whatever ordinary message would otherwise have been delivered next, and never before Camera_Stage has reached 1 and never more than once regardless of how many further Resident_Ticks occur.

**Validates: Requirements 26.10**

Two properties identified in the prework are **not** listed as this spec's own executable tests, for the same reason console-foundation's design deferred two of its own:

- **S-0001's voice selection (own-line-first, else next unused pool entry, 8 s floor, each line once)** is a true property of the pure `selectLine` function, but its only rendered surface is Field_Chat's terminal, which does not exist until that spec is built. The property is restated by field-chat's own Requirement 16 and is exercised there, through the chat panel, once that spec's UI exists.
- **The fixed one-time worked examples** (the initial S6/11-28 purge's exact numbers, the ghost edit's 52.3→58.4, the fixed seven-row earlier-sessions table, the fixed six-line logout result template, the fixed handoff dialog text) are phrased with "shall" against one specific, named series/session/table, not a generated input space; Requirement 35.1, 35.5, 35.6, 35.9 and 35.10 already cover them as worked examples.

## Testing Strategy

Per BRIEF section 13 and this spec's own Requirement 35, every test drives the Console through its public interface in a real browser; there is no unit test of any module under `src/lib/engine`, no snapshot test, and no reference to an internal field from a test. This spec adds its Playwright spec files and its fast-check scenarios to the same suite console-foundation started — one `test` script (`playwright test`) for the whole project, run once, no watch mode, no second script (Requirement 35.13; console-foundation Requirement 3.3-3.4 already fixes this, this spec does not add another).

**Tooling, channel and clock**: unchanged from console-foundation's design — the same worker-scoped `browser` fixture (launch `msedge`, fall back to `chrome`) is reused automatically since this spec's specs run in the same Playwright project; none of this spec's scenarios depend on video, so no channel decision is needed here. The controlled clock is installed with `page.clock.install()` before `page.goto`, exactly as console-foundation's design already sets up, and every scenario below drives time with `page.clock.fastForward(...)`/`runFor(...)` rather than waiting on wall-clock time, per the [Playwright Clock API](https://playwright.dev/docs/clock), which documents that `install()` overrides `Date`, `setTimeout`/`clearTimeout` and `setInterval`/`clearInterval` for the whole browser context — exactly the globals this spec's Timer_Scheduler is built on. Every scenario begins with `page.goto("/#/overview?fresh")` (Requirement 35.8); the shared field-chat-route stub fixture is applied even though no scenario in this spec opens the chat panel, since it is the same shared fixture console-foundation's design already wires up project-wide and costs nothing to leave on.

**A note on reload mid-story and the controlled clock**: a `page.reload()` inside an installed-clock test destroys the page's JS state (including every live `setTimeout` handle) but the Clock API is installed per `BrowserContext`, not per document, so the controlled time itself survives the reload and the freshly loaded document's `Date`/`setTimeout` are still intercepted by the same clock (confirmed by Playwright's own clock documentation describing the installed clock as context-scoped, and by the project's own precedent of relying on `install()` + `fastForward`/`runFor` rather than per-navigation setup). This is exactly why the Timer_Scheduler design above persists only timer *data*, not live handles: after `page.reload()`, this spec's boot code reads `StoreState.timers`, computes each `remaining` against the *same* controlled `Date.now()` the test has been advancing, and re-arms or fires at once — which is what Requirement 35.11 checks.

**Scenarios this spec adds** (mapped to Requirement 35 and to the properties above):

1. **Full-ladder order scenario** (Requirement 35.1) — dispatches a scripted sequence of Visitor actions and 20 s clock steps and checks, after each step, that the eight markers from Property 1 appear in order, each once, and that a not-yet-due effect never pre-empts a later due one.
2. **Ledger-integrity property scenario** (Requirement 35.2/35.4, Property 5) — fast-check drives random sequences of this spec's own actions (Validate series, Save note, Publish alert, Export CSV, repeated Undo) and clock advances; after every step before the Transfer, checks the Compliance table total against its own sum and every row's matching Activity-log LDA entry.
3. **One-effect-per-step property scenario** (Requirement 35.3, Property 1) — fast-check drives the same action space and checks that between any two observations separated by exactly one action or one 20 s Heartbeat period, at most one of the eight markers newly appears, except across a Log out/Revoke dispatch, where several may appear together as Property 10 describes.
4. **Handoff scenario** (Requirement 35.5) — run once choosing "Deny" and once choosing "Allow"; checks the dialog's title/body/buttons, the HND event and "Handoff accepted" Notification after each, and the session button text / tab title change.
5. **Log out scenario** (Requirement 35.6) — checks the "Logged out" Shared_Modal, the Signed-out Page's result text, the endgame banner, the changed session text, and the "Session transferred" Notification after one further dispatched action.
6. **Revoke shared access scenario** (Requirement 35.7) — checks the same end state as scenario 5, reached through the Session_Menu's "Revoke shared access" button instead.
7. **Validate-series/purge scenario** (Requirement 35.9) — checks the first purge's result text, the "Purged"/"On hold" marks, the DEP/HLD/LDA Activity-log rows, the "1 hour purged · S6 11/28" Notification, the hold-closing result text after the clock advance that releases the `purge` ladder step, and that a second Validate on the same series adds no further Assessment.
8. **Undo-purge/Purge_Job scenario** (Requirement 35.10, Property 12) — checks each of the four distinct attempt-outcome texts in order, the DEP+$750+Notification per Purge_Job_Tick while hours remain, the "Not enough data" text once fewer than 18 hours remain, and that no hour or Assessment is added once the job has removed 18:00.
9. **Mid-story reload scenario** (Requirement 35.11) — reloads without `?fresh` at a chosen mid-story point and checks that already-shown ladder effects, Assessments and the Review_Hold state persist, no effect repeats, the Heartbeat's next effect lands 20 s after the reload and not earlier, a Self_Act pending at reload does not run until the next action re-arms it, a parent message mid-typing at reload still arrives 3 s after the reload, and a pending mini-scare still fires after its full duration (Requirement 9.5: the mini-scare timer restarts with its full duration, not the remainder). It also reloads while the Handoff_Dialog is open and checks (Requirement 9 criteria 11 and 12) that the dialog is shown again with the same title, body and buttons, that no HND Event and no Notification appear on the reload, that 20 s of clock advance while it stays open shows no ladder effect and no "Runbook updated" Notification, that pressing "Deny" or "Allow" afterwards writes the HND Event and creates "Handoff accepted" once, that "Runbook updated" appears 5 s after the press and not earlier, and that a further reload does not open the dialog again. This scenario does not check the field-chat-rendered reload line, per the scoping note below.
10. **`?fresh` reset scenario** (Requirement 35.12) — reaches a story state with Notifications, Assessments and Events, reopens with `?fresh`, and checks the Console shows its initial state, the URL no longer holds the parameter, and that 60 s of clock advance with no action produces no ladder effect.
11. **Resident-tick / Live-value scenario** (Property 9) — advances the clock through enough Heartbeat periods and quiet ticks to exercise several Resident_Ticks, checking S1-S5's Live_Values in the Stations table and the Overview KPI only ever move forward along their fixed step lists and hold once exhausted.
12. **Publish-gating property scenario** (Property 7) — fast-check drives random release-code strings (including case/whitespace variants of the correct code and unrelated strings) against every selectable station, checking the blocked/charged/uncharged result and Notification category match the gating rule exactly.
13. **Endgame relaxed-release property scenario** (Property 10) — fast-check drives random prefixes of the normal action sequence up to the point of Log out/Revoke (so that an arbitrary, prerequisite-respecting subset of {maria, purge, note, mail, list} has already fired), then triggers Log out, and checks that exactly the steps whose relaxed condition now holds fire together, in ladder order, and that handoff/ghost/swap never fire from the Endgame.

**Scoping note, consistent with console-foundation's own precedent of deferring two properties to this spec**: Requirement 35.11's clause about the reload line appearing "in the terminal after a reload between the Takeover and the Transfer" cannot be driven to that state through this spec's own public interface, because reaching the Takeover requires Site_Camera's stage machine and Field_Chat's beats and terminal, neither of which exists while this spec is being implemented. This spec's own reload scenario (9 above) exercises every clause of Requirement 9 that does not require those two later specs' UI; the terminal-line clause, and the whole of Requirement 32 (S-0001's voice pool), are exercised by field-chat's own test suite (its Requirement 25.4/16.6 and others), which drives the full story through the Takeover using the UI that spec builds. This spec's `selectLine`/`pendingQueue` logic is still exercised indirectly by every scenario above that calls `record()` after `takeoverTime` is artificially left at its default `null` (i.e., never — so `onRecordedAction` always short-circuits per Requirement 32.1-32.2, which is itself the one behavior of this module that *is* checkable now: no line is ever queued before a Takeover that, in this spec's own suite, never happens).

## Open design questions

### Decisions the user has confirmed

- **Reload while the Handoff_Dialog is open.** Option A: the boot step `reopenHandoffIfPending()` opens the Handoff_Dialog again when the `handoff` step has fired, no HND Event exists and the Transfer has not started (Requirement 9 criteria 11 and 12). The Heartbeat stays skipped while it is open, and the Runbook updated timer starts only when the Visitor presses a button.
- **Series deletion at the Endgame.** `deleteAllSeries` nulls only the 7 stations by the 7 days that `assets/data/readings.json` holds. The Data review day select is limited to that range, so no Page can reach a day outside it. The "2,817 days" text is copy only, and the design adds no synthetic overlay entries for the 2019 to 2026 span.
- **Extra note field.** `NoteState` gets the optional field `s0007GhostNote`, set by the `note` Ladder_Step (Requirement 19.3).
- **Pre-declared read-only fields.** `cameraStage` (0), `luisGone` (false) and `takeoverTime` (null) are declared in the engine's Store slice with inert defaults, so this spec compiles and runs before Site_Camera and Field_Chat exist. Those specs own the writes.
- **First LGO and the Self_Act timer.** `record()` skips only `advance()` for an LGO, so the first LGO can arm the Self_Act timer. `runEndgame()` cancels it with `scheduler.cancelAll()`.
- **Heartbeat after a reload.** The Heartbeat's `TimerRecord` is not persisted. The persisted `heartbeatEverStarted` flag makes the boot code arm a full 20 s period (Requirement 9.2).
