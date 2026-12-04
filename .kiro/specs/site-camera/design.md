# Design Document

## Overview

Site-camera turns the empty `Camera_Slot` of the Stations Page into the S6 site camera CAM-S6-01: the stage machine that drives BRIEF section 7's story (signal coming up on an empty lot, the figure at the pole, the face at the lens, the walk away with the machete, the color reveal), the live feed built from the ten clips and the manifest that camera-media-pipeline will produce, the video analytics list, the visual check, the camera alert, and the Stations table's S6/S7 overrides from stage 5. It is pure logic-plus-rendering on top of the seams console-foundation and haunt-engine already expose: it fills `Camera_Slot`, registers three Base_Handlers with the Action_Dispatcher, writes CAM/VIS Events through the Record_Door and the ACK Event through `logEvent` directly, creates every timer through haunt-engine's Timer_Scheduler, and owns the write side of the Store fields `cameraStage` and `takeoverTime` that haunt-engine pre-declared with inert defaults so the three specs can be built in order.

Site-camera specifies no Luis beat, no typing queue, no chat text and no model call (BRIEF section 8's dialogue belongs to field-chat). It reads two things field-chat will set — the `walk`/`who` Beat_Signals and `Luis_Gone` — through Store fields that this spec itself pre-declares with inert defaults, the same convention haunt-engine used for `cameraStage`/`luisGone`/`takeoverTime`, because site-camera is built before field-chat exists.

Sources: BRIEF.md section 7 (frames/clips/stages — consumed here only as the fixed stage-to-clip table and the manifest contract, never as a build step), the camera-facing parts of sections 4, 8 and 11, sections 10, 12 and 13; `.kiro/specs/site-camera/requirements.md`; `.kiro/specs/console-foundation/design.md` and `.kiro/specs/haunt-engine/design.md` (approved, not modified, reused exactly); `.kiro/specs/field-chat/requirements.md` and `.kiro/specs/camera-media-pipeline/requirements.md` (read for interface shape only).

Four mechanisms this spec needs are provided by the two approved designs and reused as they are:

1. **The Action_Dispatcher's Interceptor/Base_Handler/`replaceOutcome` seam and `setGuard`.** Site-camera registers `EventSpec`+`BaseHandler` for `refreshFrame`, `inletClear`, `reportObstruction` (overwriting console-foundation's placeholder `EventSpec`s), the same way site-camera's own requirements and haunt-engine's design describe for the camera actions. Haunt-engine's single post-Transfer guard already refuses these three action names after the Transfer (haunt-engine design, "The post-Transfer refusal"); site-camera adds no guard of its own.
2. **`record(code, station, ref, options)`**, haunt-engine's Record_Door, for the CAM and VIS Events (Requirement 21.2). The ACK Event bypasses it and calls console-foundation's `logEvent` directly (Requirement 21.3), matching haunt-engine's own event-field table, which already lists ACK as "written by Site_Camera, not here."
3. **The Timer_Scheduler** (`createTimerScheduler`, `registerTimerEffect`, the persisted `StoreState.timers: TimerRecord[]`), exported as one shared instance from `src/lib/engine/timerScheduler.ts` per haunt-engine's design ("Site_Camera creates its own named timers through the same scheduler instance"). Its boot algorithm — compute `remaining = durationMs - (now() - startedAtMs)`, run at once in `startedAtMs` order when `remaining <= 0`, otherwise re-arm for the remainder — is exactly what satisfies this spec's own Requirement 8.3-8.4 without any extra boot code here.
4. **`Store.batch`, `notify`, `addAssessment` (unused here), `openSharedModal`/`closeSharedModal`/`isSharedModalOpen`.** The Camera_Alert is not a `Shared_Modal` instance (it has its own component, per Requirement 16), but it reads `isSharedModalOpen()` to decide whether to take or yield keyboard focus (Requirement 17.2, 17.8), the same function haunt-engine's Heartbeat reads.

