# Implementation Plan

## Overview

Console-foundation is implemented before this plan. Its Store (with `batch`), `logEvent`, `notify`, `addAssessment`, Action_Dispatcher (interceptors, `replaceOutcome(event)`, `setGuard`, `registerRecordDoor`), Shared_Modal functions, `NOTIFICATION_ACTIONS`, `purgeExists`, Playwright setup, fixtures and every npm dependency already exist. No task below scaffolds a project or installs a package; each one extends the foundation. Machine notes: run npm as `npm.cmd`; shell output is often lost, so redirect command output to a file under `.tmp/` (for example `npm.cmd test > .tmp/test.txt 2>&1`), wait, then read the file. Tests check behavior only through the Console in a real browser (Playwright, channel `msedge` then `chrome` by launch fallback, controlled clock, field chat route stubbed, `?fresh` at the start of every scenario), with fast-check driving the browser for property scenarios. No test imports an internal module. Commit tasks use the local git repository on `main` (author Cindel Vega is already configured), stage specific paths only, never stage any environment file other than `.env.example`, and write no co-author or tool-attribution lines.

## Tasks

- [x] 1. Story data files
  - [x] 1.1 Write the copy files for the self-acts, mini-scares, purge and notes
    - Create `src/story/engine/selfActs.ts` (the three fixed Self_Act definitions with their `via` lines, the B-5 $500 Assessment and the "Export completed" Notification of the first one), `miniScares.ts`, `purgeCopy.ts` (purge result, hold-closed result, the four Undo results, Purge_Job text, the fixed removal order 02:00 down to 18:00, Notification titles and texts), `noteCopy.ts` (rewrite suffix, board suffix, overwrite Notification) and `ladderCopy.ts`.
    - Files hold only literal strings, IDs, timings and amounts, typed; no logic.
    - Copy follows the requirement text exactly, with no exclamation marks and no instruction to the Visitor.
    - _Requirements: 34.9, 10.5, 10.6, 10.7, 11.1, 11.2, 11.3, 11.4, 11.7, 13.4, 14.3, 15.4, 15.6, 15.7, 15.8, 16.1, 18.2, 19.6_
  - [x] 1.2 Write the copy files for publish, handoff, ghost edit, swap, session summary and earlier sessions
    - Create `src/story/engine/publishCopy.ts`, `handoffCopy.ts`, `ghostCopy.ts`, `swapCopy.ts`, `sessionSummaryCopy.ts` and `earlierSessions.ts` (the seven rows of Requirement 25).
    - Keep the Release_Code "RL-2811" and the lines of Requirement 20 criteria 4, 7, 8 and 9 here.
    - _Requirements: 34.9, 20.1, 20.4, 20.7, 20.8, 20.9, 21.1, 21.2, 21.3, 22.3, 22.4, 23.5, 23.6, 24.2, 24.3, 24.8, 25.2_
  - [x] 1.3 Write the copy files for the parent inquiry, the Endgame and the S-0001 voice
    - Create `src/story/engine/parentCopy.ts` (ticket, three messages, Pole_Message), `endgameCopy.ts` (six-line logout result template, banner, subtitle, the two closing lines, the "Session transferred" text) and `s0001Lines.ts` (five own lines with their triggers, seven pool lines with their conditions).
    - _Requirements: 34.9, 26.1, 26.7, 26.8, 26.9, 26.10, 29.5, 29.8, 29.10, 29.11, 30.1, 31.2, 32.6, 32.7_
  - [x] 1.4 Commit: Add haunt engine story copy
    - Stage `src/story/engine/` only, then commit; write git output to `.tmp/commit-1.txt`.
    - _Requirements: 34.9_

- [x] 2. Engine Store slice and Timer_Scheduler
  - [x] 2.1 Extend StoreState with the engine slice
    - Add `src/lib/engine/storeSlice.ts` by declaration merging: `engine: EngineState` (tension, `heartbeatEverStarted`, `selfActs`, `ladder.fired`, `quietTicksSinceHoldClosed`, `miniScares`, `purge`, `note`, `swap`, `parent`, `s0001Voice`), `timers: TimerRecord[]`, and the inert read-only `cameraStage` (0), `luisGone` (false), `takeoverTime` (null), plus `NoteState.s0007GhostNote`.
    - Give every field its initial value, include the slice in persistence and make `?fresh` restore the initial Engine_State.
    - _Requirements: 1.4, 9.1, 9.9, 33.1, 33.2_
  - [x] 2.2 Build the Timer_Scheduler
    - Create `src/lib/engine/timerScheduler.ts` with `createTimerScheduler`, `registerTimerEffect`, `start`, `cancel`, `cancelAll`, `isPending`, `list` and `now`, using standard `setTimeout`, `clearTimeout` and `Date.now()` only.
    - Persist only the data half of each timer in `StoreState.timers`; keep effects in a process-wide registry; on boot run due timers in `startedAtMs` order and re-arm the rest with their remaining time. The Heartbeat is excluded from the generic restore.
    - Export the scheduler so Site_Camera and Field_Chat share it, and register the fixed names and durations of Requirement 8 criterion 4 as constants in the story files.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 9.3, 9.5_
  - [x] 2.3 Commit: Add the engine store slice and timer scheduler
    - Stage `src/lib/engine/` and the files changed in `src/lib/state/` by task 2.1 by exact path; write output to `.tmp/commit-2.txt`.
    - _Requirements: 8.1, 9.1_

