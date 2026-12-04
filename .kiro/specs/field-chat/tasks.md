# Implementation Plan

## Overview

Console-foundation, haunt-engine and site-camera are implemented before this spec: the Store, dispatcher, Timer_Scheduler, camera, Playwright setup and every npm dependency already exist. Nothing here scaffolds or installs anything. The plan builds the story data and slice, the engine, the widget, the live replies, the Takeover and trapped terminal, the route and its HTTP tests, the end-to-end story scenarios and a final checkpoint. Each feature group is followed by the scenarios that check it and by a commit.

## Tasks

- [x] 1. Seams, story data and the persisted slice
  - [x] 1.1 Verify the seams this spec plugs into
    - Search `src/lib/state`, `src/lib/engine` and `src/lib/camera` for: the function that completes runbook step 5, the Top_Bar open function for the chat, `registerTerminalLineSink`, `subscribeStageReached`, `registerTimerEffect`, the shared `scheduler`, and the Console boot order.
    - Where a seam exists under another name, adopt that name in the design's modules; where the Top_Bar or the step-5 function has no seam yet, add the smallest one (`completeRunbookStep5()`, `registerChatOpener(fn)` and `openChat()` in `src/lib/state/`) and point the Top_Bar button at it.
    - Check that the scheduler's restore of persisted records runs after every `init*` call; if it runs inside `initHauntEngine`, move that call to the end of boot.
    - Write a short note of what was found and changed in the commit body of task 1.4.
    - _Requirements: 3.1, 6.5, 6.8, 13.2, 16.1, 10.13_
  - [x] 1.2 Create the story data under `src/story/fieldchat/`
    - `copy.ts`: Intro_Line, status lines for each mode, placeholders and button labels for each mode, avatar text, panel and badge labels.
    - `beats.ts`: the five Beats in Beat_Order with their exact lines.
    - `fallbacks.ts`: the ordered rules with phases, keywords and replies.
    - `takeover.ts`: "I did it.", "Check the sensors.", "He can't answer you." and "…".
    - `facts.ts`: `place`, `analyst`, `inlet_check` and `camera_now` by camera stage (stages 2 and 3 share one entry).
    - `timings.ts`: every duration and limit named in Requirements 1.5, 9.3, 18.5, 21.10 and 23.1.
    - Literals and numbers only, no logic; copy has no exclamation mark and no word "ZOMBIE".
    - _Requirements: 1.2, 4.3, 4.4, 4.5, 4.6, 11.1, 11.2, 11.3, 11.4, 11.5, 14.3, 14.4, 14.5, 14.6, 15.2, 15.4, 15.6, 17.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 19.9, 19.10, 20.4, 20.5, 27.1_
  - [x] 1.3 Add the types, the slice and the selectors
    - `types.ts`, `storeSlice.ts` (declaration merging of `StoreState.fieldChat` with the defaults of the design), `clock.ts` (`nowMs` from the scheduler, `formatHHMM`), `selectors.ts` (`phaseOf`, `typingActive`, `silentWindowOpen`, `chatMode`, `statusLine`, `peekModel`).
    - Confirm the slice is persisted with the rest of the Store and reset by `?fresh`.
    - _Requirements: 1.4, 1.8, 1.9, 4.3, 4.4, 5.2, 7.3, 7.4, 14.1, 15.2, 15.3, 17.2, 25.1_
  - [x] 1.4 Commit: Add field chat story data, types and store slice
    - Stage only `src/story/fieldchat/`, `src/lib/fieldchat/` and any seam files changed in 1.1.

