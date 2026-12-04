# Implementation Plan

Notes for every task:

- Console-foundation and haunt-engine are already implemented. Nothing here scaffolds the project or installs a package. Every task extends the Store, `logEvent`, `notify`, the Action_Dispatcher (interceptors, `setGuard`), the Shared_Modal helpers, `NOTIFICATION_ACTIONS`, the Timer_Scheduler (`scheduler`, `registerTimerEffect`) and the Playwright setup that already exist.
- Use `npm.cmd` on this machine. Shell output is often lost: write each command's output to a file under `.tmp/` and read that file afterwards. Do not rerun a command only because no output came back.
- All story copy, IDs, timings, clip names and the stage table live in `src/story/camera/`. Modules in `src/lib/camera/` and `src/ui/` import them and never inline a string.
- Camera media (`public/cam/*.mp4`, `ref_day.gif`, `manifest.json`) is produced later by camera-media-pipeline. Build every feature so it works with the media missing.
- Tests are behavior tests through the console's public interface in a real browser: Playwright with the controlled clock (`page.clock.install()` before `page.goto`), the field chat route stubbed, `msedge` first and `chrome` by launch fallback, and `?fresh` at the start of each scenario. Property scenarios use fast-check to drive the browser. There is no unit test of an internal module. The only script is `npm.cmd test`.
- Each "Commit:" sub-task is one logical change on local `main`. Stage specific paths by name, never `git add -A` or `git add .`, never any environment file other than `.env.example`, and add no co-author or tool-attribution line. Write the git output to `.tmp/`.

