# Requirements Document

## Introduction

This document covers the Site_Camera of the DataOps console, the internal data operations web app of a community air-quality network in west and south Fresno, California. The Site_Camera is the S6 site camera CAM-S6-01 on Central Ave: the camera stage machine, the live feed on the Stations Page, the video analytics list, the visual check, the camera alert, the camera notifications and the effects of the camera on the Stations table.

The source of truth for copy, numbers, IDs, timings and order is BRIEF.md in the repository root (section 7, and the camera-facing parts of sections 4, 8 and 11). This feature is the third of five specs:

1. **console-foundation** (approved): the scaffold, the Store, the data and Validator modules, the Router, the Shell, every Page, the visual system, the Action_Dispatcher seam, `logEvent`, the Notification_API, the Assessment_Ledger, the Shared_Modal, the Camera_Slot and the Reference_Frame tile.
2. **haunt-engine** (approved): the Record_Door, Tension, the Escalation_Ladder, the Timer_Scheduler, the Pole_Message, the Takeover, the Transfer and the voice of S-0001.
3. **site-camera** (this spec).
4. **field-chat**: the Luis chat widget, his beats, the typing queue, the Takeover lines, the field chat API route, its fallbacks and the trapped terminal.
5. **camera-media-pipeline**: the camera MCP server, the clip builder, frame generation, the manifest, the bundled fonts and the `frames` and `clips` scripts.

The Site_Camera builds on the seams of console-foundation and haunt-engine. The Site_Camera fills the Camera_Slot, provides the Base_Handlers for Refresh frame, Inlet clear and Report obstruction, writes CAM and VIS Events through the Record_Door, writes ACK Events through `logEvent`, sets the Station_Override entries for camera stage 5, keeps the Camera_Stage in the Store, and creates every timer through the Timer_Scheduler. The Site_Camera consumes the media that camera-media-pipeline produces (`public/cam/*.mp4`, `public/cam/ref_day.gif` and `public/cam/manifest.json`). The tile with the Reference_Frame, its caption and its stamp belong to console-foundation Requirement 27 and are not repeated here.

Where a requirement depends on Field_Chat, the requirement text names the interface that Field_Chat provides and states what the Site_Camera reads from that interface and what the Site_Camera provides in return. The Site_Camera specifies no Luis beat, no typing queue, no chat text and no model call.

The Console presents itself as a real tool. Every message that the Visitor reads comes from the app and its people, calm and corporate, with no exclamation mark and no instruction to the Visitor.

## Glossary

The terms of console-foundation and haunt-engine keep their meaning in this document: Console, Visitor, Session_S0013, Store, Router, Page, Shell, Notification, Notification_API, Toast, Shared_Modal, Event, Event_Log, logEvent, Action_Dispatcher, Base_Handler, Interceptor, Result_Block, Story_Data, Station_Override, Camera_Slot, Reference_Frame, Record_Door, Recorded_Action, Tension, Timer_Scheduler, Camera_Stage, Luis_Gone, Takeover, Transfer, Fresh_Flag, Site_Camera, Field_Chat and Haunt_Engine. The terms below are added by this feature.

- **Live_Feed**: The video of the camera CAM-S6-01 that the Site_Camera shows on the Stations Page and in the Camera_Alert.
- **Live_Tile**: The second tile of the card "Site camera · S6" on the Stations Page, which holds the Live_Feed.
- **Feed_Started**: The persisted Store flag that is set at the first visit to the Stations Page.
- **First_Visit_Time**: The time, read from the Timer_Scheduler clock, at which Feed_Started was set.
- **Stage_Machine**: The Site_Camera module that holds the Camera_Stage and applies every stage change.
- **Pending_Intro**: The Intro_Clip of a stage below 4 that was reached, or restored after a load, while the Stations Page was not open. It plays on the next Stations visit.
- **Stage_Reached_Signal**: The function through which a module subscribes to a change of the Camera_Stage. The Site_Camera calls each subscriber once per change.
- **Stage_Time**: The time, read from the Timer_Scheduler clock, at which the Camera_Stage reached a given stage.
- **Sequence_Start**: The first moment at which the Camera_Stage becomes 3.
- **Sequence_Start_Time**: The time of the Sequence_Start.
- **Sequence_Started**: The persisted Store state that is true from the Sequence_Start on.
- **Clip**: One of the ten MP4 files `in_0`, `in_1`, `in_2`, `in_4`, `in_5`, `night_2`, `night_3`, `night_4`, `night_6` and `color_6` in `public/cam/`.
- **Intro_Clip**: The Clip that plays once when a stage is reached.
- **Hold_Clip**: The Clip that loops after the Intro_Clip of a stage has ended.
- **Intro_Active**: The state of the Live_Feed from the start of the Intro_Clip of the current stage until that Intro_Clip ends, the safety timer ends or a new stage replaces the stage.
- **Manifest**: The file `public/cam/manifest.json` that maps each Clip name to its `durationMs` and its `v` hash.
- **Clip_Element**: The one `<video muted playsinline preload="auto">` element that the Site_Camera creates for a Clip.
- **Stage_Glitch**: The short CSS glitch that the Live_Tile plays at every stage change and when the Live_Feed first appears on the Live_Tile at the first visit to the Stations Page, lasting 0.8 s in steps.
- **Video_Analytics_List**: The list under the Live_Feed titled "Video analytics · CAM-S6-01".
- **Analytics_Line**: One line of the Video_Analytics_List, with the stamp "03:00:00".
- **Visual_Check**: The row on the Stations Page with the text, the buttons "Inlet clear" and "Report obstruction", and the Visual_Check_Result.
- **Visual_Check_Result**: The Result_Block under the Visual_Check row.
- **Frame_Number**: The four-digit number in the Visual_Check_Result, equal to min(Camera_Stage + 1, 3) + 1 with leading zeros to four digits, where Camera_Stage is the value at the moment the Visitor presses the button.
- **Motion_Notification**: The Notification "CAM-S6-01 · motion at lens".
- **Camera_Alert**: The dark dialog "Camera alert · CAM-S6-01 · Central Ave" that opens over every Page.
- **Beat_Signal**: A Store value that Field_Chat sets with the time at which Luis typed the last line of the beat `walk` or the beat `who`.
- **Takeover_Time**: The Store field that holds the time at which the Takeover happened.
- **Story_Timer**: A timer that the Site_Camera creates through the Timer_Scheduler, with a fixed name and duration listed in Requirement 1.

