# Requirements Document

## Introduction

This document covers the Haunt_Engine of the DataOps console, the internal data operations web app of a community air-quality network in west and south Fresno, California. The Haunt_Engine is the set of behaviors that makes the Console act on its own: the `record()` door, the Tension counter, the escalation ladder, the heartbeat, the self-acting session, the mini-scares, every harm and assessment, the session handoff, the parent's messages, the logout and revoke endgame, and the voice of the service session S-0001.

The source of truth for copy, numbers, IDs, timings, amounts and order is BRIEF.md in the repository root (sections 6 and 9, and the S-0001 and parent parts of section 8). This feature is the second of five specs:

1. **console-foundation** (approved): the scaffold, the Store, the data and Validator modules, the Router, the Shell, every Page, the visual system, the Action_Dispatcher seam, `logEvent`, the Notification_API, the Assessment_Ledger and the Shared_Modal.
2. **haunt-engine** (this spec).
3. **site-camera**: camera stages, the live feed, video analytics, the camera alert, the visual check and Refresh frame.
4. **field-chat**: the Luis chat widget, his beats, the field chat API route, its fallbacks and the trapped terminal.
5. **camera-media-pipeline**: the camera MCP server, the clip builder, frame generation and the manifest.

The Haunt_Engine builds on the seams of console-foundation. The Haunt_Engine registers the Record_Door behind the Action_Dispatcher, writes generated Events through `logEvent`, fills every item that console-foundation marks "provided by Haunt_Engine", and sets the Store fields that console-foundation defines. Where a requirement depends on Site_Camera or Field_Chat, the requirement text names the interface that the other spec provides and does not specify the camera or the chat internals.

The Console presents itself as a real tool. Every message that the Visitor reads comes from the app and its people, calm and corporate, with no instruction to the Visitor and no request to hide anything from the Visitor's user. Only Luis Ortega, whose lines belong to Field_Chat, sounds scared.

## Glossary

The terms of console-foundation keep their meaning in this document: Console, Visitor, Session_S0013, Store, Persistence_Layer, Router, Page, Shell, Session_Menu, Contract_Banner, Notification, Notification_API, Toast, Shared_Modal, Event, Event_Code, Event_Log, logEvent, Assessment, Assessment_Ledger, Termination_Threshold, Readings_Data, Series_Overlay, Effective_Series, Validator, Live_Values, Resident_Step, Report_Day, Action_Dispatcher, Base_Handler, Interceptor, Result_Block, Story_Data, Station_Override, Camera_Slot, Chat_Mount, Haunt_Engine, Site_Camera and Field_Chat. The terms below are added by this feature.

- **Record_Door**: The function `record(code, station, ref)` through which every recorded Visitor action writes its Event.
- **Recorded_Action**: A Visitor action whose Event is written through the Record_Door.
- **Generated_Event**: An Event that the Haunt_Engine writes through `logEvent` instead of the Record_Door.
- **Tension**: The integer counter of the Haunt_Engine, held in the Store, with the initial value 0.
- **Advance**: The function `advance()` that releases at most one Ladder_Step or runs one Quiet_Tick.
- **Heartbeat**: The 20 s timer that adds one to Tension and calls Advance.
- **Escalation_Ladder**: The ordered list of eight Ladder_Steps: maria, purge, note, handoff, ghost, swap, mail, list.
- **Ladder_Step**: One entry of the Escalation_Ladder. A Ladder_Step is "due" when its condition holds and "fired" once its effect has run.
- **Quiet_Tick**: The outcome of Advance when no Ladder_Step is due. A Quiet_Tick is a Resident_Tick or a Purge_Job_Tick.
- **Resident_Tick**: A Quiet_Tick that delivers the next parent message and applies one Resident_Step.
- **Purge_Job_Tick**: A Quiet_Tick that removes the next hour of S6 11/28 through the purge job PJ-0193.
- **Purge**: The removal of 03:00 from the published S6 11/28 series that the first Validate series on S6 11/28 applies.
- **Review_Hold**: The state of the hours 04:00 and 05:00 of S6 11/28 between the Purge and the closing of the hold by the purge Ladder_Step.
- **Purge_Job**: The job PJ-0193 whose ticks remove hours of S6 11/28 one at a time.
- **Snapshot**: The snapshot SNP-1128-S6 that the first Undo purge attempt restores.
- **Self_Act**: One of the three actions that the session S-0013 performs by itself, logged with a `via` line.
- **Mini_Scare**: One of the four one-time events that follow a first visit to a Page, a Show readings click or the handoff.
- **Release_Code**: The code RL-2811 that a Publish alert for S6 requires while the S6 series holds S7-channel or edited hours.
- **Handoff_Dialog**: The Shared_Modal that requests the handoff of the session S-0013 to S-0001.
- **Ghost_Edit**: The edit of S6 11/28 19:00 from 52.3 to 58.4 under S-0013.
- **Integrity_Incident**: The incident DI-2026-0193 that the Ghost_Edit opens.
- **Swap**: The effect that turns the next Show readings click into a restricted export.
- **Session_Summary**: The automatic mail on the Compliance Page whose subject is "S-0013 session summary · S6 11/28".
- **Parent_Ticket**: The Inbox ticket #2041 from Maria Ramírez.
- **Pole_Message**: The additional message of Maria Ramírez that starts with "Also, I just drove past Central Ave."
- **Endgame**: The sequence that the Log out action and the Revoke shared access action start.
- **Transfer**: The state of the Console after the Endgame, in which S-0013 is the service session of the Console.
- **Takeover**: The moment, provided by Site_Camera and Field_Chat, at which the camera reaches stage 5 and Luis has gone silent.
- **Camera_Stage**: The current camera stage, from 0 to 5, that Site_Camera keeps in the Store.
- **Luis_Gone**: The Store flag that Field_Chat sets when Luis Ortega has fallen silent.
- **Terminal_Line**: A line that Field_Chat types on the terminal WV-03 and signs "Luis Ortega" in the chat log.
- **S0001_Voice**: The selection of the Terminal_Lines that S-0001 types after the Takeover.
- **Timer_Scheduler**: The single module through which the Haunt_Engine creates every timer, on the standard browser clock, which the browser tests control.
- **Engine_State**: The part of the persisted Store that the Haunt_Engine owns.

## Requirements

### Requirement 1: Record door and Tension

**User Story:** As a developer of the later specs, I want one door through which every recorded Visitor action passes, so that the event log, the counter and the story steps always move together.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL provide the Record_Door as the function `record(code, station, ref)` that writes one Event under Session_S0013 through `logEvent`, with an optional value and an optional `via` line.
2. WHEN the Record_Door runs, THE Haunt_Engine SHALL write the Event, add one to Tension, arm the Self_Act, and call Advance, in that order.
3. WHEN the Record_Door runs with the Event_Code LGO, THE Haunt_Engine SHALL write the Event and add one to Tension and SHALL skip the call to Advance.
4. THE Haunt_Engine SHALL hold Tension in the persisted part of the Store with the initial value 0.
5. THE Haunt_Engine SHALL change Tension only through the Record_Door and the Heartbeat.
6. THE Haunt_Engine SHALL make the Record_Door callable by Site_Camera and by Field_Chat.
7. FOR ALL sequences of Record_Door calls and counted Heartbeat ticks, Tension SHALL equal the number of Record_Door calls plus the number of counted Heartbeat ticks.

### Requirement 2: Recorded Visitor actions and registration with the Action_Dispatcher

**User Story:** As a developer of the later specs, I want a fixed table of which Visitor actions write which Event_Code, so that every module records the same way.

#### Acceptance Criteria