- [ ] 1. Story data files
  - [ ] 1.1 Add the typed camera story data under `src/story/camera/`
    - `stages.ts`: the `ClipName` union of the ten clips, the `STAGE_CLIPS` table (stage 0 `in_0`/`night_2`, 1 `in_1`/`night_3`, 2 and 3 `in_2`/`night_4`, 4 `in_4`/`night_6`, 5 `in_5`/`color_6`) and the eight Story_Timer names with their durations (6 s, 9 s, 12 s, 5 s, 13 s, 90 s, 1.5 s safety margin, 1.5 s motion delay)
    - `analyticsLines.ts`: the six Analytics_Lines with their stage, the "03:00:00" stamp and the red flag on the last three (#dc2626)
    - `visualCheckCopy.ts`: the instruction text, the two button labels, the Inlet clear result template, the Report obstruction result template with its second line, and the tints
    - `notificationsCopy.ts`: "Visual check recorded", "Obstruction reported" (text without the acknowledged line), the Motion_Notification, and the stage 4 and stage 5 camera Notifications with their "03:00" stamps
    - `alertCopy.ts`: the Camera_Alert title, stamp "2019-03-14 03:00:00", the stage 4 line, the stage 5 lines and "Station S7 resumed reporting.", the button labels, and the Live_Tile texts ("Live Â· latest frame", "Live view open in camera alert", accessible name "Live camera feed CAM-S6-01")
    - `overridesCopy.ts`: "Reporting Â· since 03:00", the live value "36.8" and "Inlet residue"
    - Strings follow BRIEF.md section 7 exactly, with no exclamation mark and no "ZOMBIE"
    - _Requirements: 1.2, 1.5, 2.6, 12.2, 13.1, 13.2, 14.2, 14.4, 15.4, 16.2, 16.5, 16.6, 18.1, 18.2, 19.1, 19.2, 19.3, 22.2, 22.5_
  - [ ] 1.2 Commit: Add camera story data

- [ ] 2. Store slice and stage machine
  - [ ] 2.1 Declare the camera Store slice
    - Create `src/lib/camera/storeSlice.ts` that merges into `StoreState`: `feedStarted`, `firstVisitTime`, `stageTimes`, `sequenceStarted`, `sequenceStartTime`, `introActive`, `activeClip`, `cameraAlertOpen`, `visualCheckResult`, and `beatSignals { walk, who }` with the inert defaults from the design
    - Reuse the existing `cameraStage`, `luisGone`, `takeoverTime` and `stationOverrides` fields without redeclaring them
    - Persist every field except `introActive` and `activeClip`, which are recomputed at boot
    - Confirm `?fresh` returns every field to its default
    - _Requirements: 1.8, 2.1, 7.12, 8.1, 8.2_
  - [ ] 2.2 Implement the Stage_Machine in `src/lib/camera/stageMachine.ts`
    - `moveStageTo(target)` inside one `store.batch`: return at once for a target at or below the current stage, set `cameraStage`, record `stageTimes` for every stage passed over, and fire the Stage_Reached_Signal once
    - Export `subscribeStageReached` and the one-shot `requestGlitch` / `subscribeGlitch` pair
    - Leave clearly marked call points in `moveStageTo` for the intro start, the alert, the notifications, the overrides and the takeover time, to be filled in by later tasks
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.10, 7.13, 11.8_
  - [ ] 2.3 Implement `startCameraSequence` and `tryStage5`
    - `startCameraSequence` is idempotent on `sequenceStarted`: set the flag and `sequenceStartTime`, move to stage 3 at once, and start "camera-stage-4", "camera-stage-5-earliest" and "camera-stage-5-forced" through the Timer_Scheduler
    - `tryStage5` moves 4 to 5 only when `luisGone` is set and 13 s have passed since the sequence start; the 90 s path calls `moveStageTo(5)` only from stage 4
    - Create `src/lib/camera/interfaces.ts` that re-exports the read-only surface for field-chat and haunt-engine (stage signal, the Store fields)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 7.12, 7.13, 21.6_
  - [ ] 2.4 Commit: Add camera store slice and stage machine

- [ ] 3. Timers and the Field_Chat interface
  - [ ] 3.1 Register the Story_Timer effects in `src/lib/camera/timers.ts`
    - Register effects with `registerTimerEffect` for "camera-stage-1" (move to 1), "camera-walk-stage-2" (move to 2 only when lower), "camera-who-sequence" (start the sequence), "camera-stage-4", "camera-stage-5-earliest", "camera-stage-5-forced" and "camera-motion-notification"
    - Create every timer through the shared scheduler, never a bare `setTimeout`, and let the scheduler's boot catch-up handle remaining time and overdue effects
    - Leave "camera-intro-safety" to the video task
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 4.2, 4.3, 7.6, 7.7, 7.9, 8.3, 8.4_
  - [ ] 3.2 Add the watchers and the feed start rule
    - A `watchOnce` helper subscribed to the Store that fires only on the first `null` to value change of `beatSignals.walk` and `beatSignals.who` (starting "camera-walk-stage-2" at 9 s and "camera-who-sequence" at 12 s) and on `luisGone` becoming true (calling `tryStage5` and `setTakeoverTimeIfReady`)
    - `startFeed()` sets `feedStarted` and `firstVisitTime` once and starts "camera-stage-1" for the remaining part of 6 s; with no first visit, start no timer and keep stage 0, and provide no fallback start
    - `setTakeoverTimeIfReady` sets `takeoverTime` once to the later of the stage 5 time and the time `luisGone` was set; call it from `moveStageTo(5)` and from the `luisGone` watcher
    - The camera never reads or changes the text of chat lines and leaves "camera-who-sequence" alone after it is armed
    - _Requirements: 1.5, 3.1, 3.2, 3.3, 3.5, 4.1, 4.4, 7.1, 7.5, 7.8, 7.10, 7.11, 7.14, 7.15_
  - [ ] 3.3 Wire `initSiteCamera(store)` in `src/lib/camera/index.ts`
    - Call it once from the console boot after the Store, Action_Dispatcher and Timer_Scheduler exist and after haunt-engine's own init
    - Register timer effects and watchers before the scheduler's boot catch-up runs
    - Keep stage state out of any module-level variable that would survive `?fresh`
    - _Requirements: 1.3, 1.8, 7.1, 8.3, 8.7, 21.5_
  - [ ] 3.4 Commit: Add camera timers and field chat interface

- [ ] 4. Video element pool and manifest
  - [ ] 4.1 Implement `src/lib/camera/videoPool.ts`
    - At startup create one `<video muted playsinline preload="auto">` per clip, held outside the document, with `loop` on the five Hold_Clips only and the accessible name "Live camera feed CAM-S6-01" on every element
    - `mountClipInto(container, clip)` moves the element in the same task (`moveBefore` where the browser has it, otherwise `appendChild`), keeps its playback position, and calls `play()` while swallowing a rejection
    - Provide a `useActiveClipMount(containerRef, enabled)` hook so only one container holds the active clip at a time
    - Keep playing under reduced motion
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_
  - [ ] 4.2 Add manifest loading
    - One `fetch("/cam/manifest.json")` at startup; on success set each clip `src` to `/cam/<name>.mp4?v=<hash>` and keep `durationMs`
    - A missing entry, a 404 or a blocked request means `durationMs` 0, `src` without `?v=` and no error
    - _Requirements: 10.1, 10.2, 10.6, 10.7_
  - [ ] 4.3 Implement intro and hold switching
    - `startIntro(intro, hold)` cancels any earlier "camera-intro-safety", resets the intro to its start, sets `introActive` and `activeClip`, and starts "camera-intro-safety" for the manifest `durationMs` plus 1.5 s
    - The `ended` event, an `error` event on the intro and the safety timer race; the first one ends Intro_Active, cancels the other and starts the Hold_Clip from its beginning, and the later ones do nothing
    - Register the safety effect through `registerTimerEffect` so the controlled clock ends the intro without video playback
    - In `moveStageTo`, call `startIntro` only when the new stage's Intro_Clip differs from the previous one, so stage 2 to 3 plays no new intro
    - A Hold_Clip that fails to load leaves an empty video area and raises no error; Stage_Machine, Notifications and overrides do not depend on any clip
    - _Requirements: 2.6, 2.7, 2.8, 2.9, 10.3, 10.4, 10.5, 10.8, 10.9, 10.10_
  - [ ] 4.4 Commit: Add camera video pool and intro handling

- [ ] 5. Live_Tile and Camera_Slot mounting
  - [ ] 5.1 Implement `src/ui/CameraSlotsHost.tsx`
    - Render it once from the Shell next to the existing always-mounted hosts
    - While the route is `#/stations`, find `#camera-live-slot` and `#camera-below-slot` in a layout effect and portal into them; on every other route render nothing, so the tile, list and check exist only on the Stations Page
    - The first time the route becomes `#/stations`, call `startFeed()`, start the `in_0` intro and call `requestGlitch()` once
    - Do nothing further on later visits except show the current stage's clip
    - _Requirements: 1.1, 3.1, 3.4, 11.1, 11.10, 11.12, 15.1_
  - [ ] 5.2 Implement `src/ui/LiveTile.tsx` with its CSS Module
    - The video area, a red LIVE badge, the caption "Live Â· latest frame" and a "Refresh frame" button that dispatches `refreshFrame`
    - Show the Intro_Clip while `introActive`, otherwise the Hold_Clip, and on return to the page show a running intro from its current position
    - While `cameraAlertOpen`, show "Live view open in camera alert" in place of the video and keep badge and caption
    - Play the 0.8 s stepped glitch class on the tile wrapper only, on `subscribeGlitch`, skipped under reduced motion
    - Stay mounted with badge and caption when a clip is missing
    - _Requirements: 5.2, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.11, 11.13_
  - [ ] 5.3 Commit: Add live tile and camera slot host

- [ ] 6. Refresh frame and visual check handlers
  - [ ] 6.1 Implement the Refresh frame action in `src/lib/camera/refreshFrame.ts`
    - `nextFrameNumber(stage)` returns min(stage + 1, 3) + 1 and is shared by both handlers
    - Register the EventSpec (code CAM, station "S6 site camera", empty value, ref "frame N") and the Base_Handler that moves the stage up to a maximum of 3 after the Event is written, then calls `startCameraSequence` when it reaches 3
    - Register an Interceptor that cancels the dispatch while `sequenceStarted`, so no Event, Notification, stage change or Tension change happens
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.6, 5.7, 21.1, 21.2_
  - [ ] 6.2 Implement the visual check actions in `src/lib/camera/visualCheck.ts`
    - Register EventSpecs and Base_Handlers for `inletClear` (VIS, ref "clear") and `reportObstruction` (VIS, ref "obstructed"), station "S6 site camera", empty value, written through the Record_Door
    - Compute the Frame_Number from the stage before the sequence starts, then write `visualCheckResult` (tint ok or warn), create the matching Notification, start the sequence, and start "camera-motion-notification"
    - For Report obstruction create the Notification, without the acknowledged line, before the Result_Block gets its second line
    - The "camera-motion-notification" effect creates the Motion_Notification (category bad, stamp "03:00") after every press, also when the sequence has already started
    - No action on any of these three Notifications; later presses write a further VIS Event and replace the result
    - _Requirements: 12.3, 12.4, 12.5, 12.6, 12.7, 13.1, 13.2, 13.3, 13.4, 13.5, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 21.1, 21.2, 21.4_
  - [ ] 6.3 Commit: Add refresh frame and visual check handlers

- [ ] 7. Video analytics list and Visual_Check UI
  - [ ] 7.1 Implement `src/ui/VideoAnalyticsList.tsx`
    - Title "Video analytics Â· CAM-S6-01", rendered in the second slot below the tile
    - Show no line while `feedStarted` is false; otherwise filter the lines by `stage <= cameraStage`, so stage 3 matches stage 2 and skipped stages appear together
    - Each line carries the "03:00:00" stamp and the last three are red
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9, 22.1_
  - [ ] 7.2 Implement `src/ui/VisualCheck.tsx`
    - Below the list in the second slot: the instruction text, the "Inlet clear" and "Report obstruction" buttons dispatching the two actions, and `visualCheckResult` as a Result_Block that keeps its line break
    - Read the result from the Store so a re-render of the Stations Page keeps it
    - _Requirements: 12.1, 12.2, 12.8, 12.9, 13.4, 13.5, 22.1, 22.7_
  - [ ] 7.3 Commit: Add video analytics list and visual check UI
  - [ ] 7.4 Write the first-visit and stage-1 scenario in `tests/camera-first-visit.spec.ts`
    - Add small page helpers in `tests/helpers/` that read only what the page shows (analytics lines, Activity log rows, notifications, tile text)
    - Check no Analytics_Line before the first Stations visit, the LIVE badge and "Live Â· latest frame" at the first visit, and the stage 1 line at exactly 6 s after the first visit and not at 5.9 s, also when the visitor waits on another Page and then opens Stations
    - Check Refresh frame presses add one CAM row each with ref "frame N" (N never above 4) and reveal the new stage's line, the lines keep their order and never disappear, and a press after the sequence starts adds no CAM row, no Notification and no line
    - Check the frame number is the same formula for the CAM ref and, later, for the visual check (Property 2)
    - Start with `?fresh`, controlled clock, chat route stubbed; no sound
    - _Requirements: 3.1, 3.2, 4.2, 5.3, 5.4, 5.6, 11.2, 15.3, 15.8, 23.1, 23.6, 23.7_
  - [ ] 7.5 Commit: Add first visit camera scenario

- [ ] 8. Camera_Alert
  - [ ] 8.1 Implement `src/lib/camera/cameraAlert.ts`
    - `openOrUpdateCameraAlert()` sets `cameraAlertOpen` true, called from `moveStageTo` for targets 4 and above, so it reopens at stage 5 after Acknowledge or Open Stations at stage 4 and updates in place when already open
    - `onAcknowledge` closes the alert and writes the ACK Event through `logEvent` (station "CAM-S6-01", value "acknowledged", ref "camera alert"), leaving Tension alone and calling no Advance; `onOpenStations` closes the alert, goes to `#/stations` and writes no Event
    - No close button, no Escape close and no backdrop close
    - _Requirements: 16.1, 16.8, 16.9, 17.3, 17.4, 17.5, 17.10, 17.11, 21.3_
  - [ ] 8.2 Implement `src/ui/CameraAlertDialog.tsx` and mount it
    - A dark dialog on every Page: red top border, red dot, title, monospace stamp at right, the live video, monospace lines in #fca5a5, buttons "Open Stations" and "Acknowledge"; maximum width 720 px, backdrop rgba(2,6,23,.62)
    - Lines are a function of `cameraStage` (one line at stage 4; four lines at stage 5), updated in place without unmounting
    - Expose it as a modal dialog labeled by its title; move focus to "Acknowledge" on open and keep it inside the dialog
    - While the Shared_Modal is open leave focus in it, and move focus to "Acknowledge" when it closes
    - Render the host between the chat mount and the Shared_Modal host so the Shared_Modal paints above it and it paints above the chat, with no numeric z-index scheme
    - Hand the active clip element to the alert while it is open and back to the tile on close, without restarting playback
    - Add the Stage_Glitch to the tile only; the alert gets none
    - _Requirements: 9.5, 11.6, 11.7, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.10, 17.1, 17.2, 17.6, 17.7, 17.8, 17.9_
  - [ ] 8.3 Commit: Add camera alert dialog

- [ ] 9. Station overrides, camera notifications and takeover time
  - [ ] 9.1 Add the stage 4 and stage 5 effects to `moveStageTo`
    - Stage 4 creates the Notification "CAM-S6-01 Â· object detected" (bad, stamp "03:00") once; stage 5 creates "CAM-S6-01 Â· red liquid on inlet" once; neither has an action and neither repeats after a reload
    - `src/lib/camera/stationOverrides.ts` sets, at stage 5 only, S7 status "Reporting Â· since 03:00" in red, S7 live value 36.8 in red and S6 status "Inlet residue" in red through the Store; the Stations table already renders them and the "Under review" pill stays with the foundation flag
    - Call `setTakeoverTimeIfReady` from the stage 5 branch
    - _Requirements: 7.14, 18.1, 18.2, 18.3, 18.4, 18.5, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 21.4, 21.5_
  - [ ] 9.2 Commit: Add camera notifications and station overrides
  - [ ] 9.3 Write the "Inlet clear" path scenario in `tests/camera-inlet-clear.spec.ts`
    - Check the VIS row (ref "clear"), the result text with its Frame_Number and "signed by session S-0013.", the "Visual check recorded" Notification at once, the Motion_Notification 1.5 s later, the lines of stages 0 to 2 appearing together at once, and a further Refresh frame press that writes no CAM row
    - At 5 s after the press (not before) check the Camera_Alert with title, line, both buttons and focus on "Acknowledge", the Stations tile text "Live view open in camera alert" and the notification "CAM-S6-01 Â· object detected"
    - Press "Acknowledge" and check the ACK row and no change to the stage; at 90 s check the alert updates in place with its four lines, the "CAM-S6-01 Â· red liquid on inlet" Notification and the S7 and S6 cells of the Stations table
    - Check no visible text, title or attribute contains "ZOMBIE" and no camera text has an exclamation mark
    - _Requirements: 4.2, 12.4, 12.6, 13.1, 13.3, 14.1, 14.3, 14.4, 16.1, 16.2, 16.5, 16.6, 16.7, 17.1, 17.3, 18.1, 18.2, 19.1, 19.2, 19.3, 22.5, 23.3, 23.7_
  - [ ] 9.4 Write the "Report obstruction" path scenario in `tests/camera-report-obstruction.spec.ts`
    - Check the VIS row with ref "obstructed", the two lines of the Result_Block (with the line break), the "Obstruction reported" Notification text without the acknowledged line and created before the result shows it, the same Motion_Notification and the same Camera_Alert as the other path
    - _Requirements: 12.5, 13.2, 13.5, 14.2, 14.3, 14.4, 23.4, 23.7_
  - [ ] 9.5 Write the Camera_Alert reopen and re-press scenario in `tests/camera-alert-and-repress.spec.ts`
    - Check "Acknowledge" at stage 4 then the alert reopening at stage 5 (Property 5), "Open Stations" writing no Event, a second visual check press adding a VIS row and a Motion_Notification while the stage 4 line still appears 5 s after the first sequence start (Property 3), "Inlet clear" at stage 0 showing stages 0 to 2 at once, the stage 4 line and the alert at 5 s and not before, and the Shared_Modal painting above the alert with focus held by the Shared_Modal
    - Check the stage 2 to 3 move through Refresh frame leaves the tile video named "Live camera feed CAM-S6-01" on the same clip and position; run this check in `msedge` (or `chrome`), and when the clip cannot play, check only the tile's visible state
    - _Requirements: 5.5, 6.2, 8.1, 12.7, 14.5, 16.8, 17.5, 17.7, 17.8, 17.9, 23.5, 23.7, 23.8, 23.14, 23.15_
  - [ ] 9.6 Write the stage 5 gate scenario in `tests/camera-stage5-gate.spec.ts`
    - With the chat stubbed and Luis not at the end of the beat `dark`, check no stage 5 effect (alert lines, Stations cells, last two lines) at 13 s after the sequence start and all of them at 90 s (Property 4)
    - The check that stage 5 comes no earlier than the end of the typing after `dark` belongs to the full timeline scenario that field-chat owns; leave a clearly named placeholder note in the spec file header and do not fake the chat
    - _Requirements: 6.5, 6.6, 6.7, 6.8, 23.9_
  - [ ] 9.7 Commit: Add camera path and gate scenarios

- [ ] 10. Reload and persistence
  - [ ] 10.1 Restore the camera at boot
    - With `feedStarted` set, rely on the scheduler to re-arm each pending Story_Timer for its remaining part and to run overdue effects at once in stage order
    - Recompute `introActive` and `activeClip` from `cameraStage`: cancel any stale restored "camera-intro-safety" record, then `startIntro` for the current stage's Intro_Clip, then loop its Hold_Clip
    - On load create no Notification and play no Stage_Glitch for a stage already reached before the load, nor for the tile's first appearance; only a catch-up that really moves a stage may notify and glitch
    - With `feedStarted` not set start no timer
    - Restore the Visual_Check_Result, the Camera_Alert open state, the analytics lines and the overrides from the Store
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.9, 18.5_
  - [ ] 10.2 Commit: Restore camera state after reload
  - [ ] 10.3 Write the reload scenario in `tests/camera-reload.spec.ts`
    - Reload once before 6 s after the first visit and check the stage 1 line still appears at 6 s after the first visit; reload at stage 4 with the alert open and check the alert, the lines, the Visual_Check_Result and the overrides come back and the stage 5 effects appear at 90 s after the sequence start
    - Check the reload adds no Notification and plays no glitch, and that the tile video plays the current stage's intro from its start and then loops the Hold_Clip (run in `msedge` or `chrome`; with no playable clip check only the visible tile state)
    - Check `?fresh` returns the camera to its initial state (Property 7)
    - _Requirements: 8.2, 8.3, 8.4, 8.5, 8.6, 18.5, 23.10, 23.14, 23.15_
  - [ ] 10.4 Commit: Add camera reload scenario

- [ ] 11. After the Transfer
  - [ ] 11.1 Freeze the camera at the Transfer
    - Cancel no timer twice: rely on haunt-engine's `cancelAll()` at the Transfer, and guard every camera path against restarting a timer, moving a stage, creating a Notification or setting an override while `transferredSession.active`
    - Rely on haunt-engine's single guard to refuse the three camera actions; add no guard of the camera's own
    - `onAcknowledge` closes the alert and writes nothing while transferred; `onOpenStations` closes and navigates
    - On load after the Transfer start no timer, play no intro and loop the current stage's Hold_Clip
    - _Requirements: 8.8, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6_
  - [ ] 11.2 Commit: Freeze camera after transfer
  - [ ] 11.3 Write the post-Transfer scenario in `tests/camera-after-transfer.spec.ts`
    - Reach the Transfer through the console, advance the clock 120 s and check no Analytics_Line, Notification, override or stage effect appears
    - Check Refresh frame, "Inlet clear" and "Report obstruction" are refused as haunt-engine defines, and "Acknowledge" and "Open Stations" on an open alert write no Event and no Notification (Property 6)
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.6, 23.11_
  - [ ] 11.4 Commit: Add after-transfer camera scenario

- [ ] 12. Missing media and timer exactness
  - [ ] 12.1 Write the missing media scenario in `tests/camera-missing-media.spec.ts`
    - In this scenario only, block the manifest and every clip file at the browser network layer
    - Check every stage line, Notification, alert, override and the tile with LIVE badge and caption appear at the same clock times as the media-present scenarios, with no visible error (Property 8)
    - _Requirements: 10.6, 10.7, 10.8, 10.9, 11.11, 23.12_
  - [ ] 12.2 Write the timer exactness scenario in `tests/camera-timers.spec.ts`
    - For each Story_Timer reachable without field-chat ("camera-stage-1", "camera-stage-4", "camera-stage-5-forced", "camera-motion-notification", "camera-intro-safety" through the tile) advance by less than its duration and check no effect, then advance the remainder and check the effect
    - Leave the two beat timers to field-chat's full timeline scenario and say so in the file header
    - _Requirements: 1.5, 1.6, 1.7, 10.10, 23.6_
  - [ ] 12.3 Commit: Add missing media and timer scenarios

- [ ] 13. Property scenario
  - [ ] 13.1 Write the fast-check scenario in `tests/camera-monotonic.spec.ts`
    - Drive the browser with random sequences of Refresh frame presses, visual check presses, chat messages (only when the launcher exists; skip them otherwise), navigation between Pages, clock advances and reloads
    - After every step before the Transfer check that no Analytics_Line, override cell, alert state or stage effect seen earlier has gone away (Property 1) and that Refresh frame stops writing once the sequence has started (Property 2)
    - Check the sequence start time is unchanged by repeated triggers (Property 3)
    - Keep the run count small enough to finish in the single `npm.cmd test`, start each run with `?fresh`, and play no sound
    - _Requirements: 2.10, 15.6, 15.9, 19.4, 23.2, 23.7, 23.13_
  - [ ] 13.2 Commit: Add camera monotonic property scenario

- [ ] 14. Copy review and final checkpoint
  - [ ] 14.1 Check camera copy and accessibility through the page
    - Confirm no camera text, tab title or attribute contains "ZOMBIE" in any case or an exclamation mark, no text tells the visitor to hide anything or act outside the page, and the dialog, buttons and video have accessible names
    - Fix any finding in `src/story/camera/` or the component
    - _Requirements: 9.6, 16.10, 22.2, 22.3, 22.4, 22.5, 22.6_
  - [ ] 14.2 Checkpoint: run `npm.cmd test` and `npm.cmd run build`
    - Write each command's output to `.tmp/` and read the files; do not rerun a command because no output came back
    - Fix failures in the owning module; confirm `npm.cmd test` is the only test script and no test-only hook exists in the app code
    - _Requirements: 21.7, 23.13_
  - [ ] 14.3 Commit: Pass camera checkpoint

- [ ] 15. Re-run the video scenarios after camera-media-pipeline
  - [ ] 15.1 After camera-media-pipeline has built `public/cam/*.mp4`, `ref_day.gif` and `manifest.json`, run `npm.cmd test` in `msedge` (or `chrome`) and confirm the scenarios in `camera-alert-and-repress`, `camera-reload` and `camera-timers` now check the real tile video: same clip and position at stage 2 to 3, intro once after reload then the Hold_Clip loop, `?v=` on clip URLs
    - Replace any fallback-only check that is no longer needed, keep the missing-media scenario intact, and fix any playback issue in `videoPool.ts`
    - Run `npm.cmd run build` once more and read the output from `.tmp/`
    - _Requirements: 9.3, 9.4, 10.2, 11.5, 23.8, 23.10, 23.14_
  - [ ] 15.2 Commit: Verify camera video scenarios with generated clips

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2"] },
    { "id": 4, "tasks": ["2.3"] },
    { "id": 5, "tasks": ["2.4"] },
    { "id": 6, "tasks": ["3.1"] },
    { "id": 7, "tasks": ["3.2"] },
    { "id": 8, "tasks": ["3.3"] },
    { "id": 9, "tasks": ["3.4"] },
    { "id": 10, "tasks": ["4.1"] },
    { "id": 11, "tasks": ["4.2"] },
    { "id": 12, "tasks": ["4.3"] },
    { "id": 13, "tasks": ["4.4"] },
    { "id": 14, "tasks": ["5.1"] },
    { "id": 15, "tasks": ["5.2"] },
    { "id": 16, "tasks": ["5.3"] },
    { "id": 17, "tasks": ["6.1"] },
    { "id": 18, "tasks": ["6.2"] },
    { "id": 19, "tasks": ["6.3"] },
    { "id": 20, "tasks": ["7.1"] },
    { "id": 21, "tasks": ["7.2"] },
    { "id": 22, "tasks": ["7.3"] },
    { "id": 23, "tasks": ["7.4"] },
    { "id": 24, "tasks": ["7.5"] },
    { "id": 25, "tasks": ["8.1"] },
    { "id": 26, "tasks": ["8.2"] },
    { "id": 27, "tasks": ["8.3"] },
    { "id": 28, "tasks": ["9.1"] },
    { "id": 29, "tasks": ["9.2"] },
    { "id": 30, "tasks": ["9.3", "9.4", "9.5", "9.6"] },
    { "id": 31, "tasks": ["9.7"] },
    { "id": 32, "tasks": ["10.1"] },
    { "id": 33, "tasks": ["10.2"] },
    { "id": 34, "tasks": ["10.3"] },
    { "id": 35, "tasks": ["10.4"] },
    { "id": 36, "tasks": ["11.1"] },
    { "id": 37, "tasks": ["11.2"] },
    { "id": 38, "tasks": ["11.3"] },
    { "id": 39, "tasks": ["11.4"] },
    { "id": 40, "tasks": ["12.1", "12.2"] },
    { "id": 41, "tasks": ["12.3"] },
    { "id": 42, "tasks": ["13.1"] },
    { "id": 43, "tasks": ["13.2"] },
    { "id": 44, "tasks": ["14.1"] },
    { "id": 45, "tasks": ["14.2"] },
    { "id": 46, "tasks": ["14.3"] },
    { "id": 47, "tasks": ["15.1"] },
    { "id": 48, "tasks": ["15.2"] }
  ]
}
```