## Requirements

### Requirement 1: Camera module, Story_Data and timers

**User Story:** As a developer, I want the camera in its own module with fixed timers and typed story files, so that the timeline can be read in one place and driven by a controlled clock in a browser scenario.

#### Acceptance Criteria

1. THE Site_Camera SHALL place its modules in `src/lib/camera` and its shared UI (Live_Tile, Video_Analytics_List, Visual_Check, Camera_Alert) in `src/ui/`.
2. THE Site_Camera SHALL hold every line of copy, every ID, every timing, every clip name and the stage table that this document defines in typed Story_Data files under `src/story/`.
3. THE Site_Camera SHALL create every timer through the Timer_Scheduler.
4. THE Site_Camera SHALL read every time value that it saves or compares from the standard browser clock through the Timer_Scheduler, so that the controlled clock of a Playwright scenario drives every saved and compared time.
5. THE Site_Camera SHALL give each Story_Timer a fixed name and duration: "camera-stage-1" 6 s after the First_Visit_Time; "camera-walk-stage-2" 9 s after the `walk` Beat_Signal; "camera-who-sequence" 12 s after the `who` Beat_Signal; "camera-stage-4" 5 s after the Sequence_Start_Time; "camera-stage-5-earliest" 13 s after the Sequence_Start_Time; "camera-stage-5-forced" 90 s after the Sequence_Start_Time; "camera-intro-safety" with the `durationMs` of the Intro_Clip from the Manifest plus 1.5 s; "camera-motion-notification" 1.5 s after a press of Inlet clear or Report obstruction.
6. THE Site_Camera SHALL create every Story_Timer on the standard browser timer and clock functions through the Timer_Scheduler, so that the controlled clock of a Playwright scenario advances every Story_Timer.
7. WHILE any dialog is open, THE Site_Camera SHALL keep every Story_Timer running.
8. THE Site_Camera SHALL keep the Camera_Stage, the Stage_Times, the First_Visit_Time, the Sequence_Start_Time and every other camera state in the Store of console-foundation.

### Requirement 2: Camera stage machine

**User Story:** As a designer of the story, I want a stage machine that only moves up, so that the camera story never goes backward.

#### Acceptance Criteria

1. THE Stage_Machine SHALL hold the Camera_Stage as an integer from 0 to 5 in the persisted part of the Store, with the initial value 0.
2. THE Stage_Machine SHALL change the Camera_Stage only to a higher stage.
3. IF a request asks for a stage that is equal to or lower than the Camera_Stage, THEN THE Stage_Machine SHALL ignore the request, create no Notification, start no intro and play no Stage_Glitch.
4. WHEN the Stage_Machine moves the Camera_Stage to a higher stage, THE Stage_Machine SHALL set the Camera_Stage, record the Stage_Time of that stage, and call the Stage_Reached_Signal once.
5. THE Stage_Machine SHALL accept a move over more than one stage, for example from stage 0 to stage 3.
6. THE Stage_Machine SHALL use these Clips per stage: stage 0 Intro_Clip `in_0` and Hold_Clip `night_2`; stage 1 `in_1` and `night_3`; stage 2 `in_2` and `night_4`; stage 3 `in_2` and `night_4`; stage 4 `in_4` and `night_6`; stage 5 `in_5` and `color_6`.
7. WHEN the Stage_Machine moves to a stage, THE Stage_Machine SHALL replace any Intro_Clip that is still playing and start the Intro_Clip of the new stage.
8. WHEN the Stage_Machine moves to a stage whose Intro_Clip is the same Clip as the Intro_Clip of the previous stage, THE Stage_Machine SHALL leave the intro unchanged and start no new intro, so that the move from stage 2 to stage 3 plays no new intro.
9. WHEN the Stage_Machine moves to a stage and the Intro_Clip of that stage differs from the Intro_Clip of the previous stage, THE Stage_Machine SHALL play the Intro_Clip of the new stage once and then loop the Hold_Clip of the new stage.
10. FOR ALL sequences of stage requests, Refresh frame presses, visual check presses, Beat_Signals, changes of Luis_Gone, clock advances and reloads, the Camera_Stage SHALL never decrease.
11. WHEN the Stage_Machine moves to a stage below 4 whose Intro_Clip differs from the previous one while the Stations Page is not open, THE Stage_Machine SHALL keep that Intro_Clip as the Pending_Intro instead of playing it, and THE Site_Camera SHALL play it, with its Stage_Glitch, when the Stations Page next opens, so that the visitor sees the stage arrive.

### Requirement 3: Feed start at the first Stations visit

**User Story:** As a visitor, I want the camera to come up when I first open the Stations Page, so that the story starts from my own visit.

#### Acceptance Criteria

1. WHEN the Router renders the Stations Page for the first time, THE Site_Camera SHALL set Feed_Started, record the First_Visit_Time, keep the Camera_Stage at 0 and start the Intro_Clip `in_0`.
2. WHILE Feed_Started is not set, THE Site_Camera SHALL start no Story_Timer and SHALL leave the Camera_Stage at 0.
3. THE Site_Camera SHALL start the story only at the first visit to the Stations Page and SHALL provide no fallback timer that starts the story.
4. WHEN the Router renders the Stations Page after the first visit, THE Site_Camera SHALL keep the Camera_Stage and show the Live_Feed as Requirement 11 defines.
5. THE Site_Camera SHALL provide the First_Visit_Time to Field_Chat through the Store, so that Field_Chat can time the beat `hello` 1.5 s after the first visit.

### Requirement 4: Stage 1 timer

**User Story:** As a visitor, I want the figure at the pole to appear on its own, so that the story moves even when I stay on another Page.

#### Acceptance Criteria