- [x] 2. Chat engine: queue, beats, silence step and reconcile
  - [x] 2.1 Implement the Typing_Queue (`queue.ts`)
    - `typingDelayMs` (1100 + 40 per code point), `enqueue`, `pump`, the `chat-line-typing` effect that appends the head and removes it in one batch, `appendLuisMessage` with the unread rule.
    - _Requirements: 5.1, 5.6, 8.1, 8.3, 8.4, 9.1, 9.2, 9.3, 9.4, 9.5, 9.7, 9.8, 25.3_
  - [x] 2.2 Implement beats, Phase and the Beat signals (`beats.ts`)
    - `releaseDueBeats` with the release table, `releaseBeat`, `onBeatEnd` writing `beatSignals.walk` and `beatSignals.who` once, `phaseOf`.
    - Release adds no Event, no Notification and leaves Tension unchanged.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.6, 10.8, 10.9, 10.10, 10.11, 10.12, 10.14, 12.1, 12.2, 12.3, 14.1_
  - [x] 2.3 Implement the Silence_Step and the end of the dialogue (`silence.ts`)
    - `chat-silence` then `chat-silence-typing`, `luisGone` and `luisGoneAt` set once, and `endDialogueIfStageFive` (remove Beat lines, stop timers, set `luisGone`, keep shown lines and queued replies).
    - _Requirements: 12.4, 12.5, 12.6, 12.7, 12.8, 13.3, 13.4, 13.7_
  - [x] 2.4 Implement `reconcile` and the timer table (`reconcile.ts`)
    - Level-triggered, re-entrancy-safe, runs in `store.batch`; `ensureTimers` makes the pending `chat-*` timers equal the wanted set; `chat-hello` derives from `firstVisitTime` and has no fallback start; register every timer effect through `registerTimerEffect`.
    - _Requirements: 1.3, 1.5, 1.6, 1.7, 10.5, 10.6, 10.7, 25.6_
  - [x] 2.5 Wire `initFieldChat` and `bootFieldChat` into the Console boot
    - `initFieldChat` registers effects, the Store subscription and the `subscribeStageReached` subscription; `bootFieldChat` deletes persisted `chat-*` timer records, re-bases pending answer due times, then calls `reconcile` before the scheduler restores its records.
    - Boot adds no Notification, no line, and no S-0001 line before the Takeover.
    - _Requirements: 1.1, 10.13, 13.2, 25.2, 25.4, 25.5, 25.7, 25.9, 25.10_
  - [x] 2.6 Commit: Add the field chat engine
    - Stage `src/lib/fieldchat/` and the changed boot file only.

- [x] 3. Chat widget
  - [x] 3.1 Build the Launcher and the Unread_Badge
    - Pill with gradient, violet border and glow, avatar "LO", text "Field chat", badge `#ef4444`; avatar-only at 820 px or less; `aria-expanded`, `aria-controls`, accessible names; glow pulse uses `--motion-scale`.
    - Pressing it toggles the panel and writes no Event.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.8, 8.2, 8.7, 26.1, 26.2, 26.5, 26.6_
  - [x] 3.2 Build the Peek_Card
    - White with a violet border, uppercase name line, latest unread text or the typing text (Takeover label form in Takeover_Mode), rendered only while shown, polite live announcement, pressing it opens the panel.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 15.3, 26.1, 26.7_
  - [x] 3.3 Build the panel, header, log and Composer
    - 410 px panel with the 3 px bar and Close; full width at 70vh at 820 px or less; header with status line and dot; log with Intro_Line, "Name · HH:MM", plain text, left and right bubbles, `role="log"` and polite live region; Composer with maxLength 500, Enter and Send share one submit path, trapped-mode labels and Reply.
    - Normal and Takeover modes dispatch `chatSend`; Trapped_Mode calls `trappedReply` (added in task 6) through a thin function that task 6.4 fills.
    - Composer keeps its text across new lines and Page re-renders and does not call the typing guard.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 5.1, 5.3, 5.4, 5.5, 5.7, 6.1, 6.2, 6.3, 6.4, 15.8, 17.2, 26.3, 26.4_
  - [x] 3.4 Mount the widget and the open function
    - `FieldChatHost` portal into `#chat-mount`, always mounted and ordered below the Camera_Alert and Shared_Modal hosts; `openChat`, `closeChat`, `toggleChat`, the Top_Bar seam from 1.1; open resets unread to 0, focuses the Composer and scrolls the log to the end; Close returns focus to the Launcher; the open state is restored after a reload with the log scrolled to the end.
    - _Requirements: 2.6, 2.7, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 25.8, 25.11_
  - [x] 3.5 Commit: Add the field chat widget
    - Stage `src/ui/chat/`, `src/lib/fieldchat/openChat.ts` and the changed Console and Top_Bar files.