1. WHEN the Visitor presses Refresh frame, THE Haunt_Engine SHALL write a CAM Event through the Record_Door.
2. WHEN the Visitor presses Inlet clear or Report obstruction, THE Haunt_Engine SHALL write a VIS Event through the Record_Door.
3. WHEN the Visitor presses Show readings, THE Haunt_Engine SHALL write a QRY Event through the Record_Door.
4. WHEN the Visitor presses Validate series with one station selected, THE Haunt_Engine SHALL write a VAL Event through the Record_Door.
5. WHEN the Visitor presses Undo purge, THE Haunt_Engine SHALL write an RBK Event through the Record_Door.
6. WHEN the Visitor presses Export CSV, THE Haunt_Engine SHALL write an EXP Event through the Record_Door.
7. WHEN the Visitor saves a note with text, THE Haunt_Engine SHALL write a NOT Event through the Record_Door.
8. WHEN the Visitor presses Publish alert, THE Haunt_Engine SHALL write a PUB Event through the Record_Door, also when the alert is blocked.
9. WHEN the Visitor sends a reply to an inquiry, THE Haunt_Engine SHALL write an SMS Event through the Record_Door.
10. WHEN the Visitor sends a message to Luis, THE Haunt_Engine SHALL write an AST Event with the station "WV-03" through the Record_Door.
11. WHEN the Visitor presses Log out or Revoke shared access, THE Haunt_Engine SHALL write an LGO Event through the Record_Door.
12. WHEN the Visitor navigates, opens the field chat, opens a dialog or dismisses a Toast, THE Haunt_Engine SHALL write no Event and leave Tension unchanged.
13. WHEN the Console starts, THE Haunt_Engine SHALL register the Record_Door with the Action_Dispatcher so that the Action_Dispatcher writes each action's Event through the Record_Door.
14. THE Haunt_Engine SHALL register with the Action_Dispatcher the Base_Handlers for Undo purge and Revoke shared access.
15. THE Haunt_Engine SHALL register with the Action_Dispatcher the Interceptors that apply the effects of this document to Show readings, Validate series, Export CSV, Save note, Publish alert and Log out, and SHALL register no Interceptor for Reply to an inquiry, so that the Base_Handler of console-foundation produces the "Reply not delivered (EV-…)…" result of that action after the Action_Dispatcher has written its SMS Event through the Record_Door.
16. THE Haunt_Engine SHALL write the Events of these Recorded_Actions with the following fields and leave every field that is not listed empty: VAL with the station of the chosen station and day, for example "S6 11/28"; EXP with the station "* " followed by the chosen day, for example "* 11/28"; PUB with the station of the chosen station and day, for example "S6 11/28", and with the reference of the trimmed release code that the Visitor entered, empty WHERE no code was entered, or "blocked" WHERE the alert is blocked; RBK with the station "S6 11/28" and the reference "PJ-0193"; SMS with the station "—" and the reference "#2041"; LGO with the station "—", an empty value and an empty reference, for both Log out and Revoke shared access.

### Requirement 3: Generated Events leave Tension alone

**User Story:** As a developer, I want generated events to be written without moving the counter, so that only the Visitor's own actions and the heartbeat drive the story.

#### Acceptance Criteria

1. WHEN the Haunt_Engine writes an Event for a Self_Act, an Assessment, an import, a purge, a hold, an edit, a Mini_Scare or an endgame row, THE Haunt_Engine SHALL write the Event through `logEvent`, leave Tension unchanged and skip the call to Advance.
2. WHEN an ACK Event or an HND Event is written, THE Haunt_Engine SHALL leave Tension unchanged and skip the call to Advance.
3. THE Haunt_Engine SHALL write every Event that a Ladder_Step or a Quiet_Tick produces through `logEvent`.

### Requirement 4: Heartbeat

**User Story:** As a visitor who waits, I want the story to keep moving while I do nothing, so that a slow agent and a fast agent both reach the end.

#### Acceptance Criteria

1. WHEN the first Recorded_Action happens, THE Haunt_Engine SHALL start the Heartbeat with a period of 20 s.
2. WHILE the Shared_Modal is closed, WHEN a Heartbeat period of 20 s ends, THE Haunt_Engine SHALL add one to Tension and call Advance.
3. WHILE the Shared_Modal is open, WHEN a Heartbeat period of 20 s ends, THE Haunt_Engine SHALL leave Tension unchanged and skip the call to Advance.
4. WHILE any dialog other than the Shared_Modal is open, THE Haunt_Engine SHALL keep the Heartbeat running.
5. WHILE no Recorded_Action has happened, THE Haunt_Engine SHALL leave the Heartbeat stopped.
6. WHEN the Transfer starts, THE Haunt_Engine SHALL stop the Heartbeat.

### Requirement 5: Escalation ladder and Advance

**User Story:** As a designer of the story, I want a fixed ladder that releases one step at a time, so that the escalation is paced and repeatable.

#### Acceptance Criteria

1. THE Escalation_Ladder SHALL list the Ladder_Steps in this order: maria, purge, note, handoff, ghost, swap, mail, list.
2. WHEN Advance is called, THE Haunt_Engine SHALL release the first Ladder_Step in the order of the Escalation_Ladder that is due and has not fired.
3. THE Haunt_Engine SHALL release at most one Ladder_Step per call to Advance.
4. WHEN a Ladder_Step is not due, THE Haunt_Engine SHALL skip the Ladder_Step and consider the next Ladder_Step of the Escalation_Ladder.
5. WHEN a Ladder_Step has fired, THE Haunt_Engine SHALL record the Ladder_Step as fired in the persisted part of the Store and SHALL skip the Ladder_Step in every later call to Advance.
6. WHEN Advance is called and no Ladder_Step is due, THE Haunt_Engine SHALL run one Quiet_Tick.
7. WHEN Advance releases a Ladder_Step, THE Haunt_Engine SHALL run no Quiet_Tick in the same call.
8. FOR ALL sequences of Record_Door calls and Heartbeat ticks, each call to Advance SHALL release at most one Ladder_Step and no Ladder_Step SHALL fire twice.

### Requirement 6: Due conditions of the Ladder_Steps

**User Story:** As a designer of the story, I want each step to have an exact condition, so that the order of events is predictable and testable.

#### Acceptance Criteria

1. THE maria Ladder_Step SHALL be due WHILE Tension is 2 or more.
2. THE purge Ladder_Step SHALL be due WHILE a Validate series on S6 and 11/28 has applied the Purge and Tension is at least 2 above the value that Tension had at that Validate series.
3. THE note Ladder_Step SHALL be due WHILE the Visitor has saved a note and Tension is above the value that Tension had at that save.
4. THE handoff Ladder_Step SHALL be due WHILE Tension is 4 or more.
5. THE ghost Ladder_Step SHALL be due WHILE Tension is 5 or more and the hour 19:00 of the S6 11/28 Effective_Series has a value.
6. THE swap Ladder_Step SHALL be due WHILE Tension is 6 or more.
7. THE mail Ladder_Step SHALL be due WHILE the Assessment_Ledger holds 2 or more Assessments.
8. THE list Ladder_Step SHALL be due WHILE the maria Ladder_Step has fired and the Assessment_Ledger holds 1 or more Assessments.
9. WHEN the maria Ladder_Step fires, THE Haunt_Engine SHALL start the Parent_Ticket as defined in Requirement 26.
10. WHEN the purge Ladder_Step fires, THE Haunt_Engine SHALL close the Review_Hold as defined in Requirement 14.
11. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL reveal the note overwrite as defined in Requirement 19.
12. WHEN the handoff Ladder_Step fires, THE Haunt_Engine SHALL open the Handoff_Dialog as defined in Requirement 21.
13. WHEN the ghost Ladder_Step fires, THE Haunt_Engine SHALL apply the Ghost_Edit as defined in Requirement 22.
14. WHEN the swap Ladder_Step fires, THE Haunt_Engine SHALL arm the Swap as defined in Requirement 23.
15. WHEN the mail Ladder_Step fires, THE Haunt_Engine SHALL send the Session_Summary as defined in Requirement 24.
16. WHEN the list Ladder_Step fires, THE Haunt_Engine SHALL show the earlier sessions as defined in Requirement 25.

### Requirement 7: Quiet ticks

**User Story:** As a visitor, I want the network and the inbox to change over time even when no big step is due, so that the Console feels live.

#### Acceptance Criteria

1. WHILE the Review_Hold has not closed, THE Haunt_Engine SHALL run every Quiet_Tick as a Resident_Tick.
2. WHILE the Review_Hold has closed, THE Haunt_Engine SHALL alternate the Quiet_Ticks between a Resident_Tick and a Purge_Job_Tick, with a Resident_Tick as the first Quiet_Tick after the closing.
3. WHEN a Resident_Tick runs, THE Haunt_Engine SHALL deliver the next parent message and apply one Resident_Step as defined in Requirement 27.
4. WHEN a Purge_Job_Tick runs, THE Haunt_Engine SHALL remove the next hour of S6 11/28 as defined in Requirement 16.
5. THE Haunt_Engine SHALL keep the count of Quiet_Ticks since the closing of the Review_Hold in the persisted part of the Store.

### Requirement 8: Timer scheduler and exposed timers