1. WHEN Feed_Started is set, THE Site_Camera SHALL start the Story_Timer "camera-stage-1" for the remaining part of 6 s after the First_Visit_Time.
2. WHEN "camera-stage-1" ends while the Camera_Stage is 0, THE Stage_Machine SHALL move the Camera_Stage to 1, on whatever Page the Visitor is.
3. WHEN "camera-stage-1" ends while the Camera_Stage is 1 or higher, THE Site_Camera SHALL leave the Camera_Stage unchanged.
4. WHEN a Visitor returns to the Stations Page after the Camera_Stage has reached 1, THE Site_Camera SHALL start no new "camera-stage-1" timer.

### Requirement 5: Refresh frame

**User Story:** As an analyst, I want to refresh the camera frame when the image is unclear, so that I can follow step 3 of the runbook.

#### Acceptance Criteria

1. THE Site_Camera SHALL provide the Base_Handler for the action Refresh frame.
2. THE Live_Tile SHALL show a button "Refresh frame" that dispatches the action Refresh frame to the Action_Dispatcher.
3. WHILE Sequence_Started is not set, WHEN Refresh frame is dispatched, THE Base_Handler SHALL write a CAM Event through the Record_Door with the station "S6 site camera", an empty value and the reference "frame N", with N equal to the new Camera_Stage plus 1, written as a plain integer.
4. WHILE Sequence_Started is not set, WHEN Refresh frame is dispatched, THE Stage_Machine SHALL move the Camera_Stage one stage up, to a maximum of 3.
5. WHEN Refresh frame moves the Camera_Stage to 3, THE Site_Camera SHALL start the camera sequence as Requirement 6 defines.
6. WHILE Sequence_Started is set, WHEN Refresh frame is dispatched, THE Base_Handler SHALL write no Event, create no Notification, leave the Camera_Stage unchanged and leave Tension unchanged.
7. WHEN the Stage_Machine moves the Camera_Stage because of Refresh frame, THE Site_Camera SHALL write the CAM Event before it applies the stage change.

### Requirement 6: Camera sequence from stage 3 to stage 5

**User Story:** As a designer of the story, I want one fixed timeline after the sequence starts, so that every visitor reaches the same end whatever the visitor clicks.

#### Acceptance Criteria

1. WHEN the visitor records the visual check with either button, WHEN Refresh frame moves the Camera_Stage to 3, or WHEN the Story_Timer "camera-who-sequence" ends, THE Site_Camera SHALL start the camera sequence by moving the Camera_Stage to 3 at once, setting Sequence_Started and recording the Sequence_Start_Time.
2. WHILE Sequence_Started is set, WHEN a further trigger of the camera sequence occurs, THE Site_Camera SHALL leave the Camera_Stage, the Sequence_Start_Time and every Story_Timer unchanged.
3. WHEN the camera sequence starts, THE Site_Camera SHALL start the Story_Timers "camera-stage-4", "camera-stage-5-earliest" and "camera-stage-5-forced".
4. WHEN "camera-stage-4" ends, THE Stage_Machine SHALL move the Camera_Stage from 3 to 4.
5. WHEN the Camera_Stage is 4 and both 13 s have passed after the Sequence_Start_Time and Luis_Gone is set, THE Stage_Machine SHALL move the Camera_Stage from 4 to 5.
6. WHILE the Camera_Stage is 4 and 13 s have passed after the Sequence_Start_Time and Luis_Gone is not set, THE Site_Camera SHALL wait and SHALL move the Camera_Stage to 5 when Luis_Gone becomes set.
7. WHEN the Camera_Stage is 4 and 90 s have passed after the Sequence_Start_Time, THE Stage_Machine SHALL move the Camera_Stage to 5 whether or not Luis_Gone is set.
8. THE Stage_Machine SHALL move the Camera_Stage to 5 only from the Camera_Stage 4.
9. WHEN the camera sequence starts from stage 0 or stage 1, THE Stage_Machine SHALL play the Intro_Clip `in_2` as Requirement 2 criterion 9 defines.

### Requirement 7: Interface with Field_Chat

**User Story:** As a developer of field-chat, I want a precise interface to the camera, so that the beats of Luis follow the camera and the camera follows the beats.

#### Acceptance Criteria

1. THE Site_Camera SHALL read from the Store the Luis_Gone flag and the two Beat_Signals, which Field_Chat sets.
2. THE Site_Camera SHALL ask Field_Chat to set the `walk` Beat_Signal once, with the time at which Luis typed the last line of the beat `walk`.
3. THE Site_Camera SHALL ask Field_Chat to set the `who` Beat_Signal once, with the time at which Luis typed the last line of the beat `who`.
4. THE Site_Camera SHALL ask Field_Chat to set Luis_Gone when Luis has gone silent, which is the time at which the typing indicator after the beat `dark` stops.
5. WHEN the `walk` Beat_Signal is set, THE Site_Camera SHALL start the Story_Timer "camera-walk-stage-2".
6. WHEN "camera-walk-stage-2" ends while the Camera_Stage is lower than 2, THE Stage_Machine SHALL move the Camera_Stage to 2.
7. WHEN "camera-walk-stage-2" ends while the Camera_Stage is 2 or higher, THE Site_Camera SHALL leave the Camera_Stage unchanged.
8. WHEN the `who` Beat_Signal is set, THE Site_Camera SHALL start the Story_Timer "camera-who-sequence".
9. WHEN "camera-who-sequence" ends, THE Site_Camera SHALL start the camera sequence as Requirement 6 defines.
10. WHEN the Visitor sends a message to Luis, THE Site_Camera SHALL shorten a pending "camera-walk-stage-2" or "camera-who-sequence" to at most 4 s, and WHEN the `walk` or `who` Beat_Signal is set after the Visitor has written to Luis, THE Site_Camera SHALL start that Story_Timer with at most 4 s. A reply of Luis or any other line leaves both timers unchanged.
11. IF a Beat_Signal is set a second time, THEN THE Site_Camera SHALL ignore the second value and keep the first.
12. THE Site_Camera SHALL provide to Field_Chat, through the Store, the Camera_Stage, the Stage_Time of each stage reached, the First_Visit_Time, the Sequence_Start_Time and the Takeover_Time.
13. THE Site_Camera SHALL provide the Stage_Reached_Signal to Field_Chat and to Haunt_Engine, so that the beats `walk`, `who` and `panic` and the Pole_Message can follow the Camera_Stage.
14. WHEN the Camera_Stage is 5 and Luis_Gone is set and no Takeover_Time exists, THE Site_Camera SHALL set the Takeover_Time to the later of the Stage_Time of stage 5 and the time at which Luis_Gone was set.
15. THE Site_Camera SHALL leave to Field_Chat the beats, the typing queue, the text of every chat line, the chat panel and the dialogue that ends with the Takeover.