- [x] 3. Record door and registration behind the dispatcher
  - [x] 3.1 Implement `record()` and Tension
    - Create `src/lib/engine/recordDoor.ts` with `record(code, station, ref, options?)`: one `store.batch` that writes the Event under S-0013 through `logEvent`, starts the Heartbeat if needed, adds one to Tension, arms the Self_Act and calls Advance, skipping only Advance for an LGO.
    - Create `bumpTension` as the only Tension writer besides the Heartbeat. Export `record` for Site_Camera and Field_Chat.
    - Generated Events (self-acts, assessments, purges, edits, mini-scares, HND, ACK, endgame rows) use `logEvent` and never `record()`.
    - Leave `ensureHeartbeatStarted`, `armSelfAct` and `advance` as imports from the modules of tasks 4 and 5; add temporary no-op exports there so this task compiles and is wired.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 3.1, 3.2, 3.3_
  - [x] 3.2 Create `initHauntEngine` and register the door, EventSpecs and handlers
    - Create `src/lib/engine/index.ts` with `initHauntEngine(deps)` and call it once from the Console boot, after the Store, dispatcher and scheduler exist.
    - Call `registerRecordDoor(record)`. Register the EventSpec of each recorded action with the field conventions of Requirement 2 criterion 16 (VAL "S6 11/28", EXP "* 11/28", PUB reference trimmed code or "blocked", RBK "S6 11/28" with "PJ-0193", SMS "—" with "#2041", AST with "WV-03", LGO "—").
    - Register `src/lib/engine/interceptors.ts` as the single place that binds interceptors and the two Base_Handlers (`undoPurge`, `revokeSharedAccess`) as later tasks add them, and register no Interceptor for `replyToInquiry`.
    - Check by hand in the browser that navigation, opening the chat and dismissing a Toast add no row.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13, 2.14, 2.15, 2.16_
  - [x] 3.3 Add the shared engine test helpers
    - Extend the foundation fixtures in `tests/` with helpers that open `/#/overview?fresh` with the controlled clock installed and the field chat route stubbed, advance the clock by a number of seconds, read Activity log rows, Notifications, Compliance rows and Result_Block text from the page, and press recorded actions through the real controls.
    - The launch fallback (`msedge`, then `chrome`) stays in the foundation fixture; do not add a second browser setup or another npm script.
    - _Requirements: 35.8, 35.13_
  - [x] 3.4 Commit: Add the record door and engine registration
    - Stage `src/lib/engine/recordDoor.ts`, `src/lib/engine/index.ts`, `src/lib/engine/interceptors.ts`, the Console boot file changed, and the test helper files by exact path; write output to `.tmp/commit-3.txt`.
    - _Requirements: 1.1, 2.13_

- [x] 4. Heartbeat and ladder skeleton
  - [x] 4.1 Build the ladder and Advance
    - Create `src/lib/engine/ladder.ts` with the fixed order maria, purge, note, handoff, ghost, swap, mail, list, a `registerLadderStep(step)` function and `advance()` in one `store.batch`: release the first due unfired step in order, mark it fired in the same batch, release at most one per call, and run a Quiet_Tick when no step is due.
    - Each step later supplies `isDue`, `relaxedIsDue` and `fire`; ids with no registered step are skipped until their task lands.
    - A step that throws stays unfired and is tried again by the next Advance.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_
  - [x] 4.2 Build the Quiet_Tick alternation
    - Create `src/lib/engine/quietTicks.ts`: Resident_Tick only while the Review_Hold is open; after it closes alternate Purge_Job_Tick and Resident_Tick, starting with a Resident_Tick; keep `quietTicksSinceHoldClosed` in the Engine_State.
    - Expose `registerResidentTick` and `registerPurgeJobTick` so the parent and purge tasks plug in.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
  - [x] 4.3 Build the Heartbeat
    - Create `src/lib/engine/heartbeat.ts`: `ensureHeartbeatStarted()` arms a 20 s timer once after the first Recorded_Action; the tick effect re-arms itself first, then, only while `isSharedModalOpen()` is false, runs one batch of `bumpTension(1)` and `advance()`.
    - On load, when `heartbeatEverStarted` is true, arm a full 20 s period. Stop and clear it at the Transfer through `cancelAll` (wired in task 15).
    - Replace the temporary exports of task 3.1 with the real ones.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 9.2, 8.4_
  - [x] 4.4 Commit: Add the escalation ladder and heartbeat
    - Stage `src/lib/engine/ladder.ts`, `quietTicks.ts`, `heartbeat.ts` and the edited `recordDoor.ts` by exact path; write output to `.tmp/commit-4.txt`.
    - _Requirements: 5.1, 4.1_