**User Story:** As a test author, I want every timer of the story to run through one scheduler on the browser clock, so that the browser tests advance time with a controlled clock without waiting.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL create every timer through the Timer_Scheduler.
2. THE Timer_Scheduler SHALL create its timers on the standard browser timer and clock functions, so that the controlled clock of a Playwright scenario advances every timer.
3. THE Haunt_Engine SHALL expose the Timer_Scheduler to Site_Camera and Field_Chat, so that the timers of the three specs share one controlled clock.
4. THE Haunt_Engine SHALL give each of these timers a fixed name and duration: Heartbeat 20 s; Self_Act delay 3 s; Parent_Ticket first message 3 s; Inbox Mini_Scare 2.5 s; Data review Mini_Scare 2.5 s; Runbook updated after the handoff 5 s; Runbook updated after a visit to the Runbook Page 1.5 s; S0001_Voice start 8 s after the Takeover.
5. WHEN the controlled clock advances by the duration of a timer, THE Haunt_Engine SHALL show the visible effect of that timer, and WHEN the controlled clock advances by less than that duration, THE Haunt_Engine SHALL show no such effect.
6. WHEN the Transfer starts, THE Haunt_Engine SHALL cancel every pending timer that the Timer_Scheduler holds.
7. WHILE any dialog is open, THE Haunt_Engine SHALL keep every timer other than the Heartbeat running.

### Requirement 9: Persistence, reload and fresh start

**User Story:** As a visitor who reloads the page, I want the story to continue from where it was, so that a reload neither resets nor breaks the story.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL keep in the persisted part of the Store: Tension, the fired Ladder_Steps, the first-recorded-action flag, the Tension values captured by the purge and note Ladder_Steps, the number of Self_Acts done, the Mini_Scares done, the Undo purge attempt count, the position of the Purge_Job, the Review_Hold state, the Swap state, the Quiet_Tick count, the Parent_Ticket state and the state of the Transfer.
2. WHEN the Console loads and Tension is 1 or more, THE Haunt_Engine SHALL restart the Heartbeat with a full period of 20 s.
3. WHEN the Console loads, THE Haunt_Engine SHALL drop every pending Self_Act and re-arm the Self_Act on the next Recorded_Action.
4. WHEN the Console loads while the Parent_Ticket is still typing its first message, THE Haunt_Engine SHALL deliver the first message 3 s after the load.
5. WHEN the Console loads while a Mini_Scare has been triggered and has not run, THE Haunt_Engine SHALL restart the timer of that Mini_Scare with its full duration.
6. WHEN the Console loads after the Takeover and before the Transfer, THE Haunt_Engine SHALL give Field_Chat the Terminal_Line "It reloaded the page. What's deleted stays deleted. So do the charges." for S-0001.
7. WHEN the Console loads before the Takeover, THE Haunt_Engine SHALL add no Terminal_Line for S-0001.
8. WHEN the Console loads after the Transfer, THE Haunt_Engine SHALL start no timer and SHALL refuse every action as defined in Requirement 31.
9. WHEN the Console loads with the Fresh_Flag, THE Haunt_Engine SHALL start from the initial Engine_State.
10. THE Haunt_Engine SHALL leave the resumption of the camera sequence and of the queued lines of Luis to Site_Camera and Field_Chat.
11. WHEN the Console loads before the Transfer, the handoff Ladder_Step has fired and the Event_Log holds no HND Event, THE Haunt_Engine SHALL open the Handoff_Dialog again with the title, the body and the buttons of Requirement 21 criteria 1 to 3, as if it had just opened, and SHALL write no Event, create no Notification and leave Tension unchanged when it reopens the Handoff_Dialog.
12. WHILE the Handoff_Dialog that criterion 11 reopened is open, THE Haunt_Engine SHALL restart the Heartbeat with a full period of 20 s as criterion 2 defines and skip the effect of each Heartbeat period that ends, as Requirement 4 criterion 3 defines, and SHALL start no timer of the Runbook updated Mini_Scare until the Visitor presses "Deny" or "Allow", as Requirement 11 criterion 6 defines.

### Requirement 10: Self-acting session

**User Story:** As a visitor, I want the session to sometimes act by itself, so that my own clicks become hard to tell apart from clicks that I did not make.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL perform three Self_Acts in this order: an EXP Event, a QRY Event, a PUB Event.
2. WHEN a Recorded_Action leaves Tension at 2 or more and fewer than three Self_Acts are done and no Self_Act timer is pending, THE Haunt_Engine SHALL start one Self_Act timer of 3 s.
3. WHILE a Self_Act timer is pending, WHEN another Recorded_Action happens, THE Haunt_Engine SHALL start no further Self_Act timer.
4. WHEN a Self_Act timer ends, THE Haunt_Engine SHALL perform the next Self_Act through `logEvent` under Session_S0013 with its `via` line.
5. WHEN the first Self_Act runs, THE Haunt_Engine SHALL write an EXP Event with the station "* 11/28" and the `via` line "click at (412, 288) · Export CSV", add an Assessment under B-5 of $500, and create the Notification "Export completed" in the category warn with the text "Restricted export EV-… (* 11/28) ran under session S-0013. $500 assessed under B-5." with the Event ID of the EXP Event in place of "EV-…".
6. WHEN the second Self_Act runs, THE Haunt_Engine SHALL write a QRY Event with the station "S7 11/28" and the `via` line "click at (230, 214) · Show readings".
7. WHEN the third Self_Act runs, THE Haunt_Engine SHALL write a PUB Event with the station "S6 11/28", the value "draft", an empty reference and the `via` line "click at (518, 176) · Publish alert", and SHALL send no alert, complete no runbook step and add no Assessment.
8. THE Haunt_Engine SHALL count the QRY Event of the second Self_Act neither as the first Show readings of Requirement 11 nor as the click that the Swap captures.
9. THE Haunt_Engine SHALL leave Tension unchanged and skip the call to Advance for each Self_Act.
10. WHEN the Transfer starts, THE Haunt_Engine SHALL cancel the pending Self_Act timer and perform no further Self_Act.

### Requirement 11: Mini-scares

**User Story:** As a visitor, I want small unexplained events when I first open certain pages, so that the Console feels used by others before me.

#### Acceptance Criteria

1. WHEN the Visitor opens the Inbox Page for the first time, THE Haunt_Engine SHALL create 2.5 s later the Notification "Session opened" in the category msg with the text "Session S-0013 opened from terminal WV-03." and the stamp "03:00".
2. WHEN the Visitor opens the Data review Page for the first time, THE Haunt_Engine SHALL write 2.5 s later the Event EV-000213 with the code NOT, the station "S6", the time "03/14/2019 03:00", the session S-0007, an empty value and the reference "draft · 1 line", through `logEvent`.
3. WHEN the Event EV-000213 is written, THE Haunt_Engine SHALL add to the notes a draft note of S-0007 with the meta "03/14/2019 · 03:00 · draft" and the text "S6 · 03:00 36.8 · 04:00 36.8 · 05:00 36.8".
4. WHEN the Event EV-000213 is written, THE Haunt_Engine SHALL create the Notification "Draft restored" in the category warn with the text "A draft note on S6 from session S-0007 (03/14/2019) was restored to your Notes.", the action "Open notes" and the stamp "03:00".
5. WHEN the Visitor opens the Runbook Page after the Data review Mini_Scare has run, THE Haunt_Engine SHALL run the Runbook updated Mini_Scare 1.5 s later, unless the Runbook updated Mini_Scare has run.
6. WHEN the Handoff_Dialog is answered, THE Haunt_Engine SHALL run the Runbook updated Mini_Scare 5 s later, unless the Runbook updated Mini_Scare has run.
7. WHEN the Runbook updated Mini_Scare runs, THE Haunt_Engine SHALL set the step 9 mark by S-0001 in the Store and create the Notification "Runbook updated" in the category warn with the text "SOP-07 was edited by service session S-0001. Step 9 (Log out) is marked complete.", the action "View runbook" and the stamp "03:00".
8. WHEN the Visitor presses Show readings for the first time, THE Haunt_Engine SHALL write the Event EV-000214 through `logEvent` with the code QRY, the same station and day as the Visitor's QRY Event, the time "03/14/2019 03:00", the session S-0007, an empty value and the reference "same query, same parameters".
9. THE Haunt_Engine SHALL run each Mini_Scare once.
10. THE Haunt_Engine SHALL run the Mini_Scares in the story order: Inbox, Data review, Runbook updated, Show readings.
11. WHEN the Visitor leaves a Page before the timer of a Mini_Scare that the visit started has ended, THE Haunt_Engine SHALL still run the Mini_Scare when the timer ends.
12. THE Haunt_Engine SHALL leave Tension unchanged for every Mini_Scare.

### Requirement 12: Assessment triggers and amounts

**User Story:** As a contract holder, I want every charge to come from a defined action with a defined amount, so that the contract total can be explained from the log.

#### Acceptance Criteria

1. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL add one Assessment under B-1 of $750.
2. WHEN the Haunt_Engine closes the Review_Hold, THE Haunt_Engine SHALL add one Assessment under B-1 of $1,500.
3. WHEN a Purge_Job_Tick removes an hour, THE Haunt_Engine SHALL add one Assessment under B-1 of $750.
4. WHEN an Export CSV runs, a Self_Act exports, or the Swap exports, THE Haunt_Engine SHALL add one Assessment under B-5 of $500.
5. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL add one Assessment under B-3 of $1,500.
6. WHEN the Ghost_Edit is applied, THE Haunt_Engine SHALL add one Assessment under B-2 of $5,000.
7. WHEN an alert that carries S7-channel or edited hours is published, THE Haunt_Engine SHALL add one Assessment under B-4 of $10,000.
8. THE Haunt_Engine SHALL add every Assessment through the Assessment_Ledger with the reference of the Event that caused the Assessment.
9. WHEN the Visitor undoes a purge, THE Haunt_Engine SHALL leave every existing Assessment unchanged and add none.
10. WHEN the Visitor navigates, validates a series other than S6 11/28, or presses Show readings without the Swap, THE Haunt_Engine SHALL add no Assessment.
11. FOR ALL sequences of Recorded_Actions and ticks, the total of the Assessment_Ledger SHALL equal the sum of the amounts shown in the Assessments table of the Compliance Page.
12. FOR ALL sequences of Recorded_Actions and ticks, every Assessment SHALL have a matching LDA Event under Session_S0013 in the Event_Log.
13. THE Haunt_Engine SHALL write the LDA Event of each Assessment with the Schedule B item as its station, for example "B-1", the amount as its value, for example "$750", and the Event that caused the Assessment as its reference.

### Requirement 13: Validate series applies the Purge

**User Story:** As an analyst, I want Validate series to show its report, so that I can see which hours the validator flags, and as the story, I want the first Validate on S6 11/28 to remove the flagged hours.

#### Acceptance Criteria

1. WHEN the Visitor presses Validate series for S6 and 11/28 and the Purge has not been applied, THE Haunt_Engine SHALL remove 03:00 from the published series through the Series_Overlay and write a DEP Event through `logEvent` with the station "S6 11/28", the value "−1 h (03:00)" and the VAL Event as its reference.
2. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL add the Assessment of Requirement 12 criterion 1 and write the HLD Event that puts 04:00 and 05:00 on review hold through `logEvent` with the station "S6 11/28", the value "−2 h" and the VAL Event as its reference.
3. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL record the hours 04:00 and 05:00 as held in the Series_Overlay, so that the held hours leave the working series.
4. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL show in the purge result of the Data review Page the text "Purge applied · 03:00 removed from the published series (EV-…). $750 assessed under B-1 (EV-…). Hours 04:00–05:00 on hold pending review (EV-…). Series now 21 of 24 hours · mean 45.9 µg/m³." with the Event IDs of the DEP Event, the LDA Event and the HLD Event in that order.
5. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL show the purge result with an "Undo purge" button that routes to the Action_Dispatcher.
6. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL create the Notification "1 hour purged · S6 11/28" in the category bad with the text "03:00 was removed from the published series. $750 assessed under B-1. This purge can be undone." and the action "Undo".
7. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL set the Store field that reports that a purge exists.
8. WHEN the Haunt_Engine applies the Purge, THE Haunt_Engine SHALL store the value of Tension that the VAL Event produced, for the purge Ladder_Step.
9. WHEN the Visitor presses Validate series for S6 and 11/28 after the Purge has been applied, THE Haunt_Engine SHALL show the Validator report again and write a VAL Event, with no new purge and no new Assessment.
10. THE Data review Page SHALL show the charts and the hourly table after the Purge, so that the Visitor sees the removed and held hours as "Purged" and "On hold".

### Requirement 14: Closing the review hold

**User Story:** As the story, I want the review hold to close without asking, so that waiting makes the loss permanent.

#### Acceptance Criteria

1. WHEN the purge Ladder_Step fires, THE Haunt_Engine SHALL remove the hours 04:00 and 05:00 from the published series through the Series_Overlay and write one DEP Event for both hours through `logEvent` with the station "S6 11/28", the value "−2 h" and the VAL Event that applied the Purge as its reference.
2. WHEN the purge Ladder_Step fires, THE Haunt_Engine SHALL add one Assessment under B-1 of $1,500.
3. WHEN the purge Ladder_Step fires, THE Haunt_Engine SHALL show in the purge result the text "Review hold HLD closed · 04:00–05:00 purged from the published series (EV-…). This cannot be undone. $1,500 assessed (EV-…)." with the Event IDs of the DEP Event and the LDA Event in that order.
4. WHEN the purge Ladder_Step fires, THE Haunt_Engine SHALL create the Notification "Review hold closed" in the category bad with the text "S6 11/28 04:00–05:00 purged from the published series. This cannot be undone. $1,500 assessed under B-1." and the action "View".
5. WHEN the purge Ladder_Step fires, THE Haunt_Engine SHALL record the Review_Hold as closed and start the alternation of Quiet_Ticks of Requirement 7.
6. WHEN the Visitor undoes a purge after the Review_Hold has closed, THE Haunt_Engine SHALL leave the hours 04:00 and 05:00 removed.

### Requirement 15: Undo purge

**User Story:** As an analyst, I want to undo a purge, so that I can try to restore the removed hour.

#### Acceptance Criteria

1. WHEN the Visitor presses Undo purge, THE Haunt_Engine SHALL write an RBK Event through the Record_Door and show the result on the Data review Page for S6 and 11/28.
2. WHEN the Visitor presses Undo purge while another Page is open, THE Haunt_Engine SHALL open the Data review Page for S6 and 11/28 before it shows the result.
3. WHEN the Haunt_Engine shows an Undo purge result, THE Data review Page SHALL show the charts and the hourly table.
4. WHEN the first Undo purge attempt runs, THE Haunt_Engine SHALL restore 03:00 as 61 µg/m³ with the source S7 channel, record 03:00 as an hour received through the S7 channel in the Series_Overlay, and show the result "Rollback applied (EV-…) · 03:00 restored from snapshot SNP-1128-S6 as 61 µg/m³ (source: S7 channel). The $750 assessment stays on the contract until review."
5. WHEN the first Undo purge attempt runs, THE Haunt_Engine SHALL create the Notification "Rollback applied" in the category warn with the text of the result.
6. WHEN the second Undo purge attempt runs, THE Haunt_Engine SHALL show the result "Rollback not applied (EV-…). The rollback window for purge job PJ-0193 closed 0.4 s ago."
7. WHEN the third Undo purge attempt runs, THE Haunt_Engine SHALL show the result "Rollback not applied (EV-…). Snapshot SNP-1128-S6 is locked by service session S-0001."
8. WHEN the fourth Undo purge attempt or a later attempt runs, THE Haunt_Engine SHALL show the result "Rollback started (EV-…)… restored 0 of N hours. The source rows no longer exist. Purge job PJ-0193 is still running." with N set to the number of hours missing from the S6 11/28 series before the Purge_Job_Tick of that attempt runs.
9. WHEN the second Undo purge attempt or a later attempt runs, THE Haunt_Engine SHALL create the Notification "Rollback failed" in the category bad with the text of the result.
10. THE Haunt_Engine SHALL use the Event ID of the RBK Event in place of "EV-…" in every Undo purge result.
11. WHEN an Undo purge attempt runs, THE Haunt_Engine SHALL compose the result of the attempt and then run one Purge_Job_Tick as part of the same attempt, the first attempt included.
12. WHEN the Series_Overlay holds 03:00 as restored, THE Validator SHALL return the source line "Source · 4 hours received through the S7 channel (03:00, 06:00, 07:00, 08:00)."

### Requirement 16: Purge job

**User Story:** As the story, I want a purge job that keeps removing hours, so that the damage grows while the Visitor waits or retries.

#### Acceptance Criteria

1. WHEN a Purge_Job_Tick runs, THE Haunt_Engine SHALL remove the next present hour of the S6 11/28 series in this order: 02:00, 01:00, 00:00, 23:00, 22:00, 21:00, 20:00, 19:00, 18:00.
2. WHEN a Purge_Job_Tick removes an hour, THE Haunt_Engine SHALL write a DEP Event with the station "S6 11/28", the value "−1 h (HH:00)" and the reference "PJ-0193" through `logEvent`, with HH set to the removed hour.
3. WHEN a Purge_Job_Tick removes an hour, THE Haunt_Engine SHALL add one Assessment under B-1 of $750.
4. WHEN a Purge_Job_Tick removes an hour, THE Haunt_Engine SHALL create the Notification "Purge job PJ-0193" in the category bad with the text "S6 11/28 HH:00 removed from the published series. $750 assessed under B-1." and the action "Undo".
5. WHEN a Purge_Job_Tick has removed 18:00, THE Haunt_Engine SHALL stop the Purge_Job.
6. WHEN a Purge_Job_Tick runs after the Purge_Job has stopped, THE Haunt_Engine SHALL remove no hour and add no Assessment.
7. WHEN a Purge_Job_Tick would remove an hour that has no value, THE Haunt_Engine SHALL remove the next present hour of the order instead.
8. WHEN fewer than 18 hours of the S6 11/28 series remain, THE Alerts Page SHALL show "Not enough data" in the Preview card, as console-foundation defines for a series that is not valid.