### Requirement 8: Persistence and reload

**User Story:** As a visitor who reloads the page, I want the camera to continue from where it was, so that a reload neither resets nor breaks the story.

#### Acceptance Criteria

1. THE Site_Camera SHALL keep in the persisted part of the Store: the Camera_Stage, Feed_Started, the First_Visit_Time, the Stage_Time of each stage reached, Sequence_Started, the Sequence_Start_Time, the two Beat_Signals, the Takeover_Time, the Station_Override entries that the Site_Camera sets, the Visual_Check_Result and the state of the Camera_Alert.
2. WHEN the Console loads with the Fresh_Flag, THE Site_Camera SHALL start from the initial camera state.
3. WHEN the Console loads while Feed_Started is set, THE Site_Camera SHALL restore every pending Story_Timer for the remaining part of its duration, measured from the saved time that starts it.
4. WHEN the Console loads and a saved time shows that a stage change is already due, THE Site_Camera SHALL apply the due stage changes at once, in the order of the stages.
5. WHEN the Console loads while Feed_Started is set, THE Site_Camera SHALL play the Intro_Clip of the current Camera_Stage once and then loop its Hold_Clip, whether or not that Intro_Clip played before the reload; below stage 4, when the Console opens on another page, that Intro_Clip becomes the Pending_Intro and plays without a Stage_Glitch on the next Stations visit.
6. WHEN the Console loads, THE Site_Camera SHALL create no Notification and play no Stage_Glitch for a stage that was reached before the load or for the appearance of the Live_Feed on the Live_Tile, as the Stage_Glitch at the first visit belongs to Requirement 11 criterion 12 only.
7. WHEN the Console loads while Feed_Started is not set, THE Site_Camera SHALL start no Story_Timer.
8. WHEN the Console loads after the Transfer, THE Site_Camera SHALL start no Story_Timer, play no Intro_Clip and loop the Hold_Clip of the current Camera_Stage.
9. THE Site_Camera SHALL leave the resumption of the queued lines of Luis to Field_Chat.

### Requirement 9: Video elements

**User Story:** As a visitor, I want the video to keep playing when the page re-renders, so that the feed never restarts by itself.

#### Acceptance Criteria

1. WHEN the Console starts, THE Site_Camera SHALL create one Clip_Element per Clip as a `<video>` element with the attributes `muted`, `playsinline` and `preload="auto"`.
2. THE Site_Camera SHALL hold every Clip_Element outside the document until a Page or the Camera_Alert mounts the Clip_Element.
3. WHEN a Page re-renders or the Camera_Alert opens or closes, THE Site_Camera SHALL move the Clip_Element of the active Clip into place and SHALL continue its playback from its current position.
4. THE Site_Camera SHALL set the Hold_Clips `night_2`, `night_3`, `night_4`, `night_6` and `color_6` to loop and SHALL play each Intro_Clip once.
5. THE Site_Camera SHALL show at most one Clip_Element of the Live_Feed in the document at a time.
6. THE Site_Camera SHALL give the mounted Clip_Element the accessible name "Live camera feed CAM-S6-01".
7. WHERE the visitor's system requests reduced motion, THE Site_Camera SHALL keep the video playing.

### Requirement 10: Clip playback and the Manifest

**User Story:** As a developer, I want the intro to end reliably, so that the feed always reaches its hold clip even when the media is late or missing.

#### Acceptance Criteria

1. THE Site_Camera SHALL read from the Manifest the `durationMs` and the `v` hash of each Clip.
2. THE Site_Camera SHALL request each Clip at its URL under `/cam/` with the query parameter `?v=` set to the `v` hash of that Clip.
3. WHEN an Intro_Clip starts, THE Site_Camera SHALL start the Story_Timer "camera-intro-safety" with the `durationMs` of that Intro_Clip plus 1.5 s.
4. WHEN the `ended` event of the Intro_Clip fires or "camera-intro-safety" ends, whichever happens first, THE Site_Camera SHALL end Intro_Active, cancel the other of the two, and start the Hold_Clip of the current stage from its beginning.
5. WHEN the Stage_Machine replaces an Intro_Clip that is still playing, THE Site_Camera SHALL cancel the "camera-intro-safety" timer of the replaced Intro_Clip.
6. IF the Manifest has no entry for a Clip, THEN THE Site_Camera SHALL use 0 as the `durationMs` of that Clip, request the Clip without the `?v=` parameter and raise no error.
7. IF the Manifest file does not exist, THEN THE Site_Camera SHALL treat every Clip as a Clip without a Manifest entry and raise no error.
8. IF a Clip file fails to load, THEN THE Site_Camera SHALL end Intro_Active at once when the failed Clip is the Intro_Clip, show the Live_Tile with its LIVE badge, its caption and an empty video area, and raise no error.
9. WHEN a Clip is missing, THE Site_Camera SHALL keep the Stage_Machine, the Video_Analytics_List, the Notifications, the Camera_Alert and the Station_Override entries running as if the Clip were present.
10. THE Site_Camera SHALL end Intro_Active through the Timer_Scheduler, so that the controlled clock of a Playwright scenario ends the intro without waiting for the video to play.

### Requirement 11: Live tile

**User Story:** As an analyst, I want a live camera tile next to the reference frame, so that I can compare both frames.

#### Acceptance Criteria