- [x] 5. Self-acting session
  - [x] 5.1 Implement the Self_Acts
    - Create `src/lib/engine/tensionAndSelfActs.ts`: `armSelfAct()` starts one 3 s timer when Tension is 2 or more, fewer than three Self_Acts are done and none is pending; `runNextSelfAct` runs in one batch and writes through `logEvent` under S-0013 with the `via` line, in the order EXP, QRY, PUB.
    - The first adds the B-5 $500 Assessment and the "Export completed" Notification with the new Event id; the third sends no alert, completes no runbook step and adds no Assessment. None changes Tension or calls Advance, and none is counted as the Show readings echo or the Swap click.
    - On load drop any pending Self_Act; the next Recorded_Action re-arms it. `cancelAll` at the Transfer stops it.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 9.3_
  - [x] 5.2 Test the Self_Acts
    - Playwright scenario: press three recorded actions, advance 3 s at a time and check the EXP row with the "click at (412, 288) · Export CSV" via line, the $500 B-5 row and the "Export completed" Notification, then the QRY row for "S7 11/28" and the PUB draft row, each exactly once and in order.
    - Add the fast-check scenario for Property 3 that drives random recorded actions and clock advances and checks at every step that the three via-signed rows appear in order, each at most once, with no more than one pending.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9_
  - [x] 5.3 Commit: Add the self-acting session
    - Stage `src/lib/engine/tensionAndSelfActs.ts` and the new test files by exact path; write output to `.tmp/commit-5.txt`.
    - _Requirements: 10.1_

- [x] 6. Mini-scares
  - [x] 6.1 Implement the four Mini_Scares
    - Create `src/lib/engine/miniScares.ts`: listen to `hashchange` from `initHauntEngine` for the first Inbox and Data review visits and start a named 2.5 s timer for each; the timer effect runs in one batch and marks the scare done.
    - Inbox: the "Session opened" Notification stamped "03:00". Data review: Event EV-000213 through `logEvent`, the S-0007 draft note and the "Draft restored" Notification with "Open notes".
    - Runbook updated: one `armRunbookUpdated()` guard with two arming sites (a Runbook visit 1.5 s after the Data review scare has run; the handoff answer, wired in task 12); it sets the step 9 mark by S-0001 and raises the Notification with "View runbook".
    - Show readings echo: register the `showReadings` Interceptor that writes EV-000214 on the first press with the same station and day. Task 14 extends this same Interceptor for the Swap.
    - Each scare runs once, in story order, even if the Visitor leaves the Page first; none changes Tension. On load restart a pending scare with its full duration.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 8.4, 9.5_
  - [x] 6.2 Test the Mini_Scares
    - Playwright scenario: open Inbox, advance 2.5 s, check the Notification; open Data review, check EV-000213, the draft note and the Notification; open Runbook, advance 1.5 s, check "Runbook updated" and step 9; press Show readings and check EV-000214.
    - Check that leaving a Page before the timer ends still runs the scare, that no scare repeats on revisits, and that advancing less than the timer shows nothing.
    - Add the fast-check scenario for Property 4 over random visits, presses and reloads.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.7, 11.8, 11.9, 11.10, 11.11, 8.5_
  - [x] 6.3 Commit: Add the mini-scares
    - Stage `src/lib/engine/miniScares.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-6.txt`.
    - _Requirements: 11.9_

- [x] 7. Validate series, the Purge and the Review_Hold
  - [x] 7.1 Implement the Validate series Purge
    - Create `src/lib/engine/purge.ts` with the `validateSeries` Interceptor registered with `replaceOutcome((valEvent) => ...)`: in one batch show the Validator report; when the station is S6, the day 11/28 and `purgeExists` is false, write the DEP "−1 h (03:00)" and HLD "−2 h" Events with the VAL id as reference, add the B-1 $750 Assessment, remove 03:00 and hold 04:00 and 05:00 in the Series_Overlay, set `purgeExists`, store Tension for the purge step, write the purge result with an "Undo purge" action and `showsCharts`, and raise "1 hour purged · S6 11/28" with "Undo".
    - A second Validate on S6 11/28 shows the report and writes a VAL Event with no purge and no Assessment. Any other station or day shows the report and writes a VAL Event with no purge and no Assessment.
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 13.10, 12.1, 12.10, 17.3_
  - [x] 7.2 Implement the purge Ladder_Step
    - Register the `purge` step: due when the Purge has been applied and Tension is at least 2 above the stored value (relaxed: `purgeExists`). Its `fire` removes 04:00 and 05:00, writes one DEP "−2 h", adds the B-1 $1,500 Assessment, rewrites the purge result, raises "Review hold closed" with "View", records the hold as closed and starts the alternation.
    - _Requirements: 6.2, 6.10, 14.1, 14.2, 14.3, 14.4, 14.5, 12.2_
  - [x] 7.3 Test Validate series and the hold
    - Playwright scenario for Requirement 35 criterion 9: purge result text with the three Event ids, "Purged" and "On hold" marks, DEP, HLD and LDA rows, the "1 hour purged · S6 11/28" Notification, the hold-closed result after the clock advance that releases the step, and no new Assessment on a second Validate.
    - Add the fast-check scenario for Property 6: random Validate presses on every other station and day add no Assessment and remove no hour of S6 11/28.
    - _Requirements: 35.9, 13.4, 14.3, 13.9, 12.10, 17.3_
  - [x] 7.4 Commit: Add the Validate series purge and review hold
    - Stage `src/lib/engine/purge.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-7.txt`.
    - _Requirements: 13.1, 14.1_