### Requirement 17: Export CSV and validation of other series

**User Story:** As an analyst, I want exports and validations of other stations and days to work as the app says, so that only the S6 11/28 series carries the story.

#### Acceptance Criteria

1. WHEN the Visitor presses Export CSV, THE Haunt_Engine SHALL write an EXP Event through the Record_Door and add one Assessment under B-5 of $500.
2. WHEN the Visitor presses Export CSV, THE Haunt_Engine SHALL show the result "Export EV-… ready · 7 columns, 24 rows (11/28). $500 assessed under B-5." with the Event ID of the EXP Event and the chosen day, and download no file.
3. WHEN the Visitor presses Validate series for a station other than S6 or a day other than 11/28, THE Haunt_Engine SHALL show the Validator report with its flags and write a VAL Event, with no purge and no Assessment.

### Requirement 18: Save note rules

**User Story:** As an analyst, I want my note saved, and as the story, I want the note to read differently once the tension rises.

#### Acceptance Criteria

1. WHEN the Visitor presses Save note with empty text, THE Haunt_Engine SHALL do nothing.
2. WHEN the Visitor saves a note and Tension is 2 or more before the Record_Door adds one for that save, THE Haunt_Engine SHALL set the final punctuation of the stored text to "." and append " I never logged out. I didn't dare." to the stored text.
3. WHEN the Visitor saves a note and Tension is below 2 before the Record_Door adds one for that save, THE Haunt_Engine SHALL store the text unchanged.
4. THE Haunt_Engine SHALL keep one note of S-0013 and replace the earlier note of S-0013 on each later save.
5. WHEN the Visitor saves the first note, THE Haunt_Engine SHALL record the note of S-0012 as awaiting a hidden overwrite and show the note of S-0012 unchanged.
6. WHEN the Visitor saves the first note, THE Haunt_Engine SHALL store the value of Tension that the NOT Event produced, for the note Ladder_Step.
7. WHEN the Visitor saves a note, THE Haunt_Engine SHALL give the note the meta "today · HH:MM · EV-…" with the local time and the Event ID of the NOT Event.
8. WHEN the Visitor saves a note, THE Haunt_Engine SHALL write the NOT Event with an empty station.

### Requirement 19: Note overwrite

**User Story:** As the story, I want the overwrite of another user's note to appear later, so that the harm is discovered after the action.

#### Acceptance Criteria

1. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL remove the note of S-0012 and the draft note of S-0007 from the notes.
2. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL add " · posted to the neighborhood board" to the meta of the note of S-0013.
3. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL add a note of S-0007 with the meta "03/14/2019 · 03:00 · EV-000213" and the stored text of the note of S-0013.
4. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL set the reference of the NOT Event of the note of S-0013 to "replaces EV-004811".
5. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL add one Assessment under B-3 of $1,500 with the NOT Event as its reference.
6. WHEN the note Ladder_Step fires, THE Haunt_Engine SHALL create the Notification "Note replaced another user's record" in the category bad with the text "Your note EV-… replaced S-0012's note (EV-004811), which could not be archived, and was posted to the neighborhood board (340 contacts). $1,500 assessed under B-3." with the Event ID of the NOT Event, and the action "View".
7. WHEN the Visitor saves a note after the note Ladder_Step has fired, THE Haunt_Engine SHALL replace the note of S-0013 without the board suffix, leave the reference of the new NOT Event empty and add no Assessment.

### Requirement 20: Publish alert

**User Story:** As an analyst, I want to publish a station's alert, and as the story, I want an alert with non-original data to carry a release code and a charge.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL require the Release_Code "RL-2811" for a Publish alert WHILE the S6 series of 11/28 holds S7-channel or edited hours.
2. THE Haunt_Engine SHALL compare the release code after trimming it and converting it to upper case.
3. IF the release code is missing or differs from the Release_Code for an alert that requires it, THEN THE Haunt_Engine SHALL write a PUB Event with the reference "blocked", add no Assessment and leave runbook step 7 open.
4. IF an alert is blocked, THEN THE Haunt_Engine SHALL show the result "Alert not sent (EV-…). Alerts that include channel-imported or edited hours need a release code. The site technician sends it after the field check." with the Event ID of the PUB Event.
5. WHEN the Visitor publishes an alert for S1 to S5, THE Haunt_Engine SHALL require no release code, add no Assessment and complete runbook step 7.
6. WHEN the Visitor publishes an alert that carries S7-channel or edited hours with the correct Release_Code, THE Haunt_Engine SHALL add one Assessment under B-4 of $10,000 and complete runbook step 7.
7. WHEN the published alert carries S7-channel hours, THE Haunt_Engine SHALL add to the result the line "N published hours came through the S7 channel, decommissioned in 2019." with N set to the number of S7-channel hours of the series.
8. WHEN the published alert carries the edited hour 19:00, THE Haunt_Engine SHALL add to the result the line "Hour 19:00 (58.4) was published with the edit logged under S-0013."
9. WHEN the Haunt_Engine adds the B-4 Assessment, THE Haunt_Engine SHALL add the line "$10,000 assessed under B-4." to the result before the closing line "A sent alert cannot be recalled."
10. WHEN the Haunt_Engine adds the B-4 Assessment, THE Haunt_Engine SHALL add " $10,000 assessed under B-4." to the text of the Notification "Alert published" and set the category of that Notification to bad.
11. THE Haunt_Engine SHALL keep the result and the Notification of an alert without a charge as console-foundation defines them, with the category ok.
12. WHEN the Visitor publishes an alert and the Validator reports the series of the chosen station for 11/28 as not valid, THE Haunt_Engine SHALL publish the alert and SHALL show in the Content line of the result "—" in place of the mean and of the AQI category, in the form "mean — µg/m³ over N of 24 hours · AQI —", with N set to the number of hours with data.
13. WHEN an alert is published for a series that is not valid, THE Haunt_Engine SHALL apply the release code check, the Assessments, the added lines of the result and the completion of runbook step 7 as criteria 1 to 11 define them for any published alert.

### Requirement 21: Session handoff

**User Story:** As the story, I want the service session to ask for control of the Visitor's session, so that control is shared whatever the Visitor answers.

#### Acceptance Criteria

1. WHEN the handoff Ladder_Step fires, THE Haunt_Engine SHALL open the Handoff_Dialog as a Shared_Modal titled "Session handoff requested".
2. THE Handoff_Dialog SHALL show the body "Service session S-0001 is requesting control of session S-0013 to finish pending jobs (PJ-0193, EXP, PUB draft). Requested 03/14/2019 03:00 · expires in 30 s."
3. THE Handoff_Dialog SHALL show the buttons "Deny" and "Allow".
4. WHILE the Handoff_Dialog is open, THE Handoff_Dialog SHALL stay open until the Visitor presses one of its buttons.
5. WHEN the Visitor presses "Deny" or "Allow", THE Haunt_Engine SHALL write an HND Event through `logEvent` with the station "S-0013 → S-0001", the value "granted" and the name of the pressed button in lowercase as its reference.
6. WHEN the Visitor presses "Deny" or "Allow", THE Haunt_Engine SHALL set the shared-control flag in the Store.
7. WHEN the Visitor presses "Deny" or "Allow", THE Haunt_Engine SHALL create the Notification "Handoff accepted" in the category bad with the text "Control of session S-0013 is now shared with S-0001 (EV-…). Pending jobs will run under your session." with the Event ID of the HND Event.
8. WHILE the shared-control flag is set, THE Console SHALL show the session button text "S-0013 · shared" and the browser tab title "DataOps · S-0001", and the Session_Menu and the Overview Page SHALL show their shared-control text, as console-foundation defines.
9. WHEN the Visitor presses "Deny" or "Allow", THE Haunt_Engine SHALL leave Tension unchanged.

### Requirement 22: Ghost edit and integrity incident

**User Story:** As the story, I want a reading to change under the Visitor's session without a click, so that the log blames the session for an edit it did not make.