- [x] 4. Scenarios for typing, beats, widget and accessibility
  - [x] 4.1 Write the typing-delay scenario (Property 2)
    - `tests/fieldchat/typing-delay.spec.ts`: Beat lines of several lengths; absent and typing state shown at delay minus 1 ms, present at the delay.
    - _Requirements: 9.3, 9.4, 9.8, 11.6, 28.2, 28.14_
  - [x] 4.2 Write the Beat-order property scenario (Property 1)
    - `tests/fieldchat/beats-order.property.spec.ts`: fast-check over navigation, Refresh frame, visual check, panel opening and closing, clock advances and reloads; reads the log by opening and restoring the panel; checks the prefix and no repeats.
    - _Requirements: 10.1, 10.2, 10.4, 10.15, 28.3, 28.14_
  - [x] 4.3 Write the Launcher, Peek_Card and Unread_Badge scenario (Property 9)
    - `tests/fieldchat/launcher-peek-badge.spec.ts`: conditions at 1280 px and 820 px, avatar-only Launcher, full-width panel, badge and card across opening and closing, with a fast-check sequence for the badge count.
    - _Requirements: 2.5, 4.8, 7.1, 7.7, 8.1, 8.2, 8.3, 28.11_
  - [x] 4.4 Write the accessibility scenario
    - `tests/fieldchat/accessibility.spec.ts`: names, non-modal dialog labeled "Field chat", `aria-expanded`, focus moves, live region.
    - _Requirements: 3.4, 3.7, 26.1, 26.2, 26.3, 26.4, 28.13_
  - [x] 4.5 Commit: Test the chat typing, beats and widget
    - Stage `tests/fieldchat/` and `tests/support/` changes only.

- [x] 5. Sending messages, live replies and fallbacks
  - [x] 5.1 Register the `chatSend` action (`chatSend.ts`)
    - AST `EventSpec` with station "WV-03"; Base_Handler that appends the Visitor message at once, calls the step-5 function, and branches to the live reply, the Takeover answer or nothing; empty text does nothing; the Composer dispatches and then clears its field and keeps focus.
    - Camera timers are untouched.
    - _Requirements: 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.11, 20.1_
  - [x] 5.2 Build the request (`facts.ts`)
    - `buildFacts` with the six fields and `buildRecentChat` from the log as it was before the new message; fewer than 8 or 6 items sends what exists.
    - _Requirements: 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9_
  - [x] 5.3 Build the live client (`liveClient.ts`)
    - `POST /api/field-chat` as JSON; pending list in memory; `chat-reply-timeout` for the earliest deadline; failure, non-200, 429, bad body and timeout go to the fallback; a result that resolves in the Silent_Window, after the Takeover or after the Transfer is dropped with no fallback; replies join the queue as Luis lines.
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9, 18.10, 23.8_
  - [x] 5.4 Build the fallback rules (`fallback.ts`)
    - `chooseFallback(text, phase)` as a pure function over the ordered rules; whole-word, case-insensitive matching; the Phase is the one at the moment of failure.
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 19.9, 19.10, 19.12, 19.13, 27.6, 27.7_
  - [x] 5.5 Extend the route stub fixture
    - In `tests/support/fixtures.ts` add `respond`, `fail`, `hold`, `release`, `delay` and `requests` to the existing field chat stub, keeping the existing behavior for other specs.
    - _Requirements: 28.7, 28.14_
  - [x] 5.6 Write the fallback-rules scenario (Property 5)
    - `tests/fieldchat/fallback-rules.spec.ts`: every rule in every Phase it names and in order, whole-word matching ("Release" matches, "released" does not), no decimal, no money, at most one emoji and only in a calm Phase, plus a fast-check comparison against a reference written in the test.
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 19.9, 19.10, 19.12, 27.6, 27.7, 28.1_
  - [x] 5.7 Write the live-reply scenario
    - `tests/fieldchat/live-reply.spec.ts`: Visitor message in the log, the AST row with "WV-03", runbook step 5 done, the request fields as the stub receives them, the reply typed with its delay, fallback after a failure, after 429 and after a held request passes 20 s, and a reply released after the Takeover being dropped (the last check is completed in task 6.5).
    - _Requirements: 6.6, 6.7, 6.8, 14.2, 18.1, 18.2, 18.3, 18.4, 18.5, 28.7_
  - [x] 5.8 Commit: Add live replies and fallbacks to the field chat
    - Stage `src/lib/fieldchat/`, `src/ui/chat/` and `tests/` changes for this group.