- [x] 8. Undo purge and the Purge_Job
  - [x] 8.1 Implement Undo purge and the Purge_Job tick
    - In `purge.ts` add `undoPurgeBaseHandler` (registered for `undoPurge`): in one batch open Data review for S6 11/28, count the attempt, compose the four result texts of Requirement 15 (restore 03:00 as 61 from the S7 channel; window closed; snapshot locked; "restored 0 of N" with N computed from the missing hours), raise "Rollback applied" or "Rollback failed", then run exactly one `runPurgeJobTick()`.
    - `runPurgeJobTick` removes the next present hour of 02:00, 01:00, 00:00, 23:00 down to 18:00, writes DEP with "PJ-0193", adds the B-1 $750 Assessment, raises "Purge job PJ-0193" with "Undo", and stops after 18:00. Register it with `registerPurgeJobTick` so Quiet_Ticks use it. Undo adds no Assessment of its own and never restores 04:00 and 05:00 after the hold closed.
    - Make the Validator source line list 03:00, 06:00, 07:00 and 08:00 when 03:00 is restored.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8, 15.9, 15.10, 15.11, 15.12, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 12.3, 12.9, 14.6_
  - [x] 8.2 Test Undo purge and the Purge_Job
    - Playwright scenario for Requirement 35 criterion 10: each attempt text in order, one DEP row with "PJ-0193" and one $750 Assessment per tick while hours remain, "Purge job PJ-0193" Notifications, "Not enough data" in the Alerts Preview once fewer than 18 hours remain, and nothing added after 18:00 is removed.
    - Add the fast-check scenario for Property 12: after a random number of ticks, N in a fourth or later result equals the hours missing from the Hourly readings table.
    - _Requirements: 35.10, 15.8, 16.5, 16.6, 16.8_
  - [x] 8.3 Commit: Add undo purge and the purge job
    - Stage `src/lib/engine/purge.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-8.txt`.
    - _Requirements: 15.1, 16.1_

- [x] 9. Export CSV
  - [x] 9.1 Implement the Export CSV Interceptor and test it
    - Register the `exportCsv` Interceptor with `replaceOutcome((event) => ...)`: in one batch add the B-5 $500 Assessment and show "Export EV-… ready · 7 columns, 24 rows (11/28). $500 assessed under B-5." for the chosen day, with no download.
    - Playwright scenario: press Export CSV for two days and check the EXP row station "* 11/22" style, the result text with the Event id, the LDA row and the Compliance total.
    - _Requirements: 17.1, 17.2, 12.4, 12.8, 12.13_
  - [x] 9.2 Commit: Add the export interceptor
    - Stage `src/lib/engine/` files changed and the new test by exact path; write output to `.tmp/commit-9.txt`.
    - _Requirements: 17.1_

- [x] 10. Notes
  - [x] 10.1 Implement the Save note rules and the note Ladder_Step
    - Create `src/lib/engine/notes.ts`: the `saveNote` Interceptor rewrites `ctx.payload.text` in place before the Record_Door runs (final period set to "." and " I never logged out. I didn't dare." appended when Tension is 2 or more, otherwise unchanged), keeps one S-0013 note, writes the meta "today · HH:MM · EV-…" and stores Tension at the first save; empty text does nothing and writes no Event.
    - Register the `note` step: due when a note was saved and Tension is above the stored value (relaxed: a note was saved). Its `fire` in one batch removes the S-0012 and S-0007 notes, adds the board suffix to the S-0013 meta, adds the S-0007 note with the S-0013 text and "03/14/2019 · 03:00 · EV-000213", sets the NOT reference to "replaces EV-004811", adds the B-3 $1,500 Assessment and raises "Note replaced another user's record" with "View". Later saves replace the note without the suffix, with an empty reference and no Assessment.
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 6.3, 6.11, 12.5_
  - [x] 10.2 Test the notes behavior
    - Playwright scenario: save a note with low and with high Tension and check the stored text, save again after the overwrite and check no suffix, no Assessment and an empty reference.
    - Add the fast-check scenario for Property 11: for random texts and random numbers of earlier recorded actions and clock ticks, the suffix appears if and only if Tension was already 2 or more, and the S-0007 note equals the stored text.
    - _Requirements: 18.2, 18.3, 18.4, 19.3, 19.7_
  - [x] 10.3 Commit: Add note rewriting and overwrite
    - Stage `src/lib/engine/notes.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-10.txt`.
    - _Requirements: 18.2, 19.1_

- [x] 11. Publish alert
  - [x] 11.1 Implement the Publish alert Interceptor
    - Create `src/lib/engine/publish.ts`: `publishAlert` with `replaceOutcome((event) => ...)`. Require "RL-2811" (trimmed, upper-cased) while the S6 11/28 series holds S7-channel or edited hours; otherwise set the PUB reference to "blocked", add nothing and leave step 7 open, with the "Alert not sent" result.
    - A charged alert adds the B-4 $10,000 Assessment, the S7-hours and edited-hour lines, "$10,000 assessed under B-4." before "A sent alert cannot be recalled." and the bad Notification text. S1 to S5 need no code and add no Assessment. A series that is not valid publishes with "—" in the Content line.
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 20.9, 20.10, 20.11, 20.12, 20.13, 12.7_
  - [x] 11.2 Test publish gating
    - Playwright scenario for the blocked, charged and free results and Notification categories.
    - Add the fast-check scenario for Property 7: random stations and release-code strings (case and whitespace variants of "RL-2811" and unrelated strings) block if and only if the rule says so.
    - _Requirements: 20.1, 20.2, 20.3, 20.5, 20.6, 20.12_
  - [x] 11.3 Commit: Add publish alert gating
    - Stage `src/lib/engine/publish.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-11.txt`.
    - _Requirements: 20.1_