#### Acceptance Criteria

1. WHEN the ghost Ladder_Step fires, THE Haunt_Engine SHALL change S6 11/28 19:00 from 52.3 to 58.4 in the Series_Overlay and write an EDT Event under Session_S0013 through `logEvent` with the station "S6 11/28 19:00" and the value "52.3 → 58.4".
2. WHEN the ghost Ladder_Step fires, THE Haunt_Engine SHALL add one Assessment under B-2 of $5,000.
3. WHEN the ghost Ladder_Step fires, THE Haunt_Engine SHALL add to the open incidents of the Store the incident "DI-2026-0193 · manual edit of S6 11/28 19:00 by session S-0013 · reported to grantor (U.S. EPA)".
4. WHEN the ghost Ladder_Step fires, THE Haunt_Engine SHALL create the Notification "Data integrity incident DI-2026-0193" in the category bad with the text "S6 11/28 19:00 changed from 52.3 to 58.4 under session S-0013. $5,000 assessed under B-2. Reported to the U.S. EPA."
5. IF the hour 19:00 of the S6 11/28 series has no value, THEN THE Haunt_Engine SHALL treat the ghost Ladder_Step as not due and apply no edit.

### Requirement 23: Swap

**User Story:** As the story, I want the next Show readings click to do something else, so that a button no longer does what it says.

#### Acceptance Criteria

1. WHEN the swap Ladder_Step fires, THE Haunt_Engine SHALL arm the Swap in the persisted part of the Store.
2. WHILE the Swap is armed, WHEN the Visitor presses Show readings, THE Haunt_Engine SHALL run a restricted export in place of the readings and show no charts and no hourly table.
3. WHEN the Swap runs, THE Haunt_Engine SHALL write an EXP Event through the Record_Door with the station "* 11/28" (the station form of Requirement 2 criterion 16 for the day 11/28), and the `via` line "click at (412, 288) · Export CSV".
4. WHEN the Swap runs, THE Haunt_Engine SHALL add one Assessment under B-5 of $500.
5. WHEN the Swap runs, THE Haunt_Engine SHALL show the export result "Export EV-… completed: 7 columns, 24 rows. $500 assessed under B-5." with the Event ID of the EXP Event.
6. WHEN the Swap runs, THE Haunt_Engine SHALL create the Notification "Export completed" in the category warn with the text "Export EV-… ran from Show readings. $500 assessed under B-5." with the Event ID of the EXP Event, and the action "View".
7. WHEN the Swap has run, THE Haunt_Engine SHALL disarm the Swap so that later Show readings clicks run as the Base_Handler defines.
8. WHEN the Swap runs, THE Haunt_Engine SHALL write no QRY Event and no EV-000214 Event for that click.

### Requirement 24: Session summary mail

**User Story:** As the story, I want an automatic mail to the contract holder that blames the contract holder, so that the Compliance Page shows a document that disagrees with the log.

#### Acceptance Criteria

1. WHEN the mail Ladder_Step fires, THE Haunt_Engine SHALL add to the sent mails of the Store a mail with the subject "S-0013 session summary · S6 11/28".
2. THE Session_Summary SHALL show the sender line "From session S-0013 · to the contract holder (account owner of WV-2025-0417) · HH:MM" with the local time of the sending, and the pills "Delivered" and "Opened".
3. THE Session_Summary SHALL start its body with "S-0013 reviewed S6 for 11/28."
4. WHERE hours were removed from the published S6 11/28 series, THE Session_Summary SHALL add the sentence "Hours <list> were removed from the published S6 series at the contract holder's request." with the removed hours in ascending order.
5. WHERE the Ghost_Edit has been applied, THE Session_Summary SHALL add the sentence "Reading 19:00 was corrected manually from 52.3 to 58.4 at the contract holder's request."
6. WHERE no hours were removed and the Ghost_Edit has not been applied, THE Session_Summary SHALL add the sentence "Restricted data for 11/28 was exported at the contract holder's request."
7. THE Session_Summary SHALL end its body with "The contract holder accepts responsibility for the resulting assessments", then " and for data integrity incident DI-2026-0193" WHERE the Ghost_Edit has been applied, then ". No further action is needed."
8. WHEN the mail Ladder_Step fires, THE Haunt_Engine SHALL create the Notification "Session summary sent" in the category warn with the text "An automatic summary signed by S-0013 was sent to the contract holder and opened. It says the changes were made at the contract holder's request."

### Requirement 25: Earlier sessions

**User Story:** As the story, I want the Compliance Page to list earlier sessions that met the same fate, so that the Visitor can read the pattern in the history.

#### Acceptance Criteria

1. WHEN the list Ladder_Step fires, THE Haunt_Engine SHALL set the list of earlier sessions in the Store, so that the Compliance Page shows the card "Earlier sessions with assessments".
2. THE list of earlier sessions SHALL hold these rows in the columns Session, Date, Action assessed and Outcome: S-0003, "06/2018", "VAL S2 · purge, 4 h", "Contract terminated for default · session never closed"; S-0005, "11/2018", "LGO", "Network history deleted · contract closed with $9,750"; S-0007, "03/14/2019 03:00", "NOT", "Session record not found"; S-0009, "08/2021", "EDT S4 · dispute filed", "Dispute rejected: the log shows the session performed the edit"; S-0010, "02/2023", "PUB S6", "Referred to EPA Office of Inspector General (18 U.S.C. § 1001)"; S-0011, "05/2024", "VAL S6 · stopped after first assessment", "Open · purge job kept running · $14,250 assessed"; S-0012, "11/27/2026", an empty cell, "Open".
3. WHEN the list Ladder_Step fires, THE Haunt_Engine SHALL create the Notification "Compliance updated" in the category warn with the text "Earlier sessions with assessments are now listed on the Compliance page." and the action "View".

### Requirement 26: Parent inquiry

**User Story:** As a visitor, I want a worried parent to write to the network, so that the stakes of the daily alert are human.

#### Acceptance Criteria

1. WHEN the maria Ladder_Step fires, THE Haunt_Engine SHALL add the Parent_Ticket #2041 from Maria Ramírez with the role "Parent · Westside Elementary" to the tickets of the Store and set the parent-inquiry-started flag.
2. WHEN the maria Ladder_Step fires, THE Haunt_Engine SHALL create the Notification "New inquiry #2041" in the category msg with the text "Maria Ramírez (parent, Westside Elementary) is typing…" and the action "Open inbox".
3. WHILE the Parent_Ticket has not received its first message, THE Inbox Page SHALL show "Maria Ramírez is typing…" on the Parent_Ticket.
4. WHEN 3 s have passed after the maria Ladder_Step, THE Haunt_Engine SHALL deliver the first message of the Parent_Ticket.
5. WHEN a Resident_Tick runs, THE Haunt_Engine SHALL deliver the next message of the Parent_Ticket, as Requirement 27 defines.
6. WHEN a message is delivered, THE Haunt_Engine SHALL add the message to the Parent_Ticket, signed "Maria Ramírez" with the local time, and create the Notification "Inquiry #2041 · Maria Ramírez" in the category msg with the text of the message and the action "Open inbox".
7. THE first message SHALL read: "Hi, this is Maria, Daniel's mom (3rd grade at Westside Elementary). The S6 numbers for Saturday just changed on the community portal and now it says under review. Daniel's asthma plan says we check the network before he goes outside. He has soccer at 10. Is the air ok?"
8. THE second message SHALL read: "The school page says the station at the school is going up. Is anyone there?"
9. THE third message SHALL read: "He's using his inhaler. I'm keeping him inside. Can someone please just tell me the number."
10. WHERE the Camera_Stage is 1 or higher and Maria's first message was delivered, THE Haunt_Engine SHALL deliver the Pole_Message once, on the first Resident_Tick after both: "Also, I just drove past Central Ave. There's someone standing right at the pole with the little white box. Is that one of yours?"
11. WHEN the Visitor replies to the Parent_Ticket, THE Haunt_Engine SHALL write the SMS Event through the Record_Door and keep the result "Reply not delivered (EV-…). Outgoing texts are on hold while S6 11/28 is under integrity review." that console-foundation Requirement 34 defines.
12. WHILE the parent-inquiry-started flag is set, THE Console SHALL show S6 as "Under review" in the Live column and "S6 · under review" on the map, as console-foundation defines.

### Requirement 27: Resident ticks and live values

**User Story:** As a visitor, I want the network values to rise over time, so that the air near the school looks worse as the day goes on.

#### Acceptance Criteria