- [ ] 6. Takeover, terminal lines, silent window and trapped terminal
  - [ ] 6.1 Implement the Takeover (`takeover.ts`)
    - On the first sight of `takeoverTime`: clear the queue, stop the typing timer, drop pending requests, then add "I did it." outside the queue; `chat-takeover-second-line` adds "Check the sensors." 2.5 s later; header and Peek_Card show Takeover_Mode; reload shows Takeover_Mode without repeating lines.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.9, 15.10, 15.11_
  - [ ] 6.2 Implement the answers after the Takeover and the silent window
    - `registerTakeoverMessage` with the persisted counter and due list; one `chat-takeover-answer` timer for the earliest entry; "He can't answer you." once for the first text, "…" for the others, outside the queue and without a typing state; no request after the Takeover or in the Silent_Window; the AST row is written by the dispatcher.
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8_
  - [ ] 6.3 Implement the terminal sink (`terminalSink.ts`)
    - Register with `registerTerminalLineSink`; enqueue after the Takeover, discard before it, accept after the Transfer started; Terminal_Lines type through the queue and show "Luis Ortega"; the reload line arrives after load.
    - Verify haunt-engine hands the two endgame lines to the sink at once inside the Endgame batch; if its 8 s floor holds them back, make the smallest change in `s0001Voice.ts` so the Endgame lines bypass the floor.
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8_
  - [ ] 6.4 Implement Trapped_Mode (`trapped.ts`)
    - `enterTrapped` once: drop Beat, Live and Fallback lines, drop pending replies and answers, append the waiting and endgame Terminal_Lines at once in order, cancel every chat timer; `trappedReply` appends "Assistant (S-0013)" messages and does nothing else (no dispatch, request, Event, step, Notification or timer); header, placeholder and button change; a load after the Transfer starts no timer.
    - _Requirements: 8.5, 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9, 17.10, 17.11, 17.12, 6.10_
  - [ ] 6.5 Write the Takeover scenarios (Properties 6, 7 and 8)
    - `tests/fieldchat/silent-and-takeover-answers.spec.ts`: no answer and no request in the Silent_Window, a reply released there is dropped, the first text after the Takeover answered after 2.5 s, later texts "…", two texts less than 2.5 s apart.
    - `tests/fieldchat/live-reply.spec.ts` (addition): one reply held and another queued at the Takeover, then released, failed and past 20 s; no line other than the Takeover_Lines, no typing state.
    - `tests/fieldchat/trapped-mode.spec.ts`: header, placeholder, button, sender, no request, Event or Notification after each typed reply, waiting and endgame lines in order; fast-check over typed texts.
    - `tests/fieldchat/takeover-transfer-race.spec.ts`: Transfer before 2.5 s after "I did it."; "Check the sensors." never appears.
    - _Requirements: 15.11, 17.3, 17.4, 17.5, 17.6, 17.7, 17.12, 18.6, 18.7, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 28.8, 28.9, 28.17, 28.18_
  - [ ] 6.6 Commit: Add the field chat takeover and trapped terminal
    - Stage `src/lib/fieldchat/`, `src/ui/chat/` and `tests/fieldchat/` changes for this group, plus the haunt-engine file only if 6.3 changed it.