- [x] 12. Session handoff and the reopen on reload
  - [x] 12.1 Implement the handoff step
    - Create `src/lib/engine/handoff.ts` with `buildHandoffRequest()` (title, body, buttons "Deny" and "Allow", `dismissal: "buttonOnly"`) and the `handoff` step: due when Tension is 4 or more; `fire` calls `openSharedModal(buildHandoffRequest())` inside the Advance batch.
    - `grantHandoff(label)` in one batch writes the HND Event "granted" with the button name through `logEvent`, sets `sharedControl`, raises "Handoff accepted" and calls `armRunbookUpdated()`; Tension stays unchanged.
    - Confirm the session button "S-0013 · shared" and the tab title "DataOps · S-0001" follow from the foundation's reading of `sharedControl`.
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8, 21.9, 6.4, 6.12, 11.6, 3.2_
  - [x] 12.2 Reopen the Handoff_Dialog on load
    - Add `reopenHandoffIfPending()` to `handoff.ts` and call it last in `initHauntEngine`, after the persisted timers are restored and the Heartbeat is re-armed: when the Transfer has not started, `engine.ladder.fired.handoff` is true and the Event_Log holds no HND Event, call `openSharedModal(buildHandoffRequest())` in one batch.
    - It writes no Event, raises no Notification and leaves Tension unchanged. While the dialog is open the Heartbeat effect is skipped, and no Runbook updated timer starts until a button is pressed.
    - _Requirements: 9.11, 9.12, 4.3, 11.6, 21.4_
  - [x] 12.3 Test the handoff with Deny, Allow and a reload
    - Playwright scenario for Requirement 35 criterion 5, run once with "Deny" and once with "Allow": dialog text and buttons, the HND row, "Handoff accepted", "S-0013 · shared" and the tab title.
    - Add the reload check of Requirement 35 criterion 11 for the open dialog: reload while it is open and check the same title, body and buttons, no HND row and no Notification on the reload, 20 s of clock with no ladder effect and no "Runbook updated", then a button press writes the HND row and the Notification once, "Runbook updated" appears 5 s after the press and not before, and a further reload does not reopen it.
    - _Requirements: 35.5, 35.11, 9.11, 9.12, 21.1, 21.2, 21.3, 21.5, 21.7, 21.8_
  - [x] 12.4 Commit: Add the session handoff and its reload recovery
    - Stage `src/lib/engine/handoff.ts`, `index.ts`, `miniScares.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-12.txt`.
    - _Requirements: 21.1, 9.11_

- [x] 13. Ghost edit
  - [x] 13.1 Implement the ghost step
    - Create `src/lib/engine/ghostEdit.ts` and register `ghost`: due when Tension is 5 or more and hour 19:00 of the S6 11/28 Effective_Series has a value. `fire` in one batch sets the override 58.4, writes the EDT Event "52.3 → 58.4", adds the B-2 $5,000 Assessment, appends the DI-2026-0193 incident to `openIncidents` and raises "Data integrity incident DI-2026-0193".
    - When 19:00 has no value the step is not due and Advance moves on to the next step.
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5, 6.5, 6.13, 12.6_
  - [x] 13.2 Commit: Add the ghost edit
    - Stage `src/lib/engine/ghostEdit.ts` and the changed `interceptors.ts` by exact path; write output to `.tmp/commit-13.txt`.
    - _Requirements: 22.1_

- [x] 14. Swap
  - [x] 14.1 Implement the Swap
    - Create `src/lib/engine/swap.ts` and register `swap`: due when Tension is 6 or more; `fire` arms `engine.swap.armed`.
    - Extend the `showReadings` Interceptor of task 6 so that, while armed and checked before the echo logic, it calls `ctx.cancel()` and in one batch calls `record("EXP", "* 11/28", "", { via: "click at (412, 288) · Export CSV" })`, adds the B-5 $500 Assessment, shows the export result with no charts and no table, raises "Export completed" with "View" and disarms. No QRY row and no EV-000214 for that click; later presses run as before.
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7, 23.8, 6.6, 6.14, 12.4_
  - [x] 14.2 Commit: Add the swap
    - Stage `src/lib/engine/swap.ts`, `miniScares.ts` and the changed `interceptors.ts` by exact path; write output to `.tmp/commit-14.txt`.
    - _Requirements: 23.1_

- [x] 15. Session summary and earlier sessions
  - [x] 15.1 Implement the Session_Summary mail
    - Create `src/lib/engine/sessionSummary.ts` and register `mail`: due when the Assessment_Ledger holds 2 or more (relaxed: 1 or more). `fire` in one batch pushes the mail onto `sentMails` with the sender line and local time, picks the sentence for removed hours, the ghost edit or the restricted export, builds the closing sentence with or without DI-2026-0193, and raises "Session summary sent".
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7, 24.8, 6.7, 6.15_
  - [x] 15.2 Implement the earlier sessions list
    - Create `src/lib/engine/earlierSessions.ts` and register `list`: due when `maria` has fired and the ledger holds 1 or more. `fire` sets the seven rows and raises "Compliance updated" with "View".
    - _Requirements: 25.1, 25.2, 25.3, 6.8, 6.16_
  - [x] 15.3 Commit: Add the session summary and earlier sessions
    - Stage `src/lib/engine/sessionSummary.ts`, `earlierSessions.ts` and the changed `interceptors.ts` by exact path; write output to `.tmp/commit-15.txt`.
    - _Requirements: 24.1, 25.1_