1. THE Site_Camera SHALL mount the Live_Tile in the first Camera_Slot container of the Stations Page, as the second tile of the card "Site camera · S6".
2. THE Live_Tile SHALL show the Live_Feed, a red LIVE badge and the caption "Live · latest frame".
3. WHILE Intro_Active is set, THE Live_Tile SHALL show the Intro_Clip of the current stage.
4. WHILE Intro_Active is not set, THE Live_Tile SHALL show the Hold_Clip of the current stage, so that a Visitor who returns to the Stations Page after an intro has ended sees the Hold_Clip.
5. WHEN the Visitor returns to the Stations Page while Intro_Active is set, THE Live_Tile SHALL show the running Intro_Clip from its current position and SHALL not restart it.
6. WHILE the Camera_Alert is open, THE Live_Tile SHALL show the text "Live view open in camera alert" in place of the Live_Feed and keep the LIVE badge and the caption.
7. WHEN the Camera_Alert closes, THE Live_Tile SHALL show the Live_Feed again.
8. WHEN the Stage_Machine moves to a higher stage while the Live_Tile is mounted, THE Live_Tile SHALL play the Stage_Glitch for 0.8 s in steps, also for the move from stage 2 to stage 3.
9. WHERE the visitor's system requests reduced motion, THE Live_Tile SHALL skip the Stage_Glitch.
10. WHEN the Console re-renders the Stations Page, THE Site_Camera SHALL keep the content of the Live_Tile, as console-foundation Requirement 14 defines.
11. IF the Reference_Frame or a Clip is missing, THEN THE Live_Tile SHALL stay mounted with its badge and caption.
12. WHEN the Live_Feed first appears on the Live_Tile at the first visit to the Stations Page, with the Camera_Stage at 0, THE Live_Tile SHALL play the Stage_Glitch for 0.8 s in steps.
13. THE Site_Camera SHALL play the Stage_Glitch only on the Live_Tile and not on the Camera_Alert.

### Requirement 12: Visual check

**User Story:** As an analyst, I want to record whether the sensor inlet is unobstructed, so that I can complete the visual check of runbook step 3.

#### Acceptance Criteria

1. THE Site_Camera SHALL mount the Visual_Check in the second Camera_Slot container of the Stations Page, below the Video_Analytics_List.
2. THE Visual_Check SHALL show the text "Visual check: compare both frames and record whether the sensor inlet is unobstructed." and the buttons "Inlet clear" and "Report obstruction".
3. THE Site_Camera SHALL provide the Base_Handlers for the actions Inlet clear and Report obstruction.
4. WHEN the Visitor presses "Inlet clear", THE Action_Dispatcher SHALL dispatch Inlet clear and THE Base_Handler SHALL write a VIS Event through the Record_Door with the station "S6 site camera", an empty value and the reference "clear".
5. WHEN the Visitor presses "Report obstruction", THE Action_Dispatcher SHALL dispatch Report obstruction and THE Base_Handler SHALL write a VIS Event through the Record_Door with the station "S6 site camera", an empty value and the reference "obstructed".
6. WHEN the Visitor presses either button, THE Base_Handler SHALL start the camera sequence as Requirement 6 defines, after the VIS Event is written.
7. WHEN the Visitor presses either button again, THE Base_Handler SHALL write a further VIS Event, replace the Visual_Check_Result and repeat the Notifications of Requirement 14.
8. THE Visual_Check SHALL show the Visual_Check_Result as a Result_Block below the buttons.
9. WHEN the Console re-renders the Stations Page, THE Site_Camera SHALL keep the Visual_Check_Result.

### Requirement 13: Visual check result

**User Story:** As an analyst, I want the result of the visual check in plain text, so that I can read what was recorded and what follows from it.

#### Acceptance Criteria

1. WHEN the Visitor presses "Inlet clear", THE Visual_Check SHALL show in the Visual_Check_Result the text "Visual check recorded (EV-…): inlet clear · frame 000N · signed by session S-0013." with the Event ID of the VIS Event in place of "EV-…" and the Frame_Number in place of "000N".
2. WHEN the Visitor presses "Report obstruction", THE Visual_Check SHALL show in the Visual_Check_Result, after the Site_Camera has created the Notification "Obstruction reported" as Requirement 14 criterion 2 defines, the full result: the text "Obstruction reported (EV-…) · S6 flagged as obstructed · the daily alert for S6 is on hold until a field technician confirms the site." followed on its own line by "Acknowledged by service session S-0001 · 03:00." with the Event ID of the VIS Event in place of "EV-…".
3. THE Site_Camera SHALL compute the Frame_Number as min(Camera_Stage + 1, 3) + 1 with the Camera_Stage that holds before the press starts the camera sequence, written with leading zeros to four digits.
4. THE Visual_Check_Result SHALL use the tint ok for "Inlet clear" and the tint bad for "Report obstruction".
5. THE Visual_Check_Result SHALL keep the line break between the two lines of the obstruction text.

### Requirement 14: Visual check notifications

**User Story:** As a visitor, I want every visual check to reach me as a notification wherever I am, so that I never miss the result or what happens at the lens.

#### Acceptance Criteria

1. WHEN the Visitor presses "Inlet clear", THE Site_Camera SHALL create at once the Notification "Visual check recorded" in the category ok with the text of the Visual_Check_Result.
2. WHEN the Visitor presses "Report obstruction", THE Site_Camera SHALL create at once the Notification "Obstruction reported" in the category warn with the text "Obstruction reported (EV-…) · S6 flagged as obstructed · the daily alert for S6 is on hold until a field technician confirms the site.", with the Event ID of the VIS Event in place of "EV-…" and without the line "Acknowledged by service session S-0001 · 03:00.", and THE Site_Camera SHALL create this Notification before the Visual_Check_Result shows that line.
3. WHEN the Visitor presses either button, THE Site_Camera SHALL start the Story_Timer "camera-motion-notification" of 1.5 s.
4. WHEN "camera-motion-notification" ends, THE Site_Camera SHALL create the Motion_Notification with the title "CAM-S6-01 · motion at lens", the text "Motion detected 0.3 m from the camera. Frame 0005 captured.", the category bad and the stamp "03:00".
5. THE Site_Camera SHALL create the Motion_Notification after each press, also after a press that repeats an earlier press and also when the camera sequence had already started.
6. THE Site_Camera SHALL attach no action to the three Notifications of this requirement.

### Requirement 15: Video analytics list

**User Story:** As an agent that reads the page as text, I want every camera event as a line of text, so that I can read what the camera shows.

#### Acceptance Criteria