- [ ] 7. Field chat route and its HTTP tests
  - [ ] 7.1 Write the route (`src/app/api/field-chat/route.ts`)
    - `runtime = "nodejs"`, `maxDuration = 30`; POST with the check order of the design (count, capped read and validation, environment, Role_Prompt, provider, interpret); the exact `fs.readFile(path.join(process.cwd(), "assets/prompts/luis-role.md"))` expression cached after success; the provider call exactly as in BRIEF section 8 with a 15 s abort; only `{ reply }` trimmed on success; fixed error bodies; `Cache-Control: no-store` on every response; explicit 405 with `Allow: POST` for the other methods; in-memory limiter of 30 per 10 minutes keyed by the first `x-forwarded-for` address or "unknown"; logs only the kind and the status.
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8, 21.9, 21.10, 21.11, 21.12, 22.1, 22.2, 22.3, 22.4, 22.5, 22.6, 22.7, 22.8, 22.9, 22.10, 22.11, 22.12, 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7, 23.9, 24.1, 24.2, 24.3, 24.7_
  - [ ] 7.2 Set the configuration
    - In `next.config.ts` set `outputFileTracingIncludes` to `{ "/api/field-chat": ["./assets/prompts/luis-role.md"] }`; check `.env.example` lists the three variables with no real values and no other variable is read; check `.env.local` is ignored by git.
    - _Requirements: 21.13, 24.4, 24.5, 24.6_
  - [ ] 7.3 Add the route test servers
    - `tests/support/route-servers.mjs`: build once, start two `next start` instances (3101 with the stub provider URL and dummy key and name, 3102 with all three variables empty), set all three variables explicitly in both, open a readiness port; add it as a `webServer` entry in `playwright.config.ts` without adding a project or changing the browser setup.
    - `tests/support/model-stub.ts`: HTTP stub on port 3100 with per-test behavior and a record of received requests.
    - _Requirements: 28.4, 28.12, 28.15_
  - [ ] 7.4 Write the route contract tests
    - `tests/field-chat-route/contract.spec.ts`: provider path, `api-key` and content-type headers, body fields, system message equal to the Role_Prompt file, user message with the three fields only; `{ reply }` trimmed and unchanged otherwise (decimal, dollar sign, 300+ characters); 200, 400, 405 with `Allow`, 429, 502 (empty and malformed reply, non-200), 503 (missing variables), 504 (stub waits past 15 s, own test timeout); `Cache-Control: no-store`; the secrecy check over every response with dummy values.
    - _Requirements: 21.2, 21.3, 21.6, 21.7, 21.8, 21.11, 21.12, 22.1, 22.3, 22.5, 22.7, 22.8, 22.9, 22.10, 22.12, 23.6, 24.2, 24.3, 28.4, 28.5_
  - [ ] 7.5 Write the route property tests (Properties 11, 12, 13 and 14)
    - `tests/field-chat-route/properties.spec.ts`: fast-check with 50 runs over provider outputs (Property 11), request bodies (Property 12), request interleavings across addresses, a fresh address per run (Property 13), and the secrecy check across all generated cases (Property 14).
    - _Requirements: 21.11, 22.1, 22.2, 22.3, 22.4, 22.9, 22.10, 22.11, 22.12, 23.1, 23.2, 23.3, 23.5, 23.6, 23.9, 24.2, 24.3, 28.4, 28.5_
  - [ ] 7.6 Commit: Add the field chat route and its tests
    - Stage `src/app/api/field-chat/`, `next.config.ts`, `playwright.config.ts`, `tests/field-chat-route/` and `tests/support/` only.

- [ ] 8. Full-story scenarios
  - [ ] 8.1 Write the full timeline scenario with no clicks
    - `tests/fieldchat/timeline.spec.ts`: `?fresh`, one Stations visit, then clock advances only; the Beats in order, `hello` 1.5 s after the visit, the dark Beat 6 s after the last panic line, the typing state with no line for 6 s starting 7 s after the last dark line, the header "Terminal WV-03 · session S-0001" with its red dot, "I did it." and 2.5 s later "Check the sensors." with no typing state, and the camera's own stages in the same run.
    - _Requirements: 10.5, 10.6, 10.11, 10.12, 12.4, 12.5, 12.6, 15.2, 15.4, 15.5, 15.6, 28.6_
  - [ ] 8.2 Write the forced-Takeover scenario
    - Same file: a long reply queue keeps Luis typing when the 90 s path reaches stage 5; queued Beat lines vanish, shown lines stay, queued replies vanish at the Takeover, "I did it." follows.
    - _Requirements: 13.3, 13.4, 13.7, 15.11_
  - [ ] 8.3 Write the reload scenario (Properties 3 and 4)
    - `tests/fieldchat/reload.spec.ts`: queued lines continue without a duplicate, a pending reply is dropped, a pending silence step restarts with its full duration, the second Takeover line restarts with 2.5 s, the panel keeps its open state, no Notification or new message from the reload itself, no S-0001 line before the Takeover; a fast-check variant reloads at random moments.
    - _Requirements: 18.9, 25.1, 25.2, 25.3, 25.4, 25.5, 25.7, 25.8, 25.9, 28.10_
  - [ ] 8.4 Write the camera-follow property scenario (Property 10)
    - `tests/fieldchat/camera-follow.property.spec.ts`: random Visitor messages during the Beats; stage 2 nine seconds after the last walk line and the sequence twelve seconds after the last who line, as the camera's analytics lines and Camera_Alert show them.
    - _Requirements: 6.11, 12.1, 12.2, 12.3, 13.1, 13.5_
  - [ ] 8.5 Commit: Test the field chat story end to end
    - Stage `tests/fieldchat/` only.