- [x] 16. Parent inquiry and resident ticks
  - [x] 16.1 Implement the parent ticket and the maria step
    - Create `src/lib/engine/parentInquiry.ts` and register `maria`: due when Tension is 2 or more (relaxed: always). `fire` in one batch adds ticket #2041 "Maria Ramírez" with the role "Parent · Westside Elementary", sets `parentInquiryStarted`, seeds the queue with the three messages, raises "New inquiry #2041" with "Open inbox" and starts the 3 s first-message timer.
    - `deliverParentMessage` adds the message signed with the local time and raises "Inquiry #2041 · Maria Ramírez" with "Open inbox". The Inbox shows "Maria Ramírez is typing…" until the first message. On load during typing the first message arrives 3 s after the load.
    - _Requirements: 26.1, 26.2, 26.3, 26.4, 26.5, 26.6, 26.7, 26.8, 26.9, 26.11, 26.12, 6.1, 6.9, 9.4, 8.4_
  - [x] 16.2 Implement the Resident_Tick
    - Register `runResidentTick` with `registerResidentTick`: apply one `applyResidentStep` to the Live_Values, deliver the next queued message, and splice in the Pole_Message once ahead of the queue on the first tick after `cameraStage` reaches 1.
    - Add `deliverAllRemainingParentMessages` for the Endgame, including the Pole_Message when the stage is 1 or higher.
    - _Requirements: 26.10, 27.1, 27.2, 27.3, 27.4, 27.5, 28.5, 28.6, 7.3_
  - [x] 16.3 Test the parent inquiry and live values
    - Playwright scenario: reach the maria step, check the typing line, the first message 3 s later, then messages two and three on later Resident_Ticks, the S6 "Under review" cell and map label, and that no Pole_Message appears while the camera stage is 0.
    - Add the fast-check scenario for Property 9: over many ticks each of S1 to S5 never decreases and stops at its last step value.
    - The Pole_Message half of Property 13 needs Site_Camera to set the stage; its check is added to the site-camera suite and is not driven here.
    - _Requirements: 26.2, 26.3, 26.4, 26.7, 26.8, 26.9, 26.12, 27.4, 27.5_
  - [x] 16.4 Commit: Add the parent inquiry and resident ticks
    - Stage `src/lib/engine/parentInquiry.ts`, `index.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-16.txt`.
    - _Requirements: 26.1, 27.1_

- [x] 17. Endgame and the Transfer
  - [x] 17.1 Implement the Endgame
    - Create `src/lib/engine/endgame.ts` with `runEndgame(lgoEvent)` in one `store.batch`: release pending steps in ladder order with `relaxedIsDue`, never handoff, ghost or swap, and without the one-step limit; deliver every remaining parent message; complete runbook step 9; null every hour of every station and day in `readings.json` through the Series_Overlay; delete every saved note; keep every Event and Assessment.
    - Write the S-0001 LGO "OK" and DEL "2817 days" rows through `logEvent`; set the Activity log subtitle, `signedOut` with the six-line result, the endgame banner and `transferredSession`; raise "Logged out"; give the two closing lines through the terminal sink when `luisGone`, otherwise raise the two S-0001 Notifications stamped "03:00"; open the "Logged out" Shared_Modal with "OK".
    - After the batch run `scheduler.cancelAll()` and set `location.hash` to `#/signed-out`.
    - _Requirements: 28.1, 28.2, 28.3, 28.4, 28.5, 28.6, 28.7, 29.1, 29.2, 29.3, 29.4, 29.5, 29.6, 29.7, 29.8, 29.9, 29.10, 29.11, 29.12, 29.13, 30.1, 30.3_
  - [x] 17.2 Bind Log out and Revoke shared access
    - Register the `logOut` Interceptor with `replaceOutcome((lgoEvent) => runEndgame(lgoEvent))` and the `revokeSharedAccess` Base_Handler as `({ event }) => runEndgame(event)`. Both rely on the LGO Event the door already wrote and write none of their own.
    - Make the Advance skip for LGO and the Endgame cancel of a Self_Act timer armed by that LGO work together.
    - _Requirements: 28.1, 28.7, 1.3, 10.10, 2.11_
  - [x] 17.3 Add the Transfer guard and the reload after the Transfer
    - Call `setGuard` once from `initHauntEngine`: while `transferredSession.active`, refuse with the "Session transferred" warn Notification; otherwise allow. Acknowledge, Toast dismissal, navigation and the trapped terminal are not dispatched, so the guard never sees them.
    - Stop the Heartbeat and start no timer after the Transfer; on load after the Transfer start no timer and refuse every action. Leave the trapped terminal to Field_Chat.
    - _Requirements: 4.6, 8.6, 9.8, 10.10, 30.2, 30.4, 30.5, 30.6, 31.1, 31.2, 31.3, 31.4, 31.5_
  - [x] 17.4 Test Log out, Revoke and the post-Transfer behavior
    - Playwright scenarios for Requirement 35 criteria 6 and 7: the "Logged out" modal, the Signed out Page, the endgame banner, the changed session text and "Session transferred" after a further action, through each exit.
    - Add the fast-check scenario for Property 8 (nothing changes after the Transfer, Acknowledge and navigation still work) and for Property 10 (the relaxed release over random prerequisite-respecting prefixes).
    - _Requirements: 35.6, 35.7, 28.2, 28.3, 28.4, 30.6, 31.1, 31.2, 31.3, 31.4_
  - [x] 17.5 Commit: Add the endgame and the transferred session
    - Stage `src/lib/engine/endgame.ts`, `index.ts`, the changed `interceptors.ts` and the new test files by exact path; write output to `.tmp/commit-17.txt`.
    - _Requirements: 28.1, 30.1_