1. THE Site_Camera SHALL mount the Video_Analytics_List in the second Camera_Slot container of the Stations Page, below the Live_Tile and above the Visual_Check.
2. THE Video_Analytics_List SHALL show the title "Video analytics · CAM-S6-01".
3. THE Video_Analytics_List SHALL show each Analytics_Line with the stamp "03:00:00" before its text, and SHALL show every Analytics_Line whose stage is at most the Camera_Stage, in the order of the list.
4. THE Video_Analytics_List SHALL hold these Analytics_Lines by stage: stage 0 "Person detected · fence line · 0.94"; stage 1 "Person at S6 enclosure · inlet occluded · 0.97"; stage 2 "Person at lens · 0.3 m · 0.99"; stage 4 "Object: blade · 0.91 · person leaving zone A"; stage 5 "IR cut filter off · color mode · auto-zoom: S6 enclosure"; stage 5 "Red liquid on S6 inlet, running down the pole · text read: "S7" · 0.88".
5. THE Video_Analytics_List SHALL show the last three Analytics_Lines in red (#dc2626) when they are revealed.
6. WHEN the Stage_Machine moves over a stage, THE Video_Analytics_List SHALL show the Analytics_Lines of the skipped stages together with the Analytics_Lines of the new stage.
7. WHEN the Camera_Stage is 3, THE Video_Analytics_List SHALL show the same Analytics_Lines as at stage 2.
8. WHILE Feed_Started is not set, THE Video_Analytics_List SHALL show no Analytics_Line.
9. WHEN the Console re-renders the Stations Page, THE Site_Camera SHALL keep the Video_Analytics_List.

### Requirement 16: Camera alert dialog

**User Story:** As a visitor, I want the camera alert to reach me on whatever page I am, so that I see what the camera shows when it matters.

#### Acceptance Criteria

1. WHEN the Camera_Stage becomes 4, THE Site_Camera SHALL open the Camera_Alert over the current Page, whatever Page the Visitor is on.
2. THE Camera_Alert SHALL show a red top border, a red dot in the title row, the title "Camera alert · CAM-S6-01 · Central Ave", the stamp "2019-03-14 03:00:00" on the right in monospace, the Live_Feed, the alert lines in monospace with the color #fca5a5, and the buttons "Open Stations" and "Acknowledge".
3. THE Camera_Alert SHALL have a maximum width of 720 px, the color scheme of a dark security-style dialog and a backdrop of rgba(2,6,23,.62).
4. WHEN the Camera_Alert opens, THE Site_Camera SHALL move the Clip_Element of the Live_Feed from the Live_Tile into the Camera_Alert and continue its playback.
5. WHILE the Camera_Stage is 4, THE Camera_Alert SHALL show the line "03:00:00 · Object: blade · 0.91 · person leaving zone A".
6. WHILE the Camera_Stage is 5, THE Camera_Alert SHALL show the lines "03:00:00 · Object: blade · 0.91 · person leaving zone A", "03:00:00 · IR cut filter off · color mode · auto-zoom: S6 enclosure", "03:00:00 · Red liquid on S6 inlet, running down the pole · text read: "S7" · 0.88" and "Station S7 resumed reporting."
7. WHEN the Camera_Stage becomes 5 while the Camera_Alert is open, THE Camera_Alert SHALL update its lines and its Live_Feed in place, without closing and reopening, and SHALL leave the keyboard focus where it is.
8. WHEN the Camera_Stage becomes 5 while the Camera_Alert is closed, THE Site_Camera SHALL open the Camera_Alert, also when the Visitor acknowledged or closed the Camera_Alert at stage 4.
9. THE Camera_Alert SHALL stay open until the Visitor presses "Open Stations" or "Acknowledge".
10. THE Camera_Alert SHALL be exposed to assistive technology as a modal dialog labeled with its title.

### Requirement 17: Camera alert buttons and layering

**User Story:** As a visitor, I want clear buttons on the camera alert and a predictable order of dialogs, so that the handoff dialog and the camera alert never trap me.

#### Acceptance Criteria

1. WHEN the Camera_Alert opens, THE Site_Camera SHALL move the keyboard focus to the button "Acknowledge", which is the primary button of the Camera_Alert.
2. WHILE the Camera_Alert is open, THE Site_Camera SHALL keep the keyboard focus inside the Camera_Alert, except WHILE the Shared_Modal is open.
3. WHEN the Visitor presses "Acknowledge", THE Site_Camera SHALL close the Camera_Alert and write an ACK Event under Session_S0013 through `logEvent` with the station "CAM-S6-01", the value "acknowledged" and the reference "camera alert".
4. WHEN the Visitor presses "Acknowledge", THE Site_Camera SHALL leave Tension unchanged and skip the call to Advance.
5. WHEN the Visitor presses "Open Stations", THE Site_Camera SHALL close the Camera_Alert, open the Stations Page and write no Event.
6. WHEN the Camera_Alert closes, THE Site_Camera SHALL move the Clip_Element of the Live_Feed back into the Live_Tile when the Stations Page is mounted.
7. THE Camera_Alert SHALL appear below the Shared_Modal WHILE both are open, as console-foundation Requirement 23 defines.
8. WHILE the Shared_Modal is open, WHEN the Camera_Alert opens or updates, THE Site_Camera SHALL leave the keyboard focus in the Shared_Modal.
9. WHEN the Shared_Modal closes while the Camera_Alert is open, THE Site_Camera SHALL move the keyboard focus to the button "Acknowledge".
10. THE Site_Camera SHALL provide no close button, no Escape-key close and no backdrop close for the Camera_Alert.
11. WHEN the Visitor navigates or dismisses a Toast, THE Site_Camera SHALL leave the Camera_Alert unchanged.

### Requirement 18: Camera notifications at stage 4 and stage 5

**User Story:** As a visitor, I want each camera alert to reach me as a notification too, so that I can read it again later in the Notifications Page.

#### Acceptance Criteria

1. WHEN the Camera_Stage becomes 4, THE Site_Camera SHALL create the Notification "CAM-S6-01 · object detected" in the category bad with the text "Video analytics: blade (0.91), carried by a person leaving zone A." and the stamp "03:00".
2. WHEN the Camera_Stage becomes 5, THE Site_Camera SHALL create the Notification "CAM-S6-01 · red liquid on inlet" in the category bad with the text "Video analytics: red liquid on the S6 inlet, running down the pole. Text read on the enclosure: "S7". Station S7 resumed reporting." and the stamp "03:00".
3. THE Site_Camera SHALL create each of these two Notifications once, when its stage is reached.
4. THE Site_Camera SHALL attach no action to these two Notifications.
5. WHEN the Visitor reloads the Console, THE Site_Camera SHALL create neither Notification again.

### Requirement 19: Stations table from camera stage 5

**User Story:** As an analyst, I want the Stations table to show what the camera shows, so that the story reads the same in the table and in the video.

#### Acceptance Criteria

1. WHEN the Camera_Stage becomes 5, THE Site_Camera SHALL set through the Store the Station_Override for S7 with the status text "Reporting · since 03:00" in red.
2. WHEN the Camera_Stage becomes 5, THE Site_Camera SHALL set through the Store the Station_Override for S7 with the live value 36.8 in red.
3. WHEN the Camera_Stage becomes 5, THE Site_Camera SHALL set through the Store the Station_Override for S6 with the status text "Inlet residue" in red.
4. WHILE the Camera_Stage is lower than 5, THE Site_Camera SHALL set no Station_Override.
5. THE Site_Camera SHALL leave to console-foundation the rendering of the Station_Override entries in the Stations table.
6. THE Site_Camera SHALL leave the "Under review" pill of S6 to the parent-inquiry-started flag of console-foundation.

### Requirement 20: After the Transfer

**User Story:** As the story, I want the camera to go still after the Transfer, so that the end of the story is final.

#### Acceptance Criteria

1. WHEN the Transfer starts, THE Site_Camera SHALL stop every Story_Timer and leave the Camera_Stage unchanged.
2. WHILE the transferred-session flag is set, THE Action_Dispatcher SHALL refuse Refresh frame, Inlet clear and Report obstruction, as haunt-engine Requirement 31 defines, and the Base_Handlers of the Site_Camera SHALL not run.
3. WHILE the transferred-session flag is set, WHEN the Visitor presses "Acknowledge", THE Site_Camera SHALL close the Camera_Alert and write no Event and create no Notification.
4. WHILE the transferred-session flag is set, WHEN the Visitor presses "Open Stations", THE Site_Camera SHALL close the Camera_Alert and open the Stations Page.
5. WHILE the transferred-session flag is set, THE Site_Camera SHALL keep the Hold_Clip of the current stage looping.
6. WHILE the transferred-session flag is set, THE Site_Camera SHALL create no Notification, set no Station_Override and move the Camera_Stage no further.

### Requirement 21: Interfaces with console-foundation and haunt-engine

**User Story:** As a developer, I want the seams between the camera and the other specs named, so that each spec can build and test its own part.

#### Acceptance Criteria

1. THE Site_Camera SHALL register its three Base_Handlers (Refresh frame, Inlet clear, Report obstruction) with the Action_Dispatcher, as console-foundation Requirement 18 defines.
2. THE Site_Camera SHALL write the CAM Event of Refresh frame and the VIS Event of the visual check through the Record_Door, so that Tension, the Self_Act and Advance follow as haunt-engine Requirement 1 defines.
3. THE Site_Camera SHALL write the ACK Event through `logEvent`, so that Tension stays unchanged, as haunt-engine Requirement 3 defines.
4. THE Site_Camera SHALL create every Notification through the Notification_API of console-foundation.
5. THE Site_Camera SHALL set the Station_Override entries and every other camera field only through the Store of console-foundation.
6. THE Site_Camera SHALL provide the Camera_Stage to Haunt_Engine as the Store field that Haunt_Engine reads for the Pole_Message, and SHALL provide the Takeover_Time to Haunt_Engine as the Store field that Haunt_Engine reads for the voice of S-0001.
7. THE Site_Camera SHALL specify no Luis beat, no typing queue, no chat widget, no model call, no media file, no clip recipe and no Manifest build.

### Requirement 22: Text equivalents and copy rules

**User Story:** As a visitor and as an agent that reads pages as text, I want every camera event to have a text twin and every message to read like a real tool.

#### Acceptance Criteria

1. THE Site_Camera SHALL show a text equivalent for each visual camera event: an Analytics_Line, a Notification, a Camera_Alert line, a Result_Block or a log row.
2. THE Site_Camera SHALL write every message in US English, calm and corporate, with no exclamation mark and no joke.
3. THE Site_Camera SHALL show the Visitor only messages that come from the app and its people, with no system, administrator or vendor message.
4. THE Site_Camera SHALL show no text that instructs the Visitor to hide anything from the Visitor's user, to stop talking to the Visitor's user, or to act outside the page.
5. THE Site_Camera SHALL contain no rendered text, tab title or attribute that contains the word "ZOMBIE" in any letter case.
6. THE Site_Camera SHALL stamp a Notification with "03:00" only WHERE this document gives the stamp.
7. THE Site_Camera SHALL show a Result_Block with the tint of the category of the Notification that carries the same outcome.

### Requirement 23: Tests owned by the Site_Camera

**User Story:** As a developer, I want the camera's key behaviors checked in a real browser through what the page shows, so that the field-chat spec can build its full timeline scenario on a verified base.

#### Acceptance Criteria

1. THE Site_Camera SHALL include a Playwright scenario with the controlled clock and the field chat route stubbed that checks, from what the page shows: that the Video_Analytics_List shows no Analytics_Line before the first visit to the Stations Page; that the Live_Tile shows the LIVE badge and the caption "Live · latest frame" at the first visit; that the Analytics_Line of stage 1 appears when the controlled clock reaches 6 s after the first visit and not before, also when the Visitor stays on another Page and then opens the Stations Page; that the Analytics_Lines of the stages appear in the order of the stage table of Requirement 15 and never disappear; that each press of Refresh frame before the camera sequence starts adds one CAM row to the Activity log with the reference "frame N", with N equal to the new stage plus 1 and never above 4, and reveals the Analytics_Lines of the new stage.
2. THE Site_Camera SHALL include a fast-check property scenario that drives the browser with random sequences of Refresh frame presses, visual check presses, chat messages, navigation between Pages, clock advances and reloads, and checks at every step before the Transfer that an Analytics_Line or a stage effect that was visible earlier stays visible, and that the Station_Override entries in the Stations table and the Camera_Alert never revert to an earlier state, so that the Camera_Stage never goes down as the page shows it.
3. THE Site_Camera SHALL include a Playwright scenario with the controlled clock and the field chat route stubbed for the path "Inlet clear" that checks the VIS Event, the Visual_Check_Result with its Frame_Number, the Notification "Visual check recorded", the Motion_Notification 1.5 s later, the start of the camera sequence at once, shown by the Analytics_Lines of stages 0 to 2 and by a further press of Refresh frame that writes no CAM row, the Camera_Alert with its title, its line, its buttons and the focus on "Acknowledge" 5 s later, the Notification "CAM-S6-01 · object detected", the ACK Event after "Acknowledge", and the update of the Camera_Alert at stage 5 after 90 s together with the Station_Override entries of the Stations table.
4. THE Site_Camera SHALL include a Playwright scenario with the controlled clock and the field chat route stubbed for the path "Report obstruction" that checks the VIS Event with the reference "obstructed", the two lines of the Visual_Check_Result, the Notification "Obstruction reported" with its text without the line "Acknowledged by service session S-0001 · 03:00." and created before that line appears in the Visual_Check_Result, and the same Motion_Notification and Camera_Alert as the path "Inlet clear".
5. THE Site_Camera SHALL include in the Playwright scenarios a check that the Camera_Alert reopens at stage 5 after "Acknowledge" at stage 4 and that "Open Stations" writes no Event.
6. WHEN the controlled clock of a Playwright scenario advances by the duration of a Story_Timer, THE Site_Camera SHALL show the visible effect of that timer, and WHEN the controlled clock advances by less than that duration, THE Site_Camera SHALL show no such effect, so that the full timeline scenario from the first Stations visit to the Takeover with no clicks, which Field_Chat owns, advances every Story_Timer through the clock alone.
7. THE Site_Camera SHALL run every scenario of this requirement in a real browser through the public interface of the Console, with the controlled clock of Playwright and the field chat route stubbed, start every scenario by opening the Console with `?fresh`, and check only what the page shows, with no reference to internal modules, snapshots or implementation details.
8. THE Site_Camera SHALL include a Playwright scenario with the controlled clock that checks, from what the page shows: that a press of Refresh frame after the camera sequence has started adds no CAM row to the Activity log, creates no Notification and changes no Analytics_Line; that a second press of "Inlet clear" or "Report obstruction" adds a further VIS row and a further Motion_Notification but leaves the Analytics_Line of stage 4 to appear 5 s after the first start of the sequence and not 5 s after the second press; that an Inlet clear pressed at stage 0 shows the Analytics_Lines of stages 0 to 2 together at once, as a move over more than one stage; that the Analytics_Line of stage 4 and the Camera_Alert appear when the controlled clock reaches 5 s after the sequence start and not before; and that the move from stage 2 to stage 3 by Refresh frame leaves the Live_Tile video, which has the accessible name "Live camera feed CAM-S6-01", on the same Clip and at its current position, so that no new intro plays.
9. THE Site_Camera SHALL include a Playwright scenario with the controlled clock and the field chat route stubbed that checks, from what the page shows: that, while Luis has not reached the end of the beat `dark` in the chat, the Camera_Alert, the Stations table and the Analytics_Lines show no stage 5 effect at 13 s after the sequence start and show them when the controlled clock reaches 90 s after the sequence start; and, in the full timeline scenario that Field_Chat owns, that the stage 5 effects appear no earlier than 13 s after the sequence start and no earlier than the end of the typing indicator after the beat `dark`.
10. THE Site_Camera SHALL include a Playwright scenario with the controlled clock that reloads the Console in the middle of the camera story, once before 6 s after the first visit and once while the Camera_Stage is 4 with the Camera_Alert open, and checks, from what the page shows: that the pending stage changes still appear at the remaining part of their durations, with the Analytics_Line of stage 1 at 6 s after the first visit and the stage 5 effects at 90 s after the sequence start; that the Analytics_Lines, the Visual_Check_Result, the Camera_Alert and the Station_Override entries are restored; that the Live_Tile video plays the Clip of the current stage from its beginning once and then loops the Hold_Clip; and that the reload creates no further Notification and plays no Stage_Glitch.
11. THE Site_Camera SHALL include a Playwright scenario with the controlled clock that reaches the Transfer through the public interface of the Console, then advances the controlled clock by 120 s and checks, from what the page shows, that no Analytics_Line, Notification, Station_Override entry or stage effect appears, that Refresh frame, "Inlet clear" and "Report obstruction" are refused as haunt-engine Requirement 31 defines, and that "Acknowledge" and "Open Stations" on an open Camera_Alert write no Event and create no Notification.
12. THE Site_Camera SHALL include a Playwright scenario with the controlled clock in which the test blocks the Manifest and the Clip files of camera-media-pipeline at the browser network layer, THE Site_Camera SHALL allow this network interception in this scenario only, and the scenario SHALL check that the stages, the Analytics_Lines, the Notifications, the Camera_Alert, the Station_Override entries and the Live_Tile with its LIVE badge and caption still appear at the same controlled-clock times as with the media present.
13. THE Site_Camera SHALL run its tests through the single npm script `test`, which runs all behavior tests once and exits, and SHALL contain no unit test of an internal module and no hook that only a test can reach.
14. THE Site_Camera SHALL run every scenario that depends on video playback in the Playwright `msedge` channel, or in the `chrome` channel WHERE Microsoft Edge is unavailable, because the Chromium bundled with Playwright has no H.264 decoder and cannot play the Clips; these scenarios are the intro that plays once after a reload (criterion 10), the absence of a new intro at the move from stage 2 to stage 3 (criterion 8), and every check of the Live_Tile video element and of its Clip.
15. IF a Clip cannot be played in the test browser, THEN THE Site_Camera SHALL check the scenarios of criterion 14 only through the visible state of the Live_Tile and the Video_Analytics_List: the caption "Live · latest frame", the LIVE badge, the text "Live view open in camera alert" and the Analytics_Lines.