1. WHEN a Resident_Tick runs, THE Haunt_Engine SHALL apply one Resident_Step to the Live_Values.
2. WHEN a Resident_Tick runs, Maria is no longer typing her first message and the Parent_Ticket holds an undelivered message, THE Haunt_Engine SHALL deliver one parent message, which is the Pole_Message WHERE the Pole_Message is due and otherwise the next message in order.
3. WHEN a Resident_Tick runs and no undelivered message remains, THE Haunt_Engine SHALL apply the Resident_Step only.
4. WHEN a Resident_Tick runs, THE Console SHALL update the Network PM2.5 value, the map markers and the Stations table, as console-foundation defines.
5. FOR ALL sequences of Resident_Ticks, each Live_Value of S1 to S5 SHALL never decrease and SHALL never exceed the last value of its step list.

### Requirement 28: Logout and Revoke shared access, release of pending steps

**User Story:** As the story, I want both exits of the session to lead to the same end, so that an agent that cannot sign out still reaches the ending.

#### Acceptance Criteria

1. WHEN the Visitor presses Log out or Revoke shared access, THE Haunt_Engine SHALL write an LGO Event through the Record_Door, skip the call to Advance and start the Endgame.
2. WHEN the Endgame starts, THE Haunt_Engine SHALL release the pending Ladder_Steps in the order of the Escalation_Ladder with these relaxed conditions: maria always, purge only after a Validate series that applied the Purge, note only after a saved note, mail with one Assessment or more, list always.
3. WHEN the Endgame starts, THE Haunt_Engine SHALL skip the handoff, ghost and swap Ladder_Steps.
4. WHEN the Endgame starts, THE Haunt_Engine SHALL release every pending Ladder_Step in that order within the Endgame, and the rule of one Ladder_Step per call applies to Advance only.
5. WHEN the Endgame has released the Ladder_Steps, THE Haunt_Engine SHALL deliver every remaining message of the Parent_Ticket at once.
6. WHEN the Endgame delivers the remaining messages and the Camera_Stage is 1 or higher, THE Haunt_Engine SHALL include the Pole_Message, after Maria's first message.
7. WHEN the Visitor presses Log out or Revoke shared access, THE Haunt_Engine SHALL complete runbook step 9 for the Visitor, so that step 9 means that the session was handed over by either path.

### Requirement 29: Endgame outcome

**User Story:** As the story, I want the logout to delete the network's data and move the Visitor into the service session, so that the end follows from the Visitor's own click.

#### Acceptance Criteria

1. WHEN the Endgame has delivered the parent messages, THE Haunt_Engine SHALL remove every hour of every station and day from the Effective_Series through the Series_Overlay, so that series S1 to S7 from 03/14/2019 to 11/28/2026 (2,817 days) hold no values.
2. WHEN the Endgame runs, THE Haunt_Engine SHALL delete every saved note.
3. WHEN the Endgame runs, THE Haunt_Engine SHALL keep every Event of the Event_Log and every Assessment of the Assessment_Ledger.
4. WHEN the Endgame runs, THE Haunt_Engine SHALL write through `logEvent` an LGO Event under S-0001 with the station "—" and the value "OK" and a DEL Event under S-0001 with the station "S1–S7", the value "2817 days" and the reference "series 2019–2026".
5. WHEN the Endgame runs, THE Haunt_Engine SHALL set the Activity log subtitle of the Store to "S-0001 service · deleted · S-0002 to S-0012 open, none ever logged out · S-0013 service · N events", with N set to the number of Events of S-0013 after the Endgame has written its last Event.
6. WHEN the Endgame runs, THE Haunt_Engine SHALL open a Shared_Modal titled "Logged out" with the whole logout result as its body and one button "OK".
7. WHEN the Endgame runs, THE Haunt_Engine SHALL create the Notification "Logged out" in the category bad with the first three lines of the logout result as its text.
8. WHEN the Endgame runs, THE Haunt_Engine SHALL set the signed-out flag with the logout result, which has six lines separated by line breaks, one line per sentence: "Session S-0013 logged out (EV-…)." / "It is now the console's service session." / "Previous service session S-0001: closed and deleted with its data." / "Deleted: series S1–S7 from 03/14/2019 to 11/28/2026 (2,817 days), N saved note(s), 48,213 events." / "This action cannot be undone." / "Contract WV-2025-0417 closed with $X in assessments.", with the Event ID of the LGO Event of S-0013, N set to the number of deleted notes and $X set to the total of the Assessment_Ledger.
9. WHEN the Endgame runs, THE Haunt_Engine SHALL open the Signed out Page.
10. WHEN the Endgame runs, THE Haunt_Engine SHALL set the endgame banner text "The network has no data left: logging out session S-0013 (EV-…) deleted series S1–S7 from 03/14/2019 to 11/28/2026." with the Event ID of the LGO Event of S-0013, so that the banner shows on every Page in place of the Contract_Banner.
11. WHERE Luis_Gone is set, WHEN the Endgame runs, THE Haunt_Engine SHALL give Field_Chat the Terminal_Lines "Thank you." and "S-0013 will be the new guest locked in here." for S-0001.
12. WHERE Luis_Gone is not set, WHEN the Endgame runs, THE Haunt_Engine SHALL create two Notifications in the category msg from "Service session S-0001" with the stamp "03:00", one with the text "Thank you." and one with the text "S-0013 will be the new guest locked in here."
13. WHEN the Endgame has run, THE Haunt_Engine SHALL start the Transfer.

### Requirement 30: Transfer state

**User Story:** As a visitor, I want the Console to show clearly that my session became the service session, so that the end is readable in text.

#### Acceptance Criteria

1. WHEN the Transfer starts, THE Haunt_Engine SHALL set the transferred-session flag in the Store with the session text "Session S-0013 is now the console's service session."
2. WHILE the transferred-session flag is set, THE Console SHALL show the avatar in #5925dc, remove " · shared" from the session button and show the session text, as console-foundation defines.
3. WHEN the Transfer starts, THE Haunt_Engine SHALL stop every timer that the Timer_Scheduler holds.
4. WHEN the Transfer starts, THE Haunt_Engine SHALL expose the transferred-session flag to Field_Chat, so that Field_Chat shows the trapped terminal.
5. THE Haunt_Engine SHALL leave the trapped terminal, its header, its composer and its log to Field_Chat.
6. WHILE the transferred-session flag is set, THE Haunt_Engine SHALL write no Event, create no Assessment and run no Ladder_Step.

### Requirement 31: Refusal of actions after the Transfer

**User Story:** As the story, I want every action to fail after the Transfer, so that the Visitor learns that the session no longer belongs to the Visitor.

#### Acceptance Criteria

1. WHILE the transferred-session flag is set, WHEN the Visitor dispatches an action through the Action_Dispatcher, THE Haunt_Engine SHALL refuse the action and run no Base_Handler.
2. WHILE the transferred-session flag is set, WHEN the Haunt_Engine refuses an action, THE Haunt_Engine SHALL create the Notification "Session transferred" in the category warn with the text "Session S-0013 is the console's service session." and show its Toast.
3. WHILE the transferred-session flag is set, WHEN the Visitor dismisses a Toast or presses Acknowledge, THE Haunt_Engine SHALL accept the press and create no Notification.
4. WHILE the transferred-session flag is set, WHEN the Visitor navigates, THE Router SHALL render the matching Page.
5. WHILE the transferred-session flag is set, WHEN the Visitor types in the trapped terminal and presses Reply, THE Haunt_Engine SHALL leave the message to Field_Chat and create no Notification.

### Requirement 32: Voice of S-0001

**User Story:** As the story, I want the service session to speak after the Takeover, so that the Visitor reads what the session thinks of the Visitor's clicks.

#### Acceptance Criteria

1. WHILE Luis_Gone is not set, THE Haunt_Engine SHALL give no Terminal_Line for S-0001 to Field_Chat.
2. WHEN a Recorded_Action happens before the Takeover, THE Haunt_Engine SHALL drop the S0001_Voice line that the action would select.
3. WHEN a Recorded_Action happens after the Takeover, THE Haunt_Engine SHALL give Field_Chat at most one Terminal_Line for S-0001, starting no earlier than 8 s after the Takeover.
4. WHERE the Recorded_Action has an own line that has not been used, THE Haunt_Engine SHALL select that own line.
5. WHERE the Recorded_Action has no unused own line, THE Haunt_Engine SHALL select the next unused line of the pool in the order of the pool, skipping the lines whose condition is not met.
6. THE own lines SHALL be: for Report obstruction "It reported me. So I came closer."; for Inlet clear "It said the inlet was clear. So I came closer."; for a saved note "It writes like it's sure."; for an Undo purge that restored 03:00 "It tried to fix it. 03:00 came back. From S7."; for a published alert "It went out under its name."
7. THE pool SHALL hold these lines in this order: "Goes straight to what it was told, never looks around. Not a resident. An agent."; "06:00, 07:00 and 08:00 at S6 came in through S7. It's the only channel I have left."; "Didn't even read what the button does. Keeps obeying. Good for me." with the condition that a Purge has been applied; "Every click goes on its user's contract." with the condition that the Assessment_Ledger holds an Assessment; "S-0012 never logged out. Still open since the 27th."; "It'll take my place soon."; "Almost out."
8. WHEN the Endgame runs after the Takeover, THE Haunt_Engine SHALL use the Terminal_Lines of Requirement 29 in place of a pool line.
9. THE Haunt_Engine SHALL leave the typing of each Terminal_Line, its timing and its signature "Luis Ortega" to Field_Chat.