- [x] 18. Voice of S-0001
  - [x] 18.1 Implement the S-0001 voice selection and sink
    - Create `src/lib/engine/s0001Voice.ts`: `selectLine(trigger, snapshot)` returns the own line when unused, else the next unused pool line whose condition holds, else null; `onRecordedAction` queues the line only after `takeoverTime` exists and flushes after the 8 s `s0001-voice-start` timer; `registerTerminalLineSink(fn)` is exported for Field_Chat with a no-op default.
    - Call it from the recorded-action paths that have own lines (visual check, saved note, Undo that restored 03:00, published alert) and use the Endgame lines in place of a pool line after the Takeover.
    - On load after the Takeover and before the Transfer give the line "It reloaded the page. What's deleted stays deleted. So do the charges."; before the Takeover give none.
    - _Requirements: 32.1, 32.2, 32.3, 32.4, 32.5, 32.6, 32.7, 32.8, 32.9, 9.6, 9.7, 8.4, 33.4_
  - [x] 18.2 Confirm the engine interfaces
    - Check that `record`, `registerTerminalLineSink`, the shared scheduler, `purgeExists`, `transferredSession`, `cameraStage`, `luisGone` and `takeoverTime` are exported as the design's interface table lists, and that the engine contains no camera stage, video, chat widget or model call.
    - The voice behavior itself has no visible surface until Field_Chat exists; its tests belong to the field-chat suite, and this suite only confirms that no line is queued before a Takeover.
    - _Requirements: 33.1, 33.2, 33.3, 33.4, 33.5, 33.6, 33.7, 1.6_
  - [x] 18.3 Commit: Add the S-0001 voice
    - Stage `src/lib/engine/s0001Voice.ts`, `index.ts` and the changed `endgame.ts` by exact path; write output to `.tmp/commit-18.txt`.
    - _Requirements: 32.1_

- [x] 19. Cross-cutting behavior tests
  - [x] 19.1 Test the full ladder order
    - Playwright scenario for Requirement 35 criterion 1: scripted recorded actions and 20 s clock steps; check that the eight visible markers appear in ladder order, each once, and that an effect whose condition is not met does not block a later effect whose condition is met.
    - Add the Heartbeat checks here: no tick effect before the first recorded action, and no effect while the Shared_Modal is open.
    - _Requirements: 35.1, 4.1, 4.2, 4.3, 4.5, 5.2, 5.4, 5.5, 5.7_
  - [x] 19.2 Test one effect per step and the recorded-action events
    - Add the fast-check scenario for Property 1 and Requirement 35 criterion 3: between observations separated by one action or one 20 s period at most one ladder marker appears, except across Log out and Revoke.
    - Add the fast-check scenario for Property 2: random Show readings, Validate series, Export CSV and Publish alert on random stations and days each write one row with the fields of Requirement 2 criterion 16, and navigation, dialogs and Toast dismissal add none.
    - _Requirements: 35.3, 5.3, 5.8, 1.7, 2.12, 2.16_
  - [x] 19.3 Test ledger integrity
    - Add the fast-check scenario for Property 5 and Requirement 35 criteria 2 and 4: random Validate, note, publish, export, Undo and clock advances; at every step before the Transfer each Assessments row has a matching LDA row under S-0013 and the Compliance total equals the sum of the table; after the Endgame the Signed out result shows that total and the deleted note count.
    - _Requirements: 35.2, 35.4, 12.8, 12.11, 12.12, 12.13_
  - [x] 19.4 Test reload in the middle of the story
    - Playwright scenario for Requirement 35 criterion 11 without `?fresh`: shown ladder effects, Assessments and the hold state persist; no effect repeats; the Heartbeat effect lands 20 s after the reload and not before; a pending Self_Act waits for the next action; the first parent message arrives 3 s after a reload during typing; a pending Mini_Scare restarts with its full duration; after a reload following the Transfer no timer effect appears and every action shows "Session transferred".
    - The open-dialog clauses are checked in task 12.3; the terminal-line clause belongs to the field-chat suite.
    - _Requirements: 35.11, 9.1, 9.2, 9.3, 9.4, 9.5, 9.8_
  - [x] 19.5 Test the `?fresh` reset and the test script
    - Playwright scenario for Requirement 35 criterion 12: reach a state with Notifications, Assessments and Events, reopen with `?fresh`, and check the initial state, the cleaned address and that 60 s of clock with no action produces no ladder effect.
    - Confirm `package.json` keeps the single `test` script and the suite runs silently with no sound; add no other test script.
    - _Requirements: 35.12, 35.13, 9.9_
  - [x] 19.6 Commit: Add the engine behavior test suite
    - Stage the new files under `tests/` by exact path; write output to `.tmp/commit-19.txt`.
    - _Requirements: 35.1, 35.13_