One video-playback fact grounds several decisions below and is cited where used: muted, `playsinline` `<video>` elements are always allowed to autoplay in every major browser ([Chrome's autoplay policy](https://developer.chrome.com/blog/autoplay): "Muted autoplay is always allowed"), so no user gesture is ever required to start or resume a Clip_Element; and a `<video>` only pauses when it is removed from the document and *not* reinserted before the next stable state (microtask checkpoint) is reached ([HTML Standard, "media element... removed from a Document"](https://html.spec.whatwg.org/multipage/media.html)) — moving the same element to a new parent synchronously, in one task, therefore never pauses or restarts it, which is the exact technique behind libraries built to keep a `<video>` playing while it moves around a React tree (e.g. [react-reverse-portal](https://github.com/httptoolkit/react-reverse-portal)) and behind Chrome's newer [`moveBefore()`](https://developer.chrome.com/blog/movebefore-api) API, which performs the same atomic move without even a synchronous remove step. Playwright's controlled clock (`page.clock`) overrides `Date`, `setTimeout`/`clearTimeout`, `setInterval`/`clearInterval`, `requestAnimationFrame` and related globals for the whole browsing context, but it has no effect on a `<video>` element's own decode clock ([Playwright Clock docs](https://playwright.dev/docs/clock) list exactly the globals it overrides; media playback is not one of them) — so a Playwright scenario that fast-forwards the Timer_Scheduler's clock will not make a Clip's `ended` event fire any sooner; it is the `"camera-intro-safety"` timer, not the video, that every automated scenario actually relies on to end an intro.

## Architecture

```mermaid
graph TD
    subgraph StationsPage ["Stations Page (console-foundation)"]
        SlotA["#camera-live-slot (Camera_Slot)"]
        SlotB["#camera-below-slot (Camera_Slot)"]
    end

    subgraph Host ["CameraSlotsHost (site-camera, always mounted in the Shell)"]
        PortalA["portal -> SlotA"]
        PortalB["portal -> SlotB"]
    end
    Host -->|useRoute() === #/stations, useLayoutEffect| SlotA
    Host --> SlotB
    PortalA --> LiveTile["Live_Tile\n(LIVE badge, caption, Stage_Glitch)"]
    PortalB --> VAList["Video_Analytics_List"]
    PortalB --> VCheck["Visual_Check\n(+ Visual_Check_Result)"]

    subgraph Dispatch ["Action_Dispatcher (console-foundation)"]
        D["dispatch(refreshFrame | inletClear | reportObstruction)"]
    end
    LiveTile -->|Refresh frame button| D
    VCheck -->|Inlet clear / Report obstruction| D
    D -->|step0 guard: refuses after Transfer, haunt-engine| GUARD
    GUARD -->|allowed| BH["site-camera Base_Handlers"]
    BH --> RD["record() - Record_Door (haunt-engine)"]
    RD --> LOGEVENT["logEvent (console-foundation)"]
    RD --> TENSION["Tension += 1, armSelfAct, advance() (haunt-engine)"]

    subgraph StageMod ["src/lib/camera/stageMachine.ts"]
        SM["moveStageTo(target)\n(pure transition + one Store write)"]
        SIG["Stage_Reached_Signal\n(fires once per real move)"]
        GLITCH["requestGlitch()\n(one-shot, read by Live_Tile)"]
    end
    SM --> SIG
    SM --> GLITCH
    BH -->|visual check: starts the sequence| SM
    SM -->|writes| STORE[("Store: cameraStage,\nstageTimes, feedStarted,\nfirstVisitTime, sequenceStarted,\nsequenceStartTime, cameraAlertOpen,\nstationOverrides, visualCheckResult,\nbeatSignals (pre-declared)")]

    subgraph TS ["Timer_Scheduler (haunt-engine, shared instance)"]
        T1["camera-stage-1 (6s after firstVisitTime)"]
        T2["camera-walk-stage-2 (9s after beatSignals.walk)"]
        T3["camera-who-sequence (12s after beatSignals.who)"]
        T4["camera-stage-4 (5s after sequenceStartTime)"]
        T5["camera-stage-5-earliest (13s after sequenceStartTime)"]
        T6["camera-stage-5-forced (90s after sequenceStartTime)"]
        T7["camera-intro-safety (manifest durationMs + 1.5s, re-armed per intro)"]
        T8["camera-motion-notification (1.5s after a visual-check press)"]
    end
    T1 -->|moveStageTo(1)| SM
    T2 -->|moveStageTo(2)| SM
    T3 -->|startCameraSequence()| SM
    T4 -->|moveStageTo(4)| SM
    T5 -->|tryStage5()| SM
    T6 -->|moveStageTo(5), forced| SM
    T7 -->|endIntroActive()| POOL
    T8 -->|Motion_Notification| NAPI["Notification_API (console-foundation)"]

    subgraph POOLMOD ["src/lib/camera/videoPool.ts"]
        POOL["10 <video muted playsinline preload=auto>\ncreated once at startup, held outside the document"]
        MOUNT["mountClipInto(container, clip)\n(same-task move, play() is always allowed muted)"]
    end
    POOL --> MOUNT
    MOUNT --> LiveTile
    MOUNT --> AlertVideo

    subgraph AlertMod ["Camera_Alert (opens over whatever Page the Visitor is on)"]
        AlertVideo["moved-in Clip_Element"]
        AlertDialog["dark dialog: title, stamp, analytics lines,\nOpen Stations / Acknowledge"]
    end
    SM -->|cameraStage becomes 4| AlertDialog
    SM -->|cameraStage becomes 5, reopens unconditionally| AlertDialog
    AlertDialog -->|Acknowledge| LOGEVENT
    AlertDialog -.focus deferred while open.-> SHAREDMODAL["isSharedModalOpen() (console-foundation)"]

    SM -->|cameraStage becomes 5| OVERRIDES["stationOverrides.S6, stationOverrides.S7\n(console-foundation's Stations table renders these)"]
    SM -->|cameraStage becomes 4 / 5| CAMNOTIF["CAM-S6-01 object detected /\nred liquid on inlet Notifications"]

    subgraph FieldChatIface ["interface with field-chat (not built yet)"]
        BEAT["beatSignals.walk / beatSignals.who\n(pre-declared here, written by field-chat)"]
        LGONE["luisGone\n(pre-declared by haunt-engine, written by field-chat)"]
    end
    BEAT -->|watched by| T2
    BEAT -->|watched by| T3
    LGONE -->|watched by| T5

    subgraph HauntIface ["interface with haunt-engine"]
        CSTAGE["cameraStage (read by Maria's pole message\nand by S0001_Voice's 8s floor)"]
        TTIME["takeoverTime\n(set here: cameraStage=5 and luisGone, the later of the two times)"]
    end
    SM -->|writes once, never again| TTIME
    CSTAGE -.read-only.-> HauntIface
```

## Components and Interfaces

### Module layout

```
src/
  lib/
    camera/
      index.ts            # initSiteCamera(store) — called once from Console.tsx boot, after Store/Action_Dispatcher/Timer_Scheduler exist
      stageMachine.ts      # CameraStage, moveStageTo(), Stage_Reached_Signal, requestGlitch(), startCameraSequence(), tryStage5()
      timers.ts            # registers the 8 named timer effects with the shared Timer_Scheduler
      refreshFrame.ts      # Base_Handler + EventSpec for refreshFrame
      visualCheck.ts        # Base_Handlers + EventSpecs for inletClear / reportObstruction, Frame_Number, Motion_Notification
      videoPool.ts          # the 10 <video> elements, manifest fetch, mountClipInto(), intro/hold switching, error/ended/safety race
      cameraAlert.ts        # open/close/reopen rules, focus coordination with isSharedModalOpen()
      stationOverrides.ts   # the two stationOverrides writes at stage 5
      interfaces.ts         # the read-only exports field-chat and haunt-engine import (Requirement 7, 21.6)
      storeSlice.ts          # declaration-merging StoreState additions
  story/
    camera/
      stages.ts             # the per-stage clip table (Requirement 2.6), timer durations (Requirement 1.5)
      analyticsLines.ts      # the Analytics_Line texts by stage (Requirement 15.4)
      visualCheckCopy.ts     # the Visual_Check texts and Result_Block templates (Requirement 12.2, 13.1-13.2)
      notificationsCopy.ts   # the Notification titles/texts/stamps (Requirement 14, 18)
      alertCopy.ts           # the Camera_Alert title/stamp/lines (Requirement 16.2, 16.5-16.6)
  ui/
    LiveTile.tsx
    VideoAnalyticsList.tsx
    VisualCheck.tsx
    CameraAlertDialog.tsx
    CameraSlotsHost.tsx     # the portal host that fills console-foundation's two Camera_Slot containers
```

Every file under `src/story/camera/` holds only literal strings, numbers and the stage table; every file under `src/lib/camera/` and `src/ui/` imports from it and never inlines a copy string, mirroring the convention console-foundation's and haunt-engine's designs already established. The exact text of every string named in this document (Analytics_Line text, Result_Block templates, Notification titles/text, Camera_Alert lines) is **not** repeated here — see the cited requirement for its wording; this document only names which function composes which template, with which substitutions, and in which `src/story/camera/*` file it lives.

### Mounting into Camera_Slot (`CameraSlotsHost`)

Console-foundation's Stations Page renders two empty, permanently-present `<div>`s (`#camera-live-slot`, `#camera-below-slot`, console-foundation's `CAMERA_LIVE_SLOT_ID`/`CAMERA_BELOW_SLOT_ID`) and imports nothing from `src/lib/camera` or `src/ui/LiveTile.tsx` etc. — console-foundation's design states explicitly that no Page imports a later spec's module. Site-camera therefore supplies its own always-mounted host component, `CameraSlotsHost`, rendered once from `Console.tsx`'s Shell next to `SharedModalHost`/`ChatMount` (the same place haunt-engine's design expects `initHauntEngine` to be wired up; see "Gaps" in the accompanying message — console-foundation's design shows this pattern for `SharedModalHost` but does not name a single enumerated list of "always-mounted hosts" a later spec adds to, so this spec follows that one shown precedent).

`CameraSlotsHost` subscribes to the Router's `useRoute()` hook. On every commit where the route is `#/stations`, a `useLayoutEffect` (which runs after the whole commit's DOM mutations, including the Stations Page's own two empty divs, regardless of component order in the tree) looks up both ids with `document.getElementById` and stores the found nodes in local state; `createPortal(<LiveTile/>, liveSlotNode)` and `createPortal(<><VideoAnalyticsList/><VisualCheck/></>, belowSlotNode)` are then rendered. On any other route, the effect clears the stored nodes and the host renders `null` into both — so `LiveTile`, `VideoAnalyticsList` and `VisualCheck` exist in the DOM if and only if the Stations Page is the current Page, which is what keeps console-foundation's "only the current Page in the DOM" property true without this spec special-casing it. Because `LiveTile`, `VideoAnalyticsList` and `VisualCheck` are themselves ordinary React components reading the Store, console-foundation's typing-guard re-render rule (Requirement 14) covers them automatically: the Stations Page currently has no text field, so no re-render deferral case ever arises for this spec's own content.

### Stage Machine (`stageMachine.ts`)

```ts
export type CameraStage = 0 | 1 | 2 | 3 | 4 | 5;

export interface StageClips { intro: ClipName; hold: ClipName }
export const STAGE_CLIPS: Record<CameraStage, StageClips>; // src/story/camera/stages.ts, Requirement 2.6

export function moveStageTo(target: CameraStage): void {
  store.batch(() => {
    const current = store.getState().cameraStage;
    if (target <= current) return;                      // Requirement 2.3 — the whole function is a no-op
    const now = scheduler.now();
    store.update((d) => {
      for (let s = current + 1; s <= target; s++) d.stageTimes[s] = now; // every skipped stage is "reached" at the same instant — Requirement 1.8, 15.6
      d.cameraStage = target;
    });
    const introChanged = STAGE_CLIPS[target].intro !== STAGE_CLIPS[current].intro;
    if (introChanged) startIntro(STAGE_CLIPS[target].intro, STAGE_CLIPS[target].hold); // videoPool.ts — Requirement 2.7, 2.9
    // else: Requirement 2.8 — leave the running intro/hold exactly as it is, no new intro
    if (target >= 4) openOrUpdateCameraAlert();          // cameraAlert.ts — Requirement 16.1, 16.7
    if (target === 4) notifyStage4();                     // notificationsCopy.ts — Requirement 18.1
    if (target === 5) { applyStationOverrides(); notifyStage5(); setTakeoverTimeIfReady(); } // Requirement 19, 18.2, 7.14
    requestGlitch();                                      // one-shot signal — Requirement 11.8
    fireStageReachedSignal(target);                        // Requirement 2.4 — called once per call to moveStageTo, with the final stage
  });
}
```

`moveStageTo` is the single place every stage change passes through (timers, Refresh frame, the visual check, and the internal sequence-start code all call it), which is what makes Requirement 2.2/2.3/2.10 ("only moves up", "ignores a request at or below the current stage, creating no Notification, starting no intro, playing no Stage_Glitch") true by construction rather than by a check repeated at every call site: a no-op return happens before any of the four side-effecting branches runs.

```ts
export function startCameraSequence(): void {               // the three triggers of Requirement 6.1 all call this
  const state = store.getState();
  if (state.sequenceStarted) return;                        // Requirement 6.2 — idempotent regardless of which trigger fires or how many times
  store.batch(() => {
    const now = scheduler.now();
    store.update((d) => { d.sequenceStarted = true; d.sequenceStartTime = now; });
    moveStageTo(3);                                          // Requirement 6.1; also satisfies 6.9 structurally — STAGE_CLIPS[3].intro is in_2, same as stage 2's
    scheduler.start("camera-stage-4", 5000);
    scheduler.start("camera-stage-5-earliest", 13000);
    scheduler.start("camera-stage-5-forced", 90000);
  });
}

export function tryStage5(): void {                          // called from the "camera-stage-5-earliest" effect and from the luisGone watcher
  const state = store.getState();
  if (state.cameraStage === 4 && state.luisGone && scheduler.now() >= (state.sequenceStartTime ?? 0) + 13000) {
    moveStageTo(5);                                           // Requirement 6.5, 6.8
  }
}
```

Requirement 6.9 ("the sequence started from stage 0 or 1 plays `in_2`") needs no special-case branch: `STAGE_CLIPS[3]` is already `{ intro: "in_2", hold: "night_4" }` (the same table entry used for stage 2), so moving straight from stage 0 or 1 to stage 3 reaches the `introChanged` branch of `moveStageTo` exactly as any other jump would, and starts `in_2` because that is simply what stage 3's row of the table says.

`fireStageReachedSignal` and `requestGlitch` are tiny ephemeral (non-persisted) pub/sub lists, each with one `subscribe(cb)`/`unsubscribe` pair, kept in module scope:

```ts
export function subscribeStageReached(cb: (stage: CameraStage) => void): () => void; // Requirement 7.13 — field-chat and haunt-engine import this
export function subscribeGlitch(cb: () => void): () => void;                          // read only by Live_Tile — Requirement 11.13
```

`subscribeStageReached` exists because the Store's generic `subscribe()` fires on *every* Store change (a new Notification, a chat message once field-chat exists, and so on), while Requirement 7.13's Stage_Reached_Signal must fire only on an actual stage change, exactly once per `moveStageTo` call that did move the stage — hence a dedicated signal rather than asking consumers to diff `cameraStage` themselves on every Store notification. Haunt-engine's own design reads `cameraStage` by polling `store.getState()` inside its tick functions rather than subscribing to this signal (its Maria/pole-message gate and S0001_Voice's 8 s floor are both evaluated from already-running timers, not from a push), which this spec's `subscribeStageReached` export does not conflict with — both styles can read the same field.

### Timers (`timers.ts`)

All eight timers are created through the one shared `Timer_Scheduler` instance (`import { scheduler, registerTimerEffect } from "@/lib/engine/timerScheduler"`), never through a bare `setTimeout`, so a Playwright scenario's controlled clock drives every one of them (Requirement 1.3-1.4, 1.6).

| Timer name | Armed when | Duration | Effect |
|---|---|---|---|
| `camera-stage-1` | `feedStarted` becomes true (first Stations visit) | 6 s from `firstVisitTime` | `moveStageTo(1)` — Requirement 4 |
| `camera-walk-stage-2` | `beatSignals.walk` transitions from `null` | 9 s from that time | `moveStageTo(2)` — Requirement 7.5-7.7 |
| `camera-who-sequence` | `beatSignals.who` transitions from `null` | 12 s from that time | `startCameraSequence()` — Requirement 7.8-7.9 |
| `camera-stage-4` | `startCameraSequence()` runs | 5 s from `sequenceStartTime` | `moveStageTo(4)` — Requirement 6.4 |
| `camera-stage-5-earliest` | `startCameraSequence()` runs | 13 s from `sequenceStartTime` | `tryStage5()` — Requirement 6.5-6.6 |
| `camera-stage-5-forced` | `startCameraSequence()` runs | 90 s from `sequenceStartTime` | `moveStageTo(5)` unconditionally — Requirement 6.7 |
| `camera-intro-safety` | an Intro_Clip starts | manifest `durationMs` of that clip + 1.5 s | `endIntroActive()` — Requirement 10.3-10.5 |
| `camera-motion-notification` | either visual-check button is pressed | 1.5 s | the Motion_Notification — Requirement 14.3-14.5 |

`beatSignals.walk`/`beatSignals.who` and `luisGone` are watched with a tiny `watchOnce(selector, cb)` helper subscribed once from `initSiteCamera`: on every Store notification it compares the selected value to its previous snapshot and calls `cb` only on a `null → non-null` (or `false → true`) transition, which is what gives Requirement 7.11 ("ignore a Beat_Signal set a second time") for free — the watcher simply never fires again once it has already seen a non-null value, independent of whatever field-chat later writes to that field (field-chat's own Requirement 12.3 additionally keeps the stored value from ever changing after the first write, so the two specs agree from both sides).

`camera-intro-safety` is re-armed every time `startIntro` runs (a new duration each time, per the starting clip), and is explicitly cancelled by `moveStageTo` whenever an Intro_Clip still playing is replaced by a different one (Requirement 10.5) — `startIntro` itself calls `scheduler.cancel("camera-intro-safety")` before `scheduler.start(...)` with the new clip's duration, so no stale timer from an abandoned intro can fire `endIntroActive()` against the wrong clip.

### Refresh frame and the visual check (`refreshFrame.ts`, `visualCheck.ts`)

Both are plain `EventSpec` + `BaseHandler` pairs registered with the Action_Dispatcher, following console-foundation's dispatch algorithm exactly (guard → Interceptors — none registered for these three actions — → `EventSpec.describe` → one `record()` call written through step 3 → the Base_Handler receives the written Event).

```ts
export function nextFrameNumber(stage: CameraStage): number {
  return Math.min(stage + 1, 3) + 1; // shared by both CAM's "frame N" ref and the Visual_Check_Result's Frame_Number
}

export const refreshFrameHandler: BaseHandler = ({ event }) => {
  // EventSpec.describe already guarded: while sequenceStarted, describe() returns a no-op marker and
  // the dispatcher's own "do nothing" convention (console-foundation design) applies — no Event, no Notification,
  // no Tension change, no stage change (Requirement 5.6). The branch below runs only while !sequenceStarted.
  const before = store.getState().cameraStage;
  const target = Math.min(before + 1, 3) as CameraStage;
  moveStageTo(target);                         // Requirement 5.4, 5.7 — the Event (below) was already written through record() before this call
  if (target === 3) startCameraSequence();      // Requirement 5.5 — idempotent, see above
};
```

`EventSpec.describe` for `refreshFrame` computes `{ code: "CAM", station: "S6 site camera", value: "", ref: \`frame ${nextFrameNumber(before)}\` }` using the stage that holds *before* the move (so the dispatcher's step 3 writes the CAM Event with that reference), and the Base_Handler — called after the Event is written, per console-foundation's dispatch algorithm — performs the actual stage change, which is exactly the ordering Requirement 5.7 asks for ("write the CAM Event before it applies the stage change") without the handler needing to special-case it: the dispatcher's own step ordering already guarantees it. While `sequenceStarted` is true, `describe` is never called for `refreshFrame` in the sense that matters: the handler for this one action is registered to **not** go through the normal describe→record path at all once `sequenceStarted` — console-foundation's convention for a "write no Event" case (Requirement 29.5 precedent) is for the *caller* (here, the `refreshFrame` Interceptor registered by this spec) to call `ctx.cancel()` before dispatch step 2, which is the one Interceptor this spec registers for `refreshFrame`:

```ts
export const refreshFrameInterceptor: Interceptor = (ctx) => {
  if (store.getState().sequenceStarted) ctx.cancel(); // Requirement 5.6 — no Event, no Notification, no Tension change, no stage change
};
```

`inletClear`/`reportObstruction` need no such Interceptor — Requirement 12.7 explicitly allows (and expects) a further VIS Event on a second press, always.

```ts
export const inletClearHandler: BaseHandler = ({ event }) => {
  const frameN = nextFrameNumber(store.getState().cameraStage); // stage *before* startCameraSequence moves it to 3 — Requirement 13.3
  setVisualCheckResult(composeInletClearResult(event.id, frameN)); // tint ok — Requirement 13.1, 13.4
  notify(store, composeInletClearNotification(event.id, frameN)); // category ok, same text, "at once" — Requirement 14.1
  startCameraSequence();
  armMotionNotificationTimer();                                    // Requirement 14.3
};

export const reportObstructionHandler: BaseHandler = ({ event }) => {
  notify(store, composeObstructionNotification(event.id));          // category warn, two-line text WITHOUT the Ack line — Requirement 14.2, created first
  const frameN = nextFrameNumber(store.getState().cameraStage);
  setVisualCheckResult(composeObstructionResult(event.id, frameN)); // tint warn, full text WITH the Ack line — Requirement 13.2, set only after the notify() call above
  startCameraSequence();
  armMotionNotificationTimer();
};
```

The two handlers' statement order *is* the design for Requirement 13.2/14.2's "created before" ordering: `reportObstructionHandler` calls `notify()` before `setVisualCheckResult()`, both inside the one `store.batch` the dispatcher's Base_Handler call already runs in (per console-foundation's batching convention), so the Notification's id/text is fixed and present in `StoreState.notifications` before the Result_Block that includes the extra Acknowledged line is written — there is no intermediate render a Playwright scenario could observe between the two inside one batch, but the *data* (and hence anything a scenario asserts against, including an Activity-log/Notifications-page ordering check) reflects this call order.

### Video element pool (`videoPool.ts`)

```ts
export type ClipName = "in_0"|"in_1"|"in_2"|"in_4"|"in_5"|"night_2"|"night_3"|"night_4"|"night_6"|"color_6";
const INTRO_CLIPS: ReadonlySet<ClipName> = new Set(["in_0","in_1","in_2","in_4","in_5"]);

interface PoolEntry { el: HTMLVideoElement; started: boolean }
const pool = new Map<ClipName, PoolEntry>();

export function initVideoPool(): void {
  for (const name of ALL_CLIP_NAMES) {
    const el = document.createElement("video");
    el.muted = true; el.playsInline = true; el.preload = "auto";
    el.loop = !INTRO_CLIPS.has(name);                 // the 5 Hold_Clips loop, the 5 Intro_Clips do not — Requirement 9.4
    el.setAttribute("aria-label", "Live camera feed CAM-S6-01"); // travels with the node wherever it is mounted — Requirement 9.6
    pool.set(name, { el, started: false });
    // el is never appended anywhere here — "held outside the document" — Requirement 9.2
  }
  loadManifestThenAssignSources();                      // async; see "Manifest" below
}

export function mountClipInto(container: HTMLElement, clip: ClipName): void {
  const entry = pool.get(clip)!;
  if (entry.el.parentElement !== container) {
    // Same-task move: appendChild (or moveBefore() where supported) never pauses a video that is
    // reinserted before the next stable state — cited in Overview. No currentTime/play() reset here.
    if ("moveBefore" in container) (container as any).moveBefore(entry.el, null);
    else container.appendChild(entry.el);
  }
  const p = entry.el.play(); if (p && typeof p.catch === "function") p.catch(() => {}); // muted autoplay is always allowed; swallow a harmless srcless rejection — Requirement 10.6
}
```

`mountClipInto` is called by `LiveTile` and by `CameraAlertDialog` for the one Clip_Element that is the *active* clip (the current stage's intro while `introActive`, otherwise its hold), through a shared `useActiveClipMount(containerRef, enabled)` hook: `LiveTile` passes `enabled = !cameraAlertOpen`, `CameraAlertDialog` passes `enabled = cameraAlertOpen` (the alert is only ever open while its own active-clip owner is the alert, by construction — Requirement 16.4, 17.6), so exactly one container ever holds the one live `<video>` node for the active clip, and moving it between the two on alert open/close is the same same-task move, not a re-creation — Requirement 9.3, 9.5.

```ts
let introSafetyGeneration = 0;
export function startIntro(intro: ClipName, hold: ClipName): void {
  scheduler.cancel("camera-intro-safety");               // Requirement 10.5 — cancel the replaced intro's own timer
  const generation = ++introSafetyGeneration;
  store.update((d) => { d.introActive = true; d.activeClip = intro; d.activeHoldForStage = hold; });
  const entry = pool.get(intro)!;
  entry.el.currentTime = 0; entry.started = true;
  const onEnded = () => finish("ended");
  const onError = () => finish("error");                  // Requirement 10.8 — ends Intro_Active "at once" on a load failure
  entry.el.addEventListener("ended", onEnded, { once: true });
  entry.el.addEventListener("error", onError, { once: true });
  scheduler.start("camera-intro-safety", manifestDurationMs(intro) + 1500);
  function finish(reason: "ended" | "error" | "timer") {
    if (generation !== introSafetyGeneration) return;      // the other two races are no-ops once one has already finished this intro
    introSafetyGeneration++;                                 // make the remaining race(s) a no-op too
    entry.el.removeEventListener("ended", onEnded);
    entry.el.removeEventListener("error", onError);
    scheduler.cancel("camera-intro-safety");
    endIntroActive(hold);
  }
  registerTimerEffect("camera-intro-safety", () => finish("timer")); // idempotent re-registration; Requirement 1.3-1.4
}

function endIntroActive(hold: ClipName): void {
  store.update((d) => { d.introActive = false; d.activeClip = hold; });
  const entry = pool.get(hold)!;
  entry.el.currentTime = 0; entry.started = true;           // the hold clip always restarts from its own beginning when it becomes active
  // mountClipInto() is called again by whichever of Live_Tile/CameraAlertDialog is currently enabled, on its next render
}
```

Requirement 2.8 ("the same Intro_Clip across two consecutive stages is left running, unchanged") is why `moveStageTo` only calls `startIntro` when `STAGE_CLIPS[target].intro !== STAGE_CLIPS[current].intro` — `startIntro` itself unconditionally resets `currentTime` to 0 and is therefore never the right thing to call for a stage change that keeps the same intro.

**Manifest.** `loadManifestThenAssignSources()` does one `fetch("/cam/manifest.json")` at startup. Until it settles, every pool entry's `<video src>` is left unset (a video with no `src` simply has nothing to play; a `play()` call on it is a harmless no-op rejection, swallowed above). When the fetch resolves with a 200 and valid JSON, each clip's `src` is set to `` `/cam/${name}.mp4?v=${hash}` `` using that clip's `v` (Requirement 10.2); when the fetch 404s, is blocked by the network layer, or the file is absent, every clip is treated as having no Manifest entry: `durationMs` is `0` (so `camera-intro-safety` becomes a flat 1.5 s for every intro) and `src` is set without the `?v=` query string (Requirement 10.6-10.7). Because none of the eight story timers in the table above are gated by the video's own duration or by the `ended` event — every one of them is driven purely by elapsed time against `firstVisitTime`/`beatSignals`/`sequenceStartTime`, which is a deliberate property of the timer table, not an accident — a missing or blocked Manifest/Clip changes nothing about when a stage, a Notification, the Camera_Alert or a Station_Override appears (Requirement 10.9, 23.12); it only ever changes how quickly `introActive` itself flips to the hold clip, which has no text-equivalent of its own to desynchronize.

Fetching the Manifest with `fetch()` rather than a build-time JSON import is a technical choice with no requirement-visible effect beyond satisfying Requirement 10.7 literally ("if the Manifest file does not exist") — a bundler-time `import` of a file that may not exist yet (before camera-media-pipeline has run) cannot fail gracefully at runtime the way a `fetch()` 404 can, and camera-media-pipeline's own Requirement 23.12 network-interception test needs an actual HTTP request to intercept.

### Live_Tile (`LiveTile.tsx`)

Renders, inside the first `Camera_Slot`: the mounted `<video>` (via `useActiveClipMount`, `enabled = !cameraAlertOpen`), the red LIVE badge, the caption "Live · latest frame" (Requirement 11.2), and, while `cameraAlertOpen` is true, the text "Live view open in camera alert" in place of the video (Requirement 11.6) — the video element itself is simply not mounted into this container while the alert owns it, so there is nothing to hide, only text to show in the space it would occupy. A `Refresh frame` button dispatches `refreshFrame` (Requirement 5.2).

The 0.8 s, stepped CSS glitch (Requirement 11.8, 11.12) is a CSS class toggled for 800 ms on the tile's wrapper element, applied whenever `subscribeGlitch`'s callback fires while mounted, and skipped entirely under `prefers-reduced-motion: reduce` (Requirement 11.9) — the glitch is purely decorative chrome around the tile, never on the video itself, so it has no interaction with the video continuing to play (Requirement 9.7). `requestGlitch()` (stage machine) fires on every real stage move; `initSiteCamera`'s own first-visit setup additionally calls `requestGlitch()` once, synchronously, right after it sets `feedStarted` for the first time — this is the one case (Requirement 11.12) where a glitch plays without a stage *change* (stage stays at 0), and it is why `requestGlitch` is a separate signal from `fireStageReachedSignal` rather than being folded into it.

A reload never calls `moveStageTo` for the Camera_Stage the Store already holds (boot only seeds state and lets the Timer_Scheduler's own catch-up algorithm call `moveStageTo` for genuinely *overdue* transitions); mounting `LiveTile` on an ordinary page revisit, or on the initial render after a reload, therefore never fires `requestGlitch` on its own — only an actual transition does, which satisfies Requirement 8.6's "no further Notification and no Stage_Glitch ... for a stage that was reached before the load." A transition that the Timer_Scheduler's boot catch-up triggers (the saved time shows it is overdue) is a genuine call to `moveStageTo`, so it does glitch and notify exactly as a live transition would — nothing in Requirement 8 carves out an exception for a catch-up transition itself, only for a stage already reached before the load.

### Video analytics list (`VideoAnalyticsList.tsx`)

A pure function of `cameraStage` and `feedStarted` alone: `ANALYTICS_LINES.filter(l => l.stage <= cameraStage)` (Requirement 15.3, 15.7 — stage 3 shows the same lines as stage 2 because the table has no stage-3 entry, and Requirement 15.6's "skipped stages show together with the new stage" needs no extra code, since the filter is over the *current* stage value alone, never over the history of how it was reached). Renders nothing while `!feedStarted` (Requirement 15.8). The last three entries (stage 4's and the two stage-5 lines) render in `#dc2626` (Requirement 15.5); `ANALYTICS_LINES` and the "03:00:00" stamp text live in `src/story/camera/analyticsLines.ts`.

### Visual_Check (`VisualCheck.tsx`)

Renders the fixed instruction text and the two buttons (Requirement 12.2), dispatching `inletClear`/`reportObstruction`, and the `Visual_Check_Result` (`StoreState.visualCheckResult`, a `ResultBlock | null`) below them (Requirement 12.8). Re-rendering the Stations Page never clears it (Requirement 12.9) because it lives in the Store, not in component state.

### Camera_Alert (`cameraAlert.ts`, `CameraAlertDialog.tsx`)

```ts
export function openOrUpdateCameraAlert(): void {          // called from moveStageTo when target >= 4
  store.update((d) => { d.cameraAlertOpen = true; });        // Requirement 16.1, 16.8 — reopens even if closed/acknowledged at stage 4
}
```

The dialog is a second always-mounted portal host (`CameraAlertDialog`, parallel to `SharedModalHost`), rendered whenever `cameraAlertOpen` is true, regardless of the current Route (Requirement 16.1 — "over whatever Page the Visitor is on"). Its content — title, stamp, the `#fca5a5` monospace lines — is a pure function of `cameraStage` (4 shows one line; 5 shows that line plus three more, Requirement 16.5-16.6), so a stage change from 4 to 5 while the dialog is already open re-renders the same mounted dialog with the extra lines and the updated `<video>` (the same Clip_Element, now mounted to this container, now showing the stage-5 hold clip) — there is no close/reopen cycle, which is what "updates in place... without closing and reopening" (Requirement 16.7) means structurally: the component never unmounts between stage 4 and stage 5, it only re-renders.

**Focus and stacking.** `CameraAlertDialog`'s own focus-trap effect checks `isSharedModalOpen()` (console-foundation) before moving or holding focus: while the Shared_Modal is open, the alert still opens/updates its content and video but does not touch focus (Requirement 17.8); when the Shared_Modal closes, a one-time effect keyed on that transition moves focus to "Acknowledge" (Requirement 17.9). The alert's own portal root is appended to the document *before* `SharedModalHost`'s and *after* `ChatMount`'s, inside one ordered list of always-mounted overlay roots rendered by `Console.tsx`'s Shell — `[PageRoot, ChatMount, CameraAlertHost, SharedModalHost]` — so with no explicit `z-index` on any of them (all plain `position: fixed`, default stacking context), later DOM order paints on top, giving the Shared_Modal visual priority over the Camera_Alert and the Camera_Alert priority over the chat widgets, matching field-chat's own Requirement 2.7 ("Launcher, Peek_Card, Chat_Panel below Shared_Modal and below Camera_Alert") and console-foundation's statement that the Shared_Modal's host "is mounted above the Camera_Alert's portal" — both satisfied by DOM order alone, with no numeric z-index scheme to keep in sync across specs.

```ts
export function onAcknowledge(): void {
  store.update((d) => { d.cameraAlertOpen = false; });
  if (!store.getState().transferredSession.active) {
    logEvent(store, { code: "ACK", session: "S-0013", station: "CAM-S6-01", value: "acknowledged", ref: "camera alert" });
    // Tension unchanged, no call to advance() — Requirement 17.3-17.4, haunt-engine Requirement 3
  }
  // While transferred: close only, write nothing, notify nothing — Requirement 20.3
}
export function onOpenStations(): void {
  store.update((d) => { d.cameraAlertOpen = false; });
  location.hash = "#/stations";                              // navigation — writes no Event either way — Requirement 17.5, 20.4
}
```

Neither Acknowledge nor Open Stations is a name in the Action_Dispatcher's `ActionName` union, so haunt-engine's post-Transfer guard never sees them (consistent with haunt-engine's own design: "Acknowledge-equivalent presses... are not dispatched actions, so the guard never sees them") — the `transferredSession.active` check above is this spec's own, local equivalent for the one Event (`ACK`) these two buttons could otherwise write, matching Requirement 20.2-20.4's narrower scope (only `refreshFrame`/`inletClear`/`reportObstruction` are refused *through the dispatcher*; Acknowledge/Open Stations are refused, if at all, by this spec's own code, which is exactly what Requirement 20.3 asks for).

### Station table overrides (`stationOverrides.ts`)

```ts
export function applyStationOverrides(): void {             // called once, from moveStageTo when target === 5
  store.update((d) => {
    d.stationOverrides.S7 = { status: { text: STATUS_S7_TEXT, red: true }, liveValue: { text: "36.8", red: true } };
    d.stationOverrides.S6 = { status: { text: STATUS_S6_TEXT, red: true } };
  });
}
```

Both entries are set exactly once, in the same `moveStageTo(5)` call that cannot run twice (the whole function is monotonic), which satisfies Requirement 19.1-19.4 ("while the stage is lower than 5, set no override") without an extra guard beyond the Stage_Machine's own one.

### Interfaces provided to field-chat and consumed from haunt-engine (`interfaces.ts`)

| Consumer | What site-camera provides | Direction |
|---|---|---|
| field-chat | `record()` is haunt-engine's, but the AST station text and runbook-step completion are field-chat's own — site-camera provides nothing there | — |
| field-chat, haunt-engine | `subscribeStageReached(cb)`, and the raw `StoreState.cameraStage` value | read-only |
| field-chat, haunt-engine | `StoreState.firstVisitTime`, `stageTimes`, `sequenceStartTime`, `takeoverTime` | read-only |
| field-chat | `StoreState.beatSignals: { walk: number \| null; who: number \| null }` — **pre-declared by site-camera** with inert defaults, exactly as haunt-engine pre-declared `cameraStage`/`luisGone`/`takeoverTime`, so this spec compiles and runs before field-chat exists | field-chat writes; site-camera watches via `watchOnce` |
| haunt-engine | `StoreState.luisGone` (pre-declared by haunt-engine, written later by field-chat) | site-camera reads, to gate stage 5 and to compute `takeoverTime` |

```ts
export function setTakeoverTimeIfReady(): void {              // called (a) from moveStageTo when target === 5, and (b) from the luisGone watcher
  const s = store.getState();
  if (s.takeoverTime !== null) return;                         // "set the Takeover_Time once" — never overwritten
  if (s.cameraStage !== 5 || !s.luisGone) return;                // both conditions must hold; Requirement 6.5/6.7 already guarantee stage 5 is never reached before this is at least reachable
  store.update((d) => { d.takeoverTime = Math.max(d.stageTimes[5]!, scheduler.now()); });
}
```

This needs no extra Store field beyond the ones already pre-declared. Requirement 7.14 asks for "the later of the Stage_Time of stage 5 and the time at which Luis_Gone was set," and the two call sites already cover both orderings without ever needing a separate `luisGoneTime` timestamp: when `moveStageTo(5)` calls this function, `luisGone` can only already be true if field-chat set it earlier (the ordinary Requirement 6.5 path), so `stageTimes[5]` (just recorded as `scheduler.now()` in the same call) is already the later of the two; when the 90 s forced path (Requirement 6.7) reaches stage 5 *before* `luisGone` becomes true, this function is called a second time — by the `luisGone` watcher, the moment field-chat's write is observed — at which point `scheduler.now()` *is* the later time (the watcher fires synchronously with the write, so no real time separates "the time Luis_Gone was set" from "the time this function reads `scheduler.now()`"). `Math.max` of the two picks correctly in both orderings.

## Data Models

All additions extend `StoreState` through the declaration-merging convention both approved designs use; none replaces a field either of them defines.

```ts
// src/lib/camera/storeSlice.ts
declare module "@/lib/state/store" {
  interface StoreState {
    // cameraStage: number and takeoverTime: number | null are pre-declared by haunt-engine (default 0 / null);
    // this spec becomes their writer. luisGone: boolean is pre-declared by haunt-engine, written by field-chat; read-only here.

    feedStarted: boolean;                                   // false
    firstVisitTime: number | null;                          // null
    stageTimes: Partial<Record<1 | 2 | 3 | 4 | 5, number>>; // {}
    sequenceStarted: boolean;                                // false
    sequenceStartTime: number | null;                        // null
    introActive: boolean;                                     // false
    activeClip: ClipName | null;                              // null
    cameraAlertOpen: boolean;                                 // false
    visualCheckResult: ResultBlock | null;                    // null
    stationOverrides: Partial<Record<StationCode, StationOverride>>; // already declared by console-foundation; this spec writes S6/S7 entries into it

    // Pre-declared here, with inert defaults, for field-chat to write once that spec exists:
    beatSignals: { walk: number | null; who: number | null }; // { walk: null, who: null }
  }
}
```

**Persistence.** Every field above is part of the persisted Store (Requirement 8.1) except `introActive`/`activeClip`, which Requirement 8.5 explicitly overrides on load ("play the Intro_Clip of the current stage once... whether or not that Intro_Clip played before the reload") — so these two are recomputed at boot from `cameraStage` alone (`introActive = true`, `activeClip = STAGE_CLIPS[cameraStage].intro`, feeding a fresh `startIntro` call) rather than restored from whatever they held at save time; persisting them at all would be harmless but pointless, so this design does not.

**Event field conventions**, following haunt-engine's own per-code table style:

| Code | station | value | ref |
|---|---|---|---|
| CAM | `"S6 site camera"` | `""` | `"frame N"`, `N` from `nextFrameNumber` |
| VIS | `"S6 site camera"` | `""` | `"clear"` or `"obstructed"` |
| ACK | `"CAM-S6-01"` | `"acknowledged"` | `"camera alert"` |

## Error Handling

| Condition | Handling |
|---|---|
| The Manifest fetch fails, 404s, or the file does not exist | Every clip is treated as having no Manifest entry: `durationMs = 0`, `src` without `?v=` (Requirement 10.6-10.7); no error surfaces to the Visitor. |
| A Clip file itself fails to load (`error` event) while it is the active Intro_Clip | `endIntroActive()` runs at once, through the same `finish()` path as `ended`/the safety timer; the Hold_Clip becomes active; no error surfaces (Requirement 10.8). |
| A Clip file fails to load while it is a Hold_Clip | No `error` listener is attached to a Hold_Clip's playback (only intros race `ended`/`error`/the safety timer); the Live_Tile and Camera_Alert still show their badge/caption/title and text lines, with an empty video area where the clip would render — nothing else in the Store depends on whether the Hold_Clip itself decodes (Requirement 10.9). |
| `moveStageTo` is called with a `target` at or below the current `cameraStage` | The whole function returns before any write — not an error, the documented no-op of Requirement 2.3. |
| `startCameraSequence` is called a second (or later) time | Returns at once (`sequenceStarted` guard); not an error, the documented idempotence of Requirement 6.2. |
| `refreshFrame` is dispatched while `sequenceStarted` | The Interceptor cancels the dispatch before any Event is written; not an error (Requirement 5.6). |
| `inletClear`/`reportObstruction` is dispatched while `sequenceStarted` | No guard — Requirement 12.7 explicitly wants a further VIS Event, a replaced Result_Block and repeated Notifications every time, with no special case for "already started." |
| A dispatch for `refreshFrame`/`inletClear`/`reportObstruction` arrives after the Transfer | Refused by haunt-engine's single post-Transfer guard before any Interceptor or Event write runs (Requirement 20.2); this spec registers nothing extra for that case. |
| `onAcknowledge`/`onOpenStations` is pressed after the Transfer | Both close the dialog (and, for Open Stations, navigate); `onAcknowledge` additionally skips its `logEvent`/Tension effect, per the local `transferredSession.active` check (Requirement 20.3-20.4). |
| `tryStage5` is called before 13 s have passed, or before `luisGone` is set | Returns without moving the stage; the next qualifying call (the 13 s timer, or the `luisGone` watcher) tries again; the 90 s forced timer is the one path that ignores both conditions (Requirement 6.5-6.7). |
| A reload happens with a pending `camera-intro-safety` timer | Not restored from its persisted record at all — `introActive`/`activeClip` are recomputed from `cameraStage` at boot (see Data Models), and `startIntro` re-arms a *fresh* full-duration `camera-intro-safety` timer for the current stage's intro, consistent with Requirement 8.5's "whether or not that Intro_Clip played before the reload." |
| `CameraSlotsHost`'s `useLayoutEffect` cannot find `#camera-live-slot`/`#camera-below-slot` (route is not `#/stations`, or the Stations Page has not yet committed) | Renders `null` into both portal targets; not an error — Live_Tile/VideoAnalyticsList/VisualCheck simply do not exist in the DOM, which is the intended state for every other Page. |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The prework behind this list classified most of this spec's acceptance criteria as genuine "for all sequences of actions and clock advances" behaviors (stage monotonicity and its visible consequences, the shared frame-number formula, the sequence-start idempotence, the stage-5 timing gate, the Camera_Alert's open/reopen rule, the post-Transfer freeze, reload reconstruction, and resilience to missing media) and a smaller set of one-time worked examples tied to exactly one fixed set of copy strings (the Camera_Alert's title and lines, the two stage-4/5 Notifications' exact text, the visual-check result templates) that Requirement 23.1/23.3/23.4 already cover as worked-example scenarios rather than generated-input properties. After a reflection pass, three candidate properties were folded together because they describe the same underlying "nothing shown earlier disappears" invariant observed from three different screens (the Video_Analytics_List, the Stations table's overrides, and the raw stage value itself) — Requirement 23.2's own fast-check scenario already bundles exactly these three observations into one browser walk, so the list below keeps them as one property rather than three. Similarly, the shared `nextFrameNumber` formula underlies both Refresh frame's CAM reference and the visual check's Frame_Number, so one property covers both call sites instead of two near-identical ones.

### Property 1: Camera stage and its visible consequences never go backward

*For any* sequence of Refresh frame presses, visual-check presses, Beat_Signal arrivals, `Luis_Gone` becoming set, clock advances and reloads, the Camera_Stage shown by the page, the set of Analytics_Lines shown in the Video_Analytics_List, and the Station_Override entries shown in the Stations table each only ever grow or stay the same — none of the three is ever observed to revert to an earlier state.

**Validates: Requirements 2.2, 2.3, 2.10, 15.6, 15.9, 19.4, 23.2**

### Property 2: Refresh frame and the visual check agree on the frame number, and Refresh frame stops writing once the sequence has started

*For any* Camera_Stage at which Refresh frame or the visual check is pressed, the frame number each shows (Refresh frame's CAM reference, the visual check's Frame_Number) equals `min(stage + 1, 3) + 1` for the stage that held immediately before that press, and once the camera sequence has started, a further Refresh frame press writes no Event, creates no Notification and leaves the Camera_Stage and the Activity log unchanged.

**Validates: Requirements 5.3, 5.4, 5.6, 5.7, 13.1, 13.2, 13.3, 23.1, 23.8**

### Property 3: The camera sequence starts exactly once, from whichever trigger fires first

*For any* interleaving of a visual-check press, a Refresh frame press that would move the stage to 3, and the "camera-who-sequence" timer ending, the Camera_Stage reaches 3 exactly once, the Sequence_Start_Time is recorded exactly once, and every later occurrence of any of the three triggers changes nothing.

**Validates: Requirements 6.1, 6.2, 23.8**

### Property 4: Stage 5 respects its timing gate, with the 90 s path as the only override

*For any* sequence of clock advances and `Luis_Gone` arrivals after the camera sequence has started, the Camera_Stage reaches 5 only once both 13 s have passed since the Sequence_Start_Time and `Luis_Gone` is set, except that 90 s after the Sequence_Start_Time it reaches 5 regardless of `Luis_Gone`.

**Validates: Requirements 6.5, 6.6, 6.7, 6.8, 23.9**

### Property 5: The Camera_Alert tracks the stage and reopens at stage 5 regardless of how it was dismissed at stage 4

*For any* sequence in which the Camera_Stage reaches 4 and the Visitor presses "Acknowledge" or "Open Stations" or does nothing, the Camera_Alert is open whenever the Camera_Stage is 4 or 5 and no dismissal has happened since the Camera_Stage last changed, and it is open again at stage 5 even when it was dismissed at stage 4, updating its existing content in place rather than closing and reopening.

**Validates: Requirements 16.1, 16.7, 16.8, 16.9, 17.3, 17.5, 17.9, 23.3, 23.5**

### Property 6: Nothing in the camera reacts once the Transfer has started

*For any* dispatched Refresh frame, Inlet clear or Report obstruction and any press of "Acknowledge" or "Open Stations" after the Transfer, no Event is written, no Notification is created, no Station_Override changes and the Camera_Stage does not move.

**Validates: Requirements 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 23.11**

### Property 7: A reload reconstructs the same camera state and timing a session that never reloaded would show

*For any* moment at which the Console is reloaded before the Transfer, the page shown immediately after the reload — the Camera_Stage, the Analytics_Lines, the Visual_Check_Result, the Camera_Alert and the Station_Override entries — equals what an uninterrupted session would show at that same clock time, every stage change already due at the moment of reload appears at once in stage order, and no Notification or Stage_Glitch repeats for a stage already reached before the reload.

**Validates: Requirements 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 23.10**

### Property 8: Missing or blocked camera media changes nothing but the video image itself

*For any* sequence of actions and clock advances in which the camera-media-pipeline's Manifest or Clip files are unavailable, every stage change, Analytics_Line, Notification, Camera_Alert line and Station_Override entry appears at the same clock time it would with the media present; only the Live_Tile's and the Camera_Alert's video area differ.

**Validates: Requirements 10.6, 10.7, 10.8, 10.9, 23.12**

## Testing Strategy

Per BRIEF section 13 and this spec's own Requirement 23, every test drives the Console through its public interface in a real browser; there is no unit test of a module under `src/lib/camera`, no snapshot test, and no reference to an internal field or a hidden test-only hook (Requirement 23.7, 23.13). This spec adds its scenarios to the one Playwright suite console-foundation started (`npm test` runs `playwright test` once and exits — no second script, no watch mode).

**Tooling, clock and `?fresh`**, unchanged from console-foundation's and haunt-engine's designs: the worker-scoped `browser` fixture launches `msedge`, falling back to `chrome` if that launch fails (never the bundled headless Chromium, which has no H.264 decoder — Requirement 23.14); `page.clock.install()` is called before `page.goto`, and every scenario drives time with `fastForward`/`runFor` rather than real waits; every scenario begins with `page.goto("/#/overview?fresh")` or the equivalent with `?fresh`; the shared field-chat-route stub fixture is applied to every scenario of this spec, since Requirement 23 asks for it even though this spec's own scenarios never open the chat panel (the stub exists so the full-timeline scenarios that reach the Takeover do not make a real network call). As established in the Overview, the controlled clock does not accelerate a `<video>`'s own decode time, so every scenario relies on the `"camera-intro-safety"` timer, not the `ended` event, to end an intro deterministically — this is why Requirement 23.14-23.15 and the design above route every *story-timing* assertion through the Timer_Scheduler's clock and reserve the handful of genuinely video-dependent checks (that a Clip is actually playing, that moving it between containers does not restart it) for the one browser channel that can decode H.264 at all, falling back to the Live_Tile's visible badge/caption/text state where a Clip truly cannot be played in the test browser (Requirement 23.15).

**Scenarios this spec adds** (mapped to Requirement 23 and to the properties above):

1. **Analytics-list and stage-1 timing scenario** (Requirement 23.1) — checks no Analytics_Line before the first Stations visit, the LIVE badge/caption at the first visit, the stage-1 line appearing at exactly 6 s after the first visit (and not before, including after a detour to another Page), the fixed stage order of Analytics_Lines never disappearing, and each pre-sequence Refresh frame press adding one CAM row with the correct `nextFrameNumber`.
2. **Monotonic-reveal property scenario** (Requirement 23.2, Property 1) — fast-check drives random interleavings of Refresh frame, visual-check presses, chat messages (through the stubbed route), Page navigation, clock advances and reloads, checking after every step that nothing shown earlier (an Analytics_Line, a Station_Override, the Camera_Alert, the Camera_Stage value itself) has reverted.
3. **"Inlet clear" path scenario** (Requirement 23.3) — the VIS Event, the Visual_Check_Result with its Frame_Number, the "Visual check recorded" Notification, the Motion_Notification 1.5 s later, the sequence starting at once (stage-0-to-2 Analytics_Lines appearing together), a further Refresh frame writing no CAM row, the Camera_Alert at stage 4 with focus on "Acknowledge", the "CAM-S6-01 · object detected" Notification, the ACK Event, and the Camera_Alert/Station_Override update at stage 5 after the clock reaches 90 s.
4. **"Report obstruction" path scenario** (Requirement 23.4) — the VIS Event with `ref` "obstructed", the two-line Visual_Check_Result, the "Obstruction reported" Notification created (per its text, without the Acknowledged line) before the Result_Block shows that line, and the same Motion_Notification/Camera_Alert checks as scenario 3.
5. **Camera_Alert reopen scenario** (Requirement 23.5, Property 5) — Acknowledge at stage 4, then advance to stage 5, checking the alert reopens with the updated lines; "Open Stations" writes no Event.
6. **Timer-exactness scenario** (Requirement 23.6) — for each named timer in the table above, checks that advancing the clock by less than its duration shows no effect and advancing by exactly its duration shows the effect, covering the full timeline from the first Stations visit to the point this spec's own public interface can reach (field-chat's own suite continues this through the Takeover).
7. **Re-press and multi-stage-jump scenario** (Requirement 23.8) — a Refresh frame press after the sequence has started adds no row and changes nothing; a second visual-check press adds a further VIS row and Motion_Notification but the stage-4 Analytics_Line still appears 5 s after the *first* sequence start, not the second press; "Inlet clear" pressed at stage 0 shows the stage 0-2 Analytics_Lines together, as a multi-stage jump; the stage-2-to-3 move (by Refresh frame) leaves the Live_Tile's video, named "Live camera feed CAM-S6-01", on the same Clip at its current position (no new intro) — this last check runs in the `msedge`/`chrome` channel per Requirement 23.14.
8. **Stage-5 gate scenario** (Requirement 23.9, Property 4) — while Luis has not reached the end of the Beat `dark` in the stubbed chat, no stage-5 effect appears at 13 s after the sequence start, and it does appear at 90 s; a second run with the chat allowed to finish naturally checks stage 5 arrives no earlier than 13 s and no earlier than the end of the Beat `dark`'s typing indicator.
9. **Reload scenario** (Requirement 23.10, Property 7) — reloads once before 6 s after the first visit and once at stage 4 with the Camera_Alert open, checking the pending stage changes still land at their remaining durations, every piece of restored state (Analytics_Lines, Visual_Check_Result, Camera_Alert, Station_Overrides), that the Live_Tile plays the current stage's Clip from its beginning once and then loops the Hold_Clip, and that the reload itself creates no further Notification and plays no Stage_Glitch — run in the `msedge`/`chrome` channel per Requirement 23.14.
10. **Post-Transfer freeze scenario** (Requirement 23.11, Property 6) — reaches the Transfer through the public interface, advances the clock by 120 s, and checks that nothing appears or changes, that the three dispatched actions are refused, and that Acknowledge/Open Stations on an already-open Camera_Alert write nothing.
11. **Missing-media scenario** (Requirement 23.12, Property 8) — the one scenario allowed to intercept the network, blocking the Manifest and every Clip file, and checking that every stage, Notification, Camera_Alert line and Station_Override still appears at the same controlled-clock times as the media-present scenarios, with the Live_Tile's badge/caption standing in for the missing video image.

Per Requirement 23.7, every scenario above opens the Console with `?fresh`, checks only what the page shows (text, pills, badges, the Activity log, the Notifications list), and runs in a real browser through the Console's public interface; per Requirement 23.13, the whole suite runs through the single `npm test` script this spec adds nothing new to.