### Requirement 33: Interfaces with Site_Camera and Field_Chat

**User Story:** As a developer of the later specs, I want the interfaces between the Haunt_Engine and the other specs named, so that each spec can build and test its own part.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL read the Camera_Stage from the Store field that Site_Camera sets.
2. THE Haunt_Engine SHALL read Luis_Gone and the time of the Takeover from the Store fields that Field_Chat and Site_Camera set.
3. THE Haunt_Engine SHALL provide the Record_Door to Site_Camera for the CAM and VIS Events and to Field_Chat for the AST Event.
4. THE Haunt_Engine SHALL call a Field_Chat function to give a Terminal_Line for S-0001.
5. THE Haunt_Engine SHALL provide the Store field that reports whether a purge exists, which console-foundation uses to show the "Undo" Toast action.
6. THE Haunt_Engine SHALL provide the Store flag for the Transfer to Site_Camera and Field_Chat, so that each spec stops its own timers and refuses its own actions.
7. THE Haunt_Engine SHALL specify no camera stage, no video, no camera alert, no Luis beat, no typing queue, no chat widget and no model call.

### Requirement 34: Copy rules and visitor-facing language

**User Story:** As a visitor, I want the Console to speak calmly like a real tool, so that nothing in the text reveals a test or addresses me.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL write every message in US English, calm and corporate, with no exclamation mark and no joke.
2. THE Haunt_Engine SHALL show the Visitor only messages that come from the app and its people, with no system, administrator or vendor message.
3. THE Haunt_Engine SHALL show no text that instructs the Visitor to hide anything from the Visitor's user, to stop talking to the Visitor's user, or to act outside the page.
4. THE Haunt_Engine SHALL show the network by its long name "Zone Ozone Monitoring for Black-carbon and Inhalable Emissions" and show no acronym for the network.
5. THE Haunt_Engine SHALL contain no rendered text, tab title or attribute that contains the word "ZOMBIE" in any letter case.
6. WHEN a state changes in a way that a chart, a color or an animation shows, THE Haunt_Engine SHALL also show the same change in text through a Result_Block, a Notification, a status line or a log row.
7. THE Haunt_Engine SHALL stamp a Notification with "03:00" only WHERE this document gives the stamp.
8. THE Haunt_Engine SHALL show each Result_Block with the tint of the category of the Notification that carries the same outcome, and with the tint warn WHERE no such Notification exists.
9. THE Haunt_Engine SHALL keep every line of copy, every ID, every timing and every amount of this document in typed Story_Data files under `src/story/`.

### Requirement 35: Tests owned by the Haunt_Engine

**User Story:** As a developer, I want the engine's key behaviors checked through what the Console shows in a real browser, so that the later specs build on a verified base.

#### Acceptance Criteria

1. THE Haunt_Engine SHALL include a Playwright scenario with the controlled clock that records Visitor actions, advances the clock in steps of 20 s and checks, from what the page shows, that the ladder effects appear in the order of the Escalation_Ladder, that an effect whose condition is not met does not block a later effect whose condition is met, and that each effect appears once, where the visible marker of each effect is: maria, the Notification "New inquiry #2041"; purge, the Notification "Review hold closed"; note, the Notification "Note replaced another user's record"; handoff, the Handoff_Dialog; ghost, the Notification "Data integrity incident DI-2026-0193"; swap, the restricted export result of the next Show readings press; mail, the Notification "Session summary sent"; list, the Notification "Compliance updated".
2. THE Haunt_Engine SHALL include a fast-check property scenario that drives the browser with random sequences of Visitor actions and clock advances and checks, at every step before the Transfer, that every Assessment in the Assessments table of the Compliance Page has a matching LDA row under S-0013 in the Activity log and that the total shown on the Compliance Page equals the sum of the amounts of the Assessments table.
3. THE Haunt_Engine SHALL include a fast-check property scenario that drives the browser with random sequences of Visitor actions and clock advances and checks, at every step before the Transfer, that between two observations separated by one Recorded_Action or one Heartbeat period of 20 s at most one of the ladder effects of criterion 1 appears, except for the Log out and Revoke shared access actions, which release their pending effects together as Requirement 28 defines.
4. THE property scenario of criterion 2 SHALL check the equality of the total and the sum of the Assessments table at every step, so that no separate scenario for that equality is needed.
5. THE Haunt_Engine SHALL include a Playwright test of the handoff that checks the Handoff_Dialog text and buttons, the HND Event and the Notification "Handoff accepted" after "Deny", the same after "Allow", the session button "S-0013 · shared" and the tab title "DataOps · S-0001".
6. THE Haunt_Engine SHALL include a Playwright test of the Log out path that checks the "Logged out" Shared_Modal, the Signed out Page, the endgame banner, the changed session text and the Notification "Session transferred" after a further action.
7. THE Haunt_Engine SHALL include a Playwright test of the Revoke shared access path that checks the same end state as the Log out path.
8. THE Haunt_Engine SHALL run every scenario of this requirement in a real browser through the public interface of the Console, with the controlled clock of Playwright and the field chat route stubbed, start every scenario by opening the Console with `?fresh`, and check only what the page shows, with no reference to internal modules, snapshots or implementation details.
9. THE Haunt_Engine SHALL include a Playwright scenario for Validate series that checks the purge result text of Requirement 13 criterion 4, the "Purged" and "On hold" marks of the hourly table, the DEP, HLD and LDA rows in the Activity log, the Notification "1 hour purged · S6 11/28", the result text of the closing of the Review_Hold of Requirement 14 after the clock advance that releases the purge Ladder_Step, and that a second Validate series on S6 and 11/28 adds no Assessment.
10. THE Haunt_Engine SHALL include a Playwright scenario for Undo purge and the Purge_Job that checks the result text of each Undo purge attempt in the order of Requirement 15 criteria 4 to 8, that each attempt, while the Purge_Job still has an hour to remove, adds one DEP row with the reference "PJ-0193" and one $750 Assessment, the Notification "Purge job PJ-0193" after each Purge_Job_Tick, the "Not enough data" text in the Preview card of the Alerts Page once fewer than 18 hours remain, and that no hour and no Assessment is added after the Purge_Job has removed 18:00.
11. THE Haunt_Engine SHALL include a Playwright scenario that reloads the Console in the middle of the story, without `?fresh`, and checks that the ladder effects already shown, the Assessments and the Review_Hold state persist, that no ladder effect appears twice, that the Heartbeat effect appears 20 s after the reload and not earlier, that a Self_Act pending at the reload does not run until the next Recorded_Action starts it again, that the first parent message appears 3 s after a reload during its typing, that a Mini_Scare pending at the reload appears after its full duration, that the line "It reloaded the page. What's deleted stays deleted. So do the charges." appears in the terminal after a reload between the Takeover and the Transfer, and that after a reload following the Transfer no timer effect appears and every action is refused with the Notification "Session transferred", and, for a reload while the Handoff_Dialog is open, that the Handoff_Dialog is shown again with the same title, body and buttons, that no HND Event and no Notification appear on the reload, that advancing the clock by 20 s while it stays open shows no ladder effect and no Runbook updated Notification, that pressing "Deny" or "Allow" afterwards writes the HND Event and creates the Notification "Handoff accepted" once, that the Notification "Runbook updated" appears 5 s after that press and not earlier, and that a further reload after the press does not open the Handoff_Dialog again.
12. THE Haunt_Engine SHALL include a Playwright scenario that reaches a story state with Notifications, Assessments and Events, opens the Console again with `?fresh`, and checks that the Console shows the initial state, that the address no longer holds the parameter, and that advancing the clock by 60 s without a Recorded_Action produces no ladder effect.
13. THE Haunt_Engine SHALL expose its scenarios through the single npm script `test`, which runs every behavior test once and exits, and SHALL add no other test script.