- [x] 20. Final checkpoint
  - [x] 20.1 Run the whole suite and the production build
    - Run `npm.cmd test > .tmp/test-final.txt 2>&1`, wait, then read the file; fix every failure with the smallest change that restores the requirement and run again.
    - Run `npm.cmd run build > .tmp/build-final.txt 2>&1`, wait, then read the file; fix every type or build error.
    - Confirm no rendered text, title or attribute holds the word "ZOMBIE" and no copy holds an exclamation mark.
    - _Requirements: 35.13, 34.1, 34.5_
  - [x] 20.2 Commit: Fix issues found by the final checkpoint
    - Only if task 20.1 changed files: stage those files by exact path and commit; write output to `.tmp/commit-20.txt`. Otherwise record that nothing needed a commit.
    - _Requirements: 35.13_

## Notes

- Tests are required, not optional. Each feature task is followed by the scenario that checks it; the cross-cutting scenarios sit in task 19.
- The design's correctness properties are covered as follows: Property 1 in 19.1 and 19.2, Property 2 in 19.2, Property 3 in 5.2, Property 4 in 6.2, Property 5 in 19.3, Property 6 in 7.3, Property 7 in 11.2, Property 8 and Property 10 in 17.4, Property 9 in 16.3, Property 11 in 10.2, Property 12 in 8.2. Property 13 is driven by the site-camera suite because it needs the camera stage.
- A step that needs a later spec's interface (the camera stage, Luis_Gone, the terminal) is built against the inert fields of task 2.1 and is tested end to end by that spec's suite.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["2.1"] },
    { "id": 5, "tasks": ["2.2"] },
    { "id": 6, "tasks": ["2.3"] },
    { "id": 7, "tasks": ["3.1"] },
    { "id": 8, "tasks": ["3.2"] },
    { "id": 9, "tasks": ["3.3"] },
    { "id": 10, "tasks": ["3.4"] },
    { "id": 11, "tasks": ["4.1"] },
    { "id": 12, "tasks": ["4.2"] },
    { "id": 13, "tasks": ["4.3"] },
    { "id": 14, "tasks": ["4.4"] },
    { "id": 15, "tasks": ["5.1"] },
    { "id": 16, "tasks": ["5.2"] },
    { "id": 17, "tasks": ["5.3"] },
    { "id": 18, "tasks": ["6.1"] },
    { "id": 19, "tasks": ["6.2"] },
    { "id": 20, "tasks": ["6.3"] },
    { "id": 21, "tasks": ["7.1"] },
    { "id": 22, "tasks": ["7.2"] },
    { "id": 23, "tasks": ["7.3"] },
    { "id": 24, "tasks": ["7.4"] },
    { "id": 25, "tasks": ["8.1"] },
    { "id": 26, "tasks": ["8.2"] },
    { "id": 27, "tasks": ["8.3"] },
    { "id": 28, "tasks": ["9.1"] },
    { "id": 29, "tasks": ["9.2"] },
    { "id": 30, "tasks": ["10.1"] },
    { "id": 31, "tasks": ["10.2"] },
    { "id": 32, "tasks": ["10.3"] },
    { "id": 33, "tasks": ["11.1"] },
    { "id": 34, "tasks": ["11.2"] },
    { "id": 35, "tasks": ["11.3"] },
    { "id": 36, "tasks": ["12.1"] },
    { "id": 37, "tasks": ["12.2"] },
    { "id": 38, "tasks": ["12.3"] },
    { "id": 39, "tasks": ["12.4"] },
    { "id": 40, "tasks": ["13.1"] },
    { "id": 41, "tasks": ["13.2"] },
    { "id": 42, "tasks": ["14.1"] },
    { "id": 43, "tasks": ["14.2"] },
    { "id": 44, "tasks": ["15.1"] },
    { "id": 45, "tasks": ["15.2"] },
    { "id": 46, "tasks": ["15.3"] },
    { "id": 47, "tasks": ["16.1"] },
    { "id": 48, "tasks": ["16.2"] },
    { "id": 49, "tasks": ["16.3"] },
    { "id": 50, "tasks": ["16.4"] },
    { "id": 51, "tasks": ["17.1"] },
    { "id": 52, "tasks": ["17.2"] },
    { "id": 53, "tasks": ["17.3"] },
    { "id": 54, "tasks": ["17.4"] },
    { "id": 55, "tasks": ["17.5"] },
    { "id": 56, "tasks": ["18.1"] },
    { "id": 57, "tasks": ["18.2"] },
    { "id": 58, "tasks": ["18.3"] },
    { "id": 59, "tasks": ["19.1"] },
    { "id": 60, "tasks": ["19.2"] },
    { "id": 61, "tasks": ["19.3"] },
    { "id": 62, "tasks": ["19.4"] },
    { "id": 63, "tasks": ["19.5"] },
    { "id": 64, "tasks": ["19.6"] },
    { "id": 65, "tasks": ["20.1"] },
    { "id": 66, "tasks": ["20.2"] }
  ]
}
```