- [ ] 9. Final checkpoint
  - [ ] 9.1 Run the whole suite and the build
    - Run `npm.cmd test` and `npm.cmd run build`, each redirected to a file under `.tmp/`, wait, then read the files; fix any failure in the code or test that causes it and rerun only after a fix.
    - Confirm `npm.cmd test` is still the only test script, runs silently with no sound, and starts no watch mode.
    - _Requirements: 28.12, 28.14, 28.15, 28.16_
  - [ ] 9.2 Check the copy rules by reading
    - Read `src/story/fieldchat/` and `src/ui/chat/` for exclamation marks in widget copy, the word "ZOMBIE", text that instructs the Visitor, or text that calls Luis an AI, a character or a test; fix and commit if found.
    - _Requirements: 27.1, 27.2, 27.3, 27.4, 27.5, 27.8_
  - [ ] 9.3 Commit: Finish the field chat checkpoint
    - Only if 9.1 or 9.2 changed files; stage those paths by name.

## Notes

- Machine notes for every task: run npm as `npm.cmd`; shell output is often lost, so write command output to a file under `.tmp/` (git-ignored), wait, then read the file instead of rerunning.
- Commits use local git on `main` with the author already configured (Cindel Vega), carry no co-author or tool-attribution lines, and stage specific paths only. Never stage `.env.local` or any environment file other than `.env.example`.
- Tests are required, not optional, and sit right after the features they check. They go through the Console in a real browser or the route over HTTP, never through an internal module.
- Property numbers refer to the Correctness Properties of `design.md`.
- Task 1.1 can change the names used in later tasks (the step-5 function, the Top_Bar open function); later tasks use the names that 1.1 settles.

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
    { "id": 7, "tasks": ["2.4"] },
    { "id": 8, "tasks": ["2.5"] },
    { "id": 9, "tasks": ["2.6"] },
    { "id": 10, "tasks": ["3.1"] },
    { "id": 11, "tasks": ["3.2"] },
    { "id": 12, "tasks": ["3.3"] },
    { "id": 13, "tasks": ["3.4"] },
    { "id": 14, "tasks": ["3.5"] },
    { "id": 15, "tasks": ["4.1"] },
    { "id": 16, "tasks": ["4.2"] },
    { "id": 17, "tasks": ["4.3"] },
    { "id": 18, "tasks": ["4.4"] },
    { "id": 19, "tasks": ["4.5"] },
    { "id": 20, "tasks": ["5.1"] },
    { "id": 21, "tasks": ["5.2"] },
    { "id": 22, "tasks": ["5.3"] },
    { "id": 23, "tasks": ["5.4"] },
    { "id": 24, "tasks": ["5.5"] },
    { "id": 25, "tasks": ["5.6"] },
    { "id": 26, "tasks": ["5.7"] },
    { "id": 27, "tasks": ["5.8"] },
    { "id": 28, "tasks": ["6.1"] },
    { "id": 29, "tasks": ["6.2"] },
    { "id": 30, "tasks": ["6.3"] },
    { "id": 31, "tasks": ["6.4"] },
    { "id": 32, "tasks": ["6.5"] },
    { "id": 33, "tasks": ["6.6"] },
    { "id": 34, "tasks": ["7.1"] },
    { "id": 35, "tasks": ["7.2"] },
    { "id": 36, "tasks": ["7.3"] },
    { "id": 37, "tasks": ["7.4"] },
    { "id": 38, "tasks": ["7.5"] },
    { "id": 39, "tasks": ["7.6"] },
    { "id": 40, "tasks": ["8.1"] },
    { "id": 41, "tasks": ["8.2"] },
    { "id": 42, "tasks": ["8.3"] },
    { "id": 43, "tasks": ["8.4"] },
    { "id": 44, "tasks": ["8.5"] },
    { "id": 45, "tasks": ["9.1"] },
    { "id": 46, "tasks": ["9.2"] },
    { "id": 47, "tasks": ["9.3"] }
  ]
}
```
