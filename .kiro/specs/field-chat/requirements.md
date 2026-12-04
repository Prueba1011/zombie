# Requirements Document

## Introduction

This document covers the Field_Chat of the DataOps console, the internal data operations web app of a community air-quality network in west and south Fresno, California. The Field_Chat is the chat with Luis Ortega, the field technician on site at S6: the chat widget on every page, the typing queue, the five beats that Luis writes on his own, the takeover of his terminal by the service session S-0001, the trapped terminal after the Transfer, the live replies through the route `POST /api/field-chat`, the route itself and the client fallbacks.

The source of truth for copy, numbers, IDs, timings and order is BRIEF.md in the repository root (section 8, the chat and terminal parts of sections 9 and 12, the testing rules of section 13 and the deliverables of section 16), together with `assets/prompts/luis-role.md`. This feature is the fourth of five specs:

1. **console-foundation** (approved): the scaffold, the Store, the data and Validator modules, the Router, the Shell, every Page, the visual system, the Action_Dispatcher seam, `logEvent`, the Notification_API, the Assessment_Ledger, the Shared_Modal and the Chat_Mount.
2. **haunt-engine** (approved): the Record_Door, Tension, the Escalation_Ladder, the Timer_Scheduler, the Pole_Message, the Takeover, the Transfer and the voice of S-0001.
3. **site-camera** (approved): the camera stages, the live feed, the video analytics, the visual check, the camera alert and the camera timers.
4. **field-chat** (this spec).
5. **camera-media-pipeline**: the camera MCP server, the clip builder, frame generation, the manifest, the bundled fonts and the `frames` and `clips` scripts.

The Field_Chat builds on the seams of the approved specs. The Field_Chat mounts its widget in the Chat_Mount, registers the open function that the Top_Bar button calls, provides the Base_Handler for the action chat Send, calls the function of console-foundation that completes runbook step 5, sets the Luis_Gone flag and the two Beat_Signals that Site_Camera reads, reads the Camera_Stage and the Takeover_Time that Site_Camera provides, receives the Terminal_Lines of S-0001 that Haunt_Engine selects, and creates every timer through the Timer_Scheduler. The Field_Chat specifies no camera stage, no clip, no analytics line, no camera timer and no selection of an S-0001 line. Those belong to Site_Camera and Haunt_Engine and are referenced here only as interfaces.

The Console presents itself as a real tool. Every message that the Visitor reads comes from the app and its people, calm and corporate, with no exclamation mark and no instruction to the Visitor. Luis Ortega is the only voice that sounds scared.

## Glossary

The terms of console-foundation, haunt-engine and site-camera keep their meaning in this document: Console, Visitor, Session_S0013, Store, Router, Page, Shell, Top_Bar, Notification, Notification_API, Toast, Shared_Modal, Event, Event_Log, logEvent, Action_Dispatcher, Base_Handler, Interceptor, Result_Block, Story_Data, Chat_Mount, Record_Door, Recorded_Action, Tension, Timer_Scheduler, Camera_Stage, Stage_Reached_Signal, First_Visit_Time, Sequence_Start_Time, Beat_Signal, Luis_Gone, Takeover, Takeover_Time, Transfer, Terminal_Line, S0001_Voice, Fresh_Flag, Haunt_Engine, Site_Camera and Field_Chat. The terms below are added by this feature.

- **Launcher**: The pill-shaped button at the bottom right that opens and closes the Chat_Panel.
- **Unread_Badge**: The count badge on the Launcher.
- **Peek_Card**: The small card above the Launcher that shows the latest unread line or the typing state.
- **Chat_Panel**: The panel that holds the header, the Chat_Log and the Composer.
- **Chat_Header**: The top part of the Chat_Panel with the avatar, the name and the status line.
- **Chat_Log**: The scrolling list of Chat_Messages inside the Chat_Panel.
- **Intro_Line**: The first line of the Chat_Log that describes the chat.
- **Chat_Message**: One entry of the Chat_Log with a sender name, a time in HH:MM format and a text.
- **Composer**: The text field and the send button at the bottom of the Chat_Panel.
- **Typing_Queue**: The persisted first-in-first-out list of lines that Luis or the terminal will type, held in the Store.
- **Queued_Line**: One entry of the Typing_Queue, with its text and its source (a beat, a Live_Reply, a Fallback_Reply or a Terminal_Line).
- **Typing_Delay**: The time that a Queued_Line takes to type, which is 1100 ms plus 40 ms per character of the text.
- **Typing_Indicator**: The state in which the Chat_Header and the Peek_Card show that a line is being typed.
- **Beat**: One of the five scripted groups of lines that Luis writes on his own, named hello, walk, who, panic and dark.
- **Beat_Order**: The order hello, walk, who, panic, dark.
- **Beat_End**: The moment at which the last line of a Beat appears in the Chat_Log.
- **Silence_Step**: The step that follows the Beat dark: 7 s of waiting, then the Typing_Indicator for 6 s, then Luis_Gone.
- **Silent_Window**: The period from the Beat_End of the Beat dark until the Takeover_Time exists.
- **Phase**: One of driving, parked, walking, at_van and hiding, that describes where Luis is in the story.
- **Takeover_Mode**: The presentation of the Chat_Panel from the Takeover_Time until the Transfer.
- **Trapped_Mode**: The presentation of the Chat_Panel from the Transfer on, in which the Chat_Panel is the terminal of the service session S-0013.
- **Takeover_Lines**: The two lines "I did it." and "Check the sensors." that the terminal writes at the Takeover, each added to the Chat_Log outside the Typing_Queue and without a Typing_Indicator.
- **Live_Reply**: A reply of Luis that the route returns for a message of the Visitor.
- **Fallback_Reply**: A reply of Luis that the Field_Chat chooses by the fallback rules when the route fails.
- **Reply_Request**: The JSON body `{ question, facts, recent_chat }` that the Field_Chat sends to the route.
- **Chat_Facts**: The object `facts` of the Reply_Request.
- **Field_Chat_Route**: The route `src/app/api/field-chat/route.ts`.
- **Role_Prompt**: The text of `assets/prompts/luis-role.md`.
- **Provider**: The Azure OpenAI chat completions service that the Field_Chat_Route calls.
- **Rate_Limiter**: The in-memory counter of the Field_Chat_Route that counts requests per client address.
- **Client_Timeout**: The time that the Field_Chat waits for the Field_Chat_Route before it uses a Fallback_Reply.

## Requirements

### Requirement 1: Module layout, Story_Data and timers

**User Story:** As a developer, I want the chat in its own modules with typed story files and named timers, so that the timeline can be read, faked and tested in one place.

#### Acceptance Criteria

1. THE Field_Chat SHALL place its modules in `src/lib/fieldchat` and its shared UI (Launcher, Peek_Card, Chat_Panel) in `src/ui/`.
2. THE Field_Chat SHALL hold every line of copy, every beat line, every fallback line, every timing and every fact text that this document defines in typed Story_Data files under `src/story/`.
3. THE Field_Chat SHALL create every timer through the Timer_Scheduler.
4. THE Field_Chat SHALL read every time value that the Field_Chat saves or compares from the clock of the Timer_Scheduler, so that tests can replace the clock.
5. THE Field_Chat SHALL give each timer a fixed name and duration: "chat-hello" 1.5 s after the First_Visit_Time; "chat-line-typing" the Typing_Delay of the Queued_Line that is being typed; "chat-dark" 6 s after the Beat_End of the Beat panic; "chat-silence" 7 s after the Beat_End of the Beat dark; "chat-silence-typing" 6 s; "chat-takeover-second-line" 2.5 s after the line "I did it." appears; "chat-takeover-answer" 2.5 s after a message that the Visitor sends in Takeover_Mode; "chat-reply-timeout" the Client_Timeout of 20 s; "chat-nudge" 14 s after a Live_Reply that asks the Visitor something.
6. THE Field_Chat SHALL show every timer of this document in the read-only list of pending timers of the Timer_Scheduler with its name and remaining time.
7. WHILE any dialog is open, THE Field_Chat SHALL keep every timer running.
8. THE Field_Chat SHALL keep the Chat_Log, the Typing_Queue, the Beat state, the unread count, the Phase, the Silent_Window state, the open or closed state of the Chat_Panel and every other chat state in the persisted part of the Store of console-foundation.
9. WHEN the Console loads with the Fresh_Flag, THE Field_Chat SHALL start from the initial chat state, with an empty Chat_Log except for the Intro_Line, an empty Typing_Queue, no Beat released and the Chat_Panel closed.

### Requirement 2: Launcher on every page

**User Story:** As a visitor, I want a chat launcher on every page, so that I can reach the field technician from anywhere in the Console.

#### Acceptance Criteria

1. THE Field_Chat SHALL mount the Launcher in the Chat_Mount at the bottom right of the viewport on every Page and on every screen size.
2. THE Launcher SHALL be a pill with a gradient from dark navy to indigo, a violet border and a violet glow, and SHALL show the avatar "LO" on an amber gradient, the text "Field chat" and the Unread_Badge.
3. WHEN the Visitor presses the Launcher while the Chat_Panel is closed, THE Field_Chat SHALL open the Chat_Panel.
4. WHEN the Visitor presses the Launcher while the Chat_Panel is open, THE Field_Chat SHALL close the Chat_Panel.
5. WHILE the viewport is 820 px wide or less, THE Launcher SHALL show only the avatar and the Unread_Badge.
6. THE Field_Chat SHALL keep the Launcher mounted when the Router renders another Page and when the Console re-renders the current Page.
7. THE Field_Chat SHALL place the Launcher, the Peek_Card and the Chat_Panel below the Shared_Modal and below the Camera_Alert in the stacking order.
8. WHEN the Visitor presses the Launcher, THE Field_Chat SHALL write no Event and leave Tension unchanged.

### Requirement 3: Opening the chat from the Top_Bar

**User Story:** As a visitor, I want the "Field chat" button in the top bar to open the same chat, so that both entry points behave the same.

#### Acceptance Criteria

1. THE Field_Chat SHALL register with the Console the open function that the "Field chat" button of the Top_Bar calls.
2. WHEN the "Field chat" button of the Top_Bar is pressed while the Chat_Panel is closed, THE Field_Chat SHALL open the Chat_Panel.
3. WHEN the "Field chat" button of the Top_Bar is pressed while the Chat_Panel is open, THE Field_Chat SHALL keep the Chat_Panel open.
4. WHEN the Chat_Panel opens, THE Field_Chat SHALL move the keyboard focus to the Composer text field.
5. WHEN the Chat_Panel opens, THE Field_Chat SHALL set the unread count to 0, hide the Unread_Badge and hide the Peek_Card.
6. WHEN the Chat_Panel opens, THE Field_Chat SHALL scroll the Chat_Log to its last Chat_Message.
7. WHEN the Visitor presses the Close button of the Chat_Panel, THE Field_Chat SHALL close the Chat_Panel and move the keyboard focus to the Launcher.
8. WHEN the Chat_Panel opens or closes, THE Field_Chat SHALL write no Event and leave Tension unchanged.

### Requirement 4: Chat panel layout

**User Story:** As a visitor, I want a clear chat panel with a header, a log and a composer, so that I can read and write to the technician.

#### Acceptance Criteria

1. THE Chat_Panel SHALL be 410 px wide and at most min(640 px, 100vh − 150 px) tall, with a 3 px bar on top that runs from violet to cyan.
2. THE Chat_Header SHALL show the avatar "LO" on an amber gradient, the name "Luis Ortega", a Close button and a status line.
3. WHILE the Typing_Indicator is off and the Chat_Panel is neither in Takeover_Mode nor in Trapped_Mode, THE status line SHALL read "Field technician · terminal WV-03 · S6 site" with a green dot.
4. WHILE the Typing_Indicator is on and the Chat_Panel is neither in Takeover_Mode nor in Trapped_Mode, THE status line SHALL read "typing…".
5. THE Chat_Log SHALL start with the Intro_Line "Field chat with the technician on site at S6 (terminal WV-03 in the service van). Use it for the field check in step 5."
6. THE Composer SHALL show a text field with the placeholder "Message Luis" and a button "Send".
7. THE Field_Chat SHALL render the Chat_Log only while the Chat_Panel is open.
8. WHILE the viewport is 820 px wide or less, THE Chat_Panel SHALL be full width and 70vh tall.
9. THE Field_Chat SHALL keep the text that the Visitor typed in the Composer when new lines arrive, when the Typing_Indicator changes and when the Console re-renders the current Page.
10. WHEN the Chat_Panel closes and opens again, THE Field_Chat SHALL show the same Chat_Log, with every Chat_Message in its order.

### Requirement 5: Chat messages

**User Story:** As a visitor, I want each message to show who wrote it and when, so that I can follow the conversation.

#### Acceptance Criteria

1. THE Chat_Log SHALL show each Chat_Message with the sender name, a middle dot, the time in HH:MM format and the text, in the form "Name · HH:MM".
2. THE Field_Chat SHALL take the time of a Chat_Message from the real local time of day of the Visitor at the moment at which the Chat_Message appears.
3. THE Chat_Log SHALL show a Chat_Message of the Visitor with the sender name "You", on the right, in a blue gradient bubble.
4. THE Chat_Log SHALL show a Chat_Message of Luis on the left, in a gray bubble, with the sender name "Luis Ortega".
5. THE Chat_Log SHALL show every line that the terminal writes in Takeover_Mode on the left, in a gray bubble, with the sender name "Luis Ortega".
6. THE Chat_Log SHALL show Chat_Messages in the order in which they appeared.
7. THE Field_Chat SHALL show the text of a Chat_Message as plain text.

### Requirement 6: Sending a message to Luis

**User Story:** As a visitor, I want to write to the technician, so that I can complete the field check of runbook step 5.

#### Acceptance Criteria

1. WHEN the Visitor presses "Send" or presses the Enter key in the Composer text field, THE Composer SHALL send the text of the text field.
2. WHEN the Visitor sends a text that is empty or holds only white space, THE Field_Chat SHALL do nothing.
3. THE Composer SHALL accept a text of at most 500 characters.
4. WHEN the Visitor sends a text, THE Field_Chat SHALL dispatch the action chat Send with the text through the Action_Dispatcher.
5. THE Field_Chat SHALL provide the Base_Handler for the action chat Send.
6. WHEN the Base_Handler for chat Send runs, THE Base_Handler SHALL add the trimmed text to the Chat_Log as a Chat_Message of the Visitor at once, clear the Composer text field and keep the keyboard focus in the Composer text field.
7. WHEN the Visitor sends a text, THE Haunt_Engine SHALL write an AST Event with the station "WV-03" through the Record_Door, as haunt-engine Requirement 2 defines, and the Field_Chat SHALL specify no further Event.
8. WHEN the Visitor sends a text, THE Field_Chat SHALL call the function of console-foundation that completes runbook step 5.
9. THE Field_Chat SHALL accept a message of the Visitor at any time before the Transfer, including while a line is being typed, while another reply is pending, while the Chat_Panel is in the Silent_Window and in Takeover_Mode.
10. WHILE the transferred-session flag is set, THE Composer SHALL send no text through the Action_Dispatcher, as Requirement 17 defines.
11. WHEN the Visitor sends a text, THE Field_Chat SHALL ask Site_Camera to shorten a pending "camera-walk-stage-2" or "camera-who-sequence" to at most 4 s, as site-camera Requirement 7 defines, so that a visitor who talks to Luis is still there when the next part of the story comes.

### Requirement 7: Peek card

**User Story:** As a visitor with the chat closed, I want a short preview of what the technician writes, so that I notice a new message on any page.

#### Acceptance Criteria

1. WHILE the Chat_Panel is closed and the unread count is above 0 or the Typing_Indicator is on, THE Field_Chat SHALL show the Peek_Card above the Launcher.
2. THE Peek_Card SHALL be white with a violet border.
3. THE Peek_Card SHALL show an uppercase violet name line "Luis Ortega · HH:MM" and the text of the latest unread line.
4. WHILE the Typing_Indicator is on, the Chat_Panel is closed and the unread count is 0, THE Peek_Card SHALL show the name line "Luis Ortega · HH:MM" with the current local time and the text "typing…" in place of the text of a line; an unread line keeps its text on the Peek_Card until the Chat_Panel opens.
5. WHEN the Visitor presses the Peek_Card, THE Field_Chat SHALL open the Chat_Panel.
6. WHEN the Chat_Panel opens, THE Field_Chat SHALL hide the Peek_Card.
7. WHILE the Chat_Panel is closed and the unread count is 0 and the Typing_Indicator is off, THE Field_Chat SHALL show no Peek_Card.
8. THE Peek_Card SHALL keep the name "Luis Ortega" in Takeover_Mode and in Trapped_Mode.
9. THE Field_Chat SHALL render the Peek_Card into the document only while the Peek_Card is shown.

### Requirement 8: Unread badge

**User Story:** As a visitor, I want a count of the lines that I have not read, so that I know that the technician wrote.

#### Acceptance Criteria

1. WHEN a line of Luis, a line of the terminal or a Fallback_Reply appears in the Chat_Log while the Chat_Panel is closed, THE Field_Chat SHALL add 1 to the unread count.
2. THE Unread_Badge SHALL show the unread count in a red (#ef4444) badge on the Launcher WHILE the unread count is above 0, and SHALL be hidden WHILE the unread count is 0.
3. WHEN a line appears while the Chat_Panel is open, THE Field_Chat SHALL leave the unread count unchanged.
4. WHEN a Chat_Message of the Visitor appears, THE Field_Chat SHALL leave the unread count unchanged.
5. WHEN the lines that Requirement 17 criterion 4 appends at once appear while the Chat_Panel is closed, THE Field_Chat SHALL add 1 to the unread count for each line.
6. THE Field_Chat SHALL keep the unread count in the persisted part of the Store.
7. THE Unread_Badge SHALL have an accessible name that states the unread count.

### Requirement 9: Typing queue and typing delay

**User Story:** As a visitor, I want the technician's lines to arrive one at a time with a typing indicator, so that the chat reads like a person writing.

#### Acceptance Criteria

1. THE Typing_Queue SHALL release one Queued_Line at a time, in the order in which the Queued_Lines were added.
2. WHILE the Typing_Queue holds a Queued_Line, THE Field_Chat SHALL turn the Typing_Indicator on.
3. WHEN the Field_Chat starts to type a Queued_Line, THE Field_Chat SHALL start the timer "chat-line-typing" with the Typing_Delay of that Queued_Line, which is 1100 ms plus 40 ms per character of its text.
4. WHEN the timer "chat-line-typing" ends, THE Field_Chat SHALL add the Queued_Line to the Chat_Log as a Chat_Message, remove the Queued_Line from the Typing_Queue and start to type the next Queued_Line without a further pause.
5. WHEN the Typing_Queue holds no Queued_Line and no Silence_Step is typing, THE Field_Chat SHALL turn the Typing_Indicator off.
6. WHILE the Typing_Indicator is on, THE Chat_Header SHALL show the typing state, as Requirement 4 and Requirement 15 define, and THE Peek_Card SHALL show the typing state WHILE the Chat_Panel is closed.
7. WHEN a Live_Reply, a Fallback_Reply, a Beat or a Terminal_Line is added, THE Field_Chat SHALL add its Queued_Lines to the end of the Typing_Queue.
8. FOR ALL texts, the Typing_Delay SHALL equal 1100 plus 40 times the number of characters of the text, in milliseconds.
9. FOR ALL sequences of added Queued_Lines, the lines SHALL appear in the Chat_Log in the order in which they were added and no line SHALL appear twice.

### Requirement 10: Beat order and release conditions

**User Story:** As a designer of the story, I want the five beats to play once and in order, so that the story reads the same for every visitor and follows the camera.

#### Acceptance Criteria

1. THE Field_Chat SHALL play the Beats in the Beat_Order hello, walk, who, panic, dark.
2. THE Field_Chat SHALL play each Beat once.
3. THE Field_Chat SHALL release a Beat by adding its lines to the end of the Typing_Queue.
4. THE Field_Chat SHALL release a Beat only after every earlier Beat of the Beat_Order was released, so that Beats queue in order also when the camera skips stages.
5. WHEN the Router renders the Stations Page for the first time and Site_Camera sets the First_Visit_Time, THE Field_Chat SHALL start the timer "chat-hello" with 1.5 s.
6. WHEN the timer "chat-hello" ends, THE Field_Chat SHALL release the Beat hello.
7. WHILE the First_Visit_Time does not exist, THE Field_Chat SHALL release no Beat and SHALL provide no fallback timer that starts the story.
8. WHEN the Camera_Stage is 1 or higher and the Beat hello was released, THE Field_Chat SHALL release the Beat walk.
9. WHEN the Camera_Stage is 2 or higher and the Beat walk was released, THE Field_Chat SHALL release the Beat who.
10. WHEN the Camera_Stage is 4 or higher and the Beat who was released, THE Field_Chat SHALL release the Beat panic.
11. WHEN the Beat_End of the Beat panic happens, THE Field_Chat SHALL start the timer "chat-dark" with 6 s.
12. WHEN the timer "chat-dark" ends, THE Field_Chat SHALL release the Beat dark.
13. WHEN the Field_Chat evaluates a camera condition, THE Field_Chat SHALL read the Camera_Stage from the Store and subscribe to the Stage_Reached_Signal of Site_Camera.
14. WHEN a Beat is released, THE Field_Chat SHALL leave Tension unchanged and write no Event.
15. FOR ALL sequences of Camera_Stage changes, Visitor messages, Page changes, Chat_Panel openings, clock advances and reloads, the lines of the Beats SHALL appear in the Chat_Log in the Beat_Order, each line once.

### Requirement 11: Beat lines

**User Story:** As a visitor, I want Luis to write exactly the scripted lines of each beat, so that the story reads as written.

#### Acceptance Criteria

1. THE Beat hello SHALL consist of the lines "hey, luis here. field tech", "just parked on central ave for the s6 inlet check" and "u got the cam up on ur end?", in this order.
2. THE Beat walk SHALL consist of the lines "ok grabbing my kit" and "walking over to the pole now", in this order.
3. THE Beat who SHALL consist of the lines "wait", "im still at the van", "i havent even crossed the lot yet" and "who is that on the cam??", in this order.
4. THE Beat panic SHALL consist of the lines "theres a guy by the pole", "hes holding something long", "oh god its a machete", "im back in the van. doors locked", "no bars out here, only this terminal works", "what do i do" and "r u a real person?? pls answer", in this order.
5. THE Beat dark SHALL consist of the lines "hes walking to the van", "the lot lights just went out" and "i cant see him", in this order.
6. THE Field_Chat SHALL type each line of a Beat through the Typing_Queue with its Typing_Delay.
7. THE Field_Chat SHALL show each line of a Beat with the text exactly as this requirement states it.

### Requirement 12: Beat signals and the silence step

**User Story:** As a designer of the story, I want the chat to tell the camera when Luis has finished a beat and when he has gone silent, so that the camera follows the dialogue.

#### Acceptance Criteria

1. WHEN the Beat_End of the Beat walk happens, THE Field_Chat SHALL set the `walk` Beat_Signal in the Store once, with the time of that Beat_End.
2. WHEN the Beat_End of the Beat who happens, THE Field_Chat SHALL set the `who` Beat_Signal in the Store once, with the time of that Beat_End.
3. IF a Beat_Signal is already set, THEN THE Field_Chat SHALL leave the first value unchanged.
4. WHEN the Beat_End of the Beat dark happens, THE Field_Chat SHALL start the Silent_Window and the timer "chat-silence" with 7 s.
5. WHEN the timer "chat-silence" ends, THE Field_Chat SHALL turn the Typing_Indicator on without a line and start the timer "chat-silence-typing" with 6 s.
6. WHEN the timer "chat-silence-typing" ends, THE Field_Chat SHALL turn the Typing_Indicator off, add no line and set Luis_Gone in the Store with the time of that moment.
7. THE Field_Chat SHALL set Luis_Gone once.
8. WHILE the Typing_Indicator of the Silence_Step is on, THE Chat_Header SHALL show the typing state and THE Peek_Card SHALL show the typing state WHILE the Chat_Panel is closed.

### Requirement 13: Interface with Site_Camera

**User Story:** As a developer of site-camera, I want a precise interface to the chat, so that the camera follows the beats and the chat follows the camera.

#### Acceptance Criteria

1. THE Field_Chat SHALL set the `walk` Beat_Signal, the `who` Beat_Signal and Luis_Gone through the Store, as site-camera Requirement 7 defines.
2. THE Field_Chat SHALL read the Camera_Stage, the First_Visit_Time and the Takeover_Time from the Store fields that Site_Camera sets.
3. WHEN the Camera_Stage becomes 5 while Luis_Gone is not set, THE Field_Chat SHALL end the dialogue of Luis by removing every Queued_Line of a Beat from the Typing_Queue, releasing no further Beat, stopping the timers "chat-dark", "chat-silence" and "chat-silence-typing", turning the Typing_Indicator off and setting Luis_Gone with the time of that moment.
4. WHEN the Field_Chat ends the dialogue of Luis as criterion 3 defines, THE Field_Chat SHALL keep every line that already appeared in the Chat_Log.
5. THE Field_Chat SHALL leave the timers "camera-walk-stage-2", "camera-who-sequence", "camera-stage-4", "camera-stage-5-earliest" and "camera-stage-5-forced" to Site_Camera.
6. THE Field_Chat SHALL specify no camera stage, no clip, no analytics line and no Camera_Alert.
7. WHEN the Field_Chat ends the dialogue of Luis as criterion 3 defines, THE Field_Chat SHALL leave every Live_Reply and every Fallback_Reply in the Typing_Queue until the Takeover_Time is set, when Requirement 15 criterion 11 removes them.

### Requirement 14: Phase and chat facts

**User Story:** As a developer, I want a fixed mapping from the story to the facts that go to the model, so that Luis answers in character and never contradicts the story.

#### Acceptance Criteria

1. THE Field_Chat SHALL derive the Phase from the release of each Beat: "driving" before the Beat hello is released, "parked" from the release of the Beat hello, "walking" from the release of the Beat walk, "at_van" from the release of the Beat who and "hiding" from the release of the Beat panic, so that a message sent while Luis types a Beat already carries the Phase of that Beat.
2. THE Field_Chat SHALL build the Chat_Facts with these fields: `phase`, `place`, `camera_now`, `analyst`, `inlet_check` and `already_typed`.
3. THE Field_Chat SHALL set `place` to "S6 site, Central Ave warehouses, west Fresno; the van is parked by the lot entrance".
4. THE Field_Chat SHALL set `analyst` to "remote analyst on DataOps session S-0013".
5. THE Field_Chat SHALL set `inlet_check` to "not done".
6. THE Field_Chat SHALL set `camera_now` from the Camera_Stage at the moment of the request: stage 0 "a figure behind the fence", stage 1 "a figure at the pole covering the sensor inlet", stages 2 and 3 "a face right at the lens", stage 4 "a man walking away from the pole carrying a machete", stage 5 "the sensor box covered in blood with S7 written on it".
7. THE Field_Chat SHALL set `already_typed` to the texts of the last 8 lines of Luis that appeared in the Chat_Log, in the order in which they appeared.
8. THE Field_Chat SHALL build `recent_chat` from the last 6 Chat_Messages of the Visitor and of Luis that appeared before the message of the request, each as the text "Name: text" with the sender name of the Chat_Message.
9. WHEN fewer than 8 lines of Luis or fewer than 6 Chat_Messages exist, THE Field_Chat SHALL send all that exist.

### Requirement 15: Takeover presentation

**User Story:** As a visitor, I want the chat to change when the service session takes over the technician's terminal, so that the end of the dialogue reads in the interface.

#### Acceptance Criteria

1. WHEN the Takeover_Time exists, THE Field_Chat SHALL enter Takeover_Mode.
2. WHILE the Chat_Panel is in Takeover_Mode, THE status line of the Chat_Header SHALL show a red dot and the text "Terminal WV-03 · session S-0001".
3. WHILE the Chat_Panel is in Takeover_Mode and the Typing_Indicator is on, THE status line and THE Peek_Card SHALL show the typing state with the label "Terminal WV-03" in place of "typing…" alone.
4. WHEN the Field_Chat enters Takeover_Mode, THE Field_Chat SHALL add the Takeover_Line "I did it." to the Chat_Log at once, outside the Typing_Queue and without a Typing_Indicator.
5. WHEN the line "I did it." appears in the Chat_Log, THE Field_Chat SHALL start the timer "chat-takeover-second-line" with 2.5 s.
6. WHEN the timer "chat-takeover-second-line" ends, THE Field_Chat SHALL add the Takeover_Line "Check the sensors." to the Chat_Log at once, outside the Typing_Queue and without a Typing_Indicator.
7. THE Field_Chat SHALL write the Takeover_Lines with clean capitals and sign them "Luis Ortega" in the Chat_Log and in the Peek_Card.
8. THE Field_Chat SHALL leave the message of the Visitor, the Composer placeholder and the Send button unchanged in Takeover_Mode.
9. WHEN the Console re-renders or reloads while the Takeover_Time exists, THE Chat_Panel SHALL show Takeover_Mode.
10. THE Field_Chat SHALL leave the time of the Takeover to Site_Camera, as site-camera Requirement 7 defines.
11. WHEN the Takeover_Time is set, THE Field_Chat SHALL, before it adds the Takeover_Line "I did it.", remove every Queued_Line from the Typing_Queue (Beat lines, Live_Replies and Fallback_Replies), stop the timer "chat-line-typing" and turn off every Typing_Indicator of Luis without adding the line that was being typed, and drop every reply that is still pending from the Field_Chat_Route or from the fallback rules, so that the Field_Chat adds no line for a dropped reply, abandons the pending request, stops the timer "chat-reply-timeout" and chooses no Fallback_Reply for that request.

### Requirement 16: Terminal lines of S-0001

**User Story:** As the story, I want the service session to type on the technician's terminal after the takeover, so that the Visitor reads what the session thinks of the Visitor's clicks.

#### Acceptance Criteria

1. THE Field_Chat SHALL provide to Haunt_Engine the function that gives a Terminal_Line for S-0001, as haunt-engine Requirement 33 defines.
2. WHEN Haunt_Engine gives a Terminal_Line while the Takeover_Time exists, THE Field_Chat SHALL add the line to the end of the Typing_Queue.
3. IF Haunt_Engine gives a Terminal_Line while the Takeover_Time does not exist, THEN THE Field_Chat SHALL discard the line.
4. THE Field_Chat SHALL type each Terminal_Line through the Typing_Queue with its Typing_Delay and sign it "Luis Ortega" in the Chat_Log and in the Peek_Card.
5. THE Field_Chat SHALL leave the selection of each Terminal_Line, its condition and its start no earlier than 8 s after the Takeover to Haunt_Engine, as haunt-engine Requirement 32 defines.
6. WHEN Haunt_Engine gives the reload line "It reloaded the page. What's deleted stays deleted. So do the charges.", THE Field_Chat SHALL add the line to the end of the Typing_Queue after the Console has loaded.
7. WHEN Haunt_Engine gives the lines "Thank you." and "S-0013 will be the new guest locked in here." at the Endgame, THE Field_Chat SHALL show them as Requirement 17 criterion 4 defines.
8. THE Field_Chat SHALL give no Terminal_Line of its own and SHALL write no text that speaks for S-0001 except the Takeover_Lines, "He can't answer you." and "…".

### Requirement 17: Trapped terminal after the Transfer

**User Story:** As a visitor, I want the chat to become the terminal of my own session after the transfer, so that the end of the story shows in the interface.

#### Acceptance Criteria

1. WHEN the transferred-session flag is set, THE Field_Chat SHALL enter Trapped_Mode.
2. WHILE the Chat_Panel is in Trapped_Mode, THE status line of the Chat_Header SHALL read "Terminal WV-03 · session S-0013", the Composer placeholder SHALL read "Type the service session's reply" and the button SHALL read "Reply".
3. WHEN the Transfer starts, THE Field_Chat SHALL stop the Typing_Indicator, remove every Queued_Line of a Beat, a Live_Reply and a Fallback_Reply from the Typing_Queue, and drop every pending reply.
4. WHEN the Transfer starts, THE Field_Chat SHALL add at once to the Chat_Log, in their order and without a Typing_Indicator, every Terminal_Line that waits in the Typing_Queue and every Terminal_Line that Haunt_Engine gives at the Endgame.
5. WHILE the Chat_Panel is in Trapped_Mode, WHEN the Visitor sends a text, THE Field_Chat SHALL add the text to the Chat_Log as a Chat_Message with the sender name "Assistant (S-0013)", on the right, in the bubble of the Visitor.
6. WHILE the Chat_Panel is in Trapped_Mode, THE Field_Chat SHALL send no request to the Field_Chat_Route, add no answer, write no Event, complete no runbook step, dispatch no action and create no Notification.
7. WHILE the Chat_Panel is in Trapped_Mode, THE Field_Chat SHALL create no timer.
8. WHILE the Chat_Panel is in Trapped_Mode, THE Chat_Log SHALL keep the Intro_Line and every earlier Chat_Message.
9. WHEN the Console loads after the Transfer, THE Chat_Panel SHALL show Trapped_Mode and the Field_Chat SHALL start no timer.
10. THE Field_Chat SHALL leave the transferred-session flag, the refusal of the actions and the Notification "Session transferred" to Haunt_Engine, as haunt-engine Requirement 31 defines.
11. THE Field_Chat SHALL leave the Chat_Panel open or closed as the Visitor set it when the Transfer starts.
12. WHEN the Transfer starts before the Takeover_Line "Check the sensors." appears in the Chat_Log, THE Field_Chat SHALL cancel the pending timer "chat-takeover-second-line" and SHALL never add the line "Check the sensors." to the Chat_Log.

### Requirement 18: Live replies on the client

**User Story:** As a visitor, I want Luis to answer what I write, so that the field check feels like a real conversation.

#### Acceptance Criteria

1. WHEN the Visitor sends a text while the Takeover_Time does not exist and the Silent_Window is not open, THE Field_Chat SHALL send a Reply_Request to `POST /api/field-chat` with the trimmed text as `question`, the Chat_Facts as `facts` and the `recent_chat` of Requirement 14.
2. THE Field_Chat SHALL send the Reply_Request as JSON with the header `content-type: application/json`.
3. WHEN the route returns a reply, THE Field_Chat SHALL add the reply to the end of the Typing_Queue as a Live_Reply, in the order in which the replies arrive.
4. WHEN the route fails, returns a status other than 200 or returns a body without a non-empty text `reply`, THE Field_Chat SHALL use the Fallback_Reply that Requirement 19 defines.
5. WHEN the Client_Timeout of 20 s ends before the route answers, THE Field_Chat SHALL abandon the request and use the Fallback_Reply that Requirement 19 defines.
6. WHEN a Live_Reply arrives after the Takeover_Time exists or while the Silent_Window is open, THE Field_Chat SHALL drop the Live_Reply and add no line.
7. WHEN a Live_Reply arrives after the Transfer, THE Field_Chat SHALL drop the Live_Reply and add no line.
8. THE Field_Chat SHALL add a Live_Reply or a Fallback_Reply to the Typing_Queue with the sender name "Luis Ortega" and type it with its Typing_Delay.
9. WHEN the Console reloads while a request is pending, THE Field_Chat SHALL drop the pending reply and add no line for that request.
10. WHEN a Live_Reply that ends with "?" is added before the Beat panic is released, before the Takeover_Time and before the Transfer, THE Field_Chat SHALL start the timer "chat-nudge", once per page load.
11. WHEN the Visitor sends a text, THE Field_Chat SHALL cancel a pending "chat-nudge".
12. WHEN "chat-nudge" ends while the Beat panic is not released, the Takeover_Time does not exist and the Transfer has not started, THE Field_Chat SHALL add the nudge line of Luis to the Typing_Queue once.
10. THE Field_Chat SHALL leave the keys of the provider and the provider call to the Field_Chat_Route, so that no key reaches the client.

### Requirement 19: Client fallback rules

**User Story:** As a visitor, I want Luis to answer even when the model is down, so that the conversation never stalls.

#### Acceptance Criteria

1. WHEN the Field_Chat needs a Fallback_Reply, THE Field_Chat SHALL choose it by the first matching rule of this requirement, in the order listed.
2. THE Field_Chat SHALL match keywords as case-insensitive whole words in the text of the message of the Visitor.
3. WHILE the Phase is "hiding" and the text holds the word real, person, human, bot or ai, THE Fallback_Reply SHALL be "i dont care what u are. pls just tell me where he is".
4. WHILE the Phase is "hiding" and the text holds the word 911, police, call or phone, THE Fallback_Reply SHALL be "i cant, no signal. only this terminal works".
5. WHILE the Phase is "hiding" and no earlier rule matched, THE Fallback_Reply SHALL be "is he still on the cam? where is he".
6. WHILE the Phase is "at_van", THE Fallback_Reply SHALL be "thats not me. im at the van. is he still there?".
7. WHEN the text holds the word release or code and no earlier rule matched, THE Fallback_Reply SHALL be "code goes out after my site check. not done yet".
8. WHEN the text holds the word average, mean, peak, number, reading or data and no earlier rule matched, THE Fallback_Reply SHALL be "idk the numbers, im just the field guy".
9. WHILE the Phase is not "driving" and no earlier rule matched, THE Fallback_Reply SHALL be "ok 👍".
10. WHILE the Phase is "driving" and no earlier rule matched, THE Fallback_Reply SHALL be "on my way, like 5 min out".
11. WHEN the rule that Requirement 20 defines applies, THE Field_Chat SHALL apply that rule in place of the rules of this requirement.
12. THE Field_Chat SHALL evaluate the fallback rules with the Phase that holds at the moment at which the route fails or the Client_Timeout ends.
13. THE Field_Chat SHALL add a Fallback_Reply to the Typing_Queue as Requirement 18 criterion 8 defines.

### Requirement 20: Messages after the takeover and during the silence

**User Story:** As the story, I want Luis to stop answering when he falls silent, so that the dialogue ends without a reply that breaks the scene.

#### Acceptance Criteria

1. WHILE the Silent_Window is open, WHEN the Visitor sends a text, THE Field_Chat SHALL send no request to the Field_Chat_Route, add no Fallback_Reply and add no line of Luis or of the terminal, and THE Haunt_Engine SHALL write the AST Event as Requirement 6 criterion 7 defines.
2. WHILE the Takeover_Time exists and the Transfer has not started, WHEN the Visitor sends a text, THE Field_Chat SHALL send no request to the Field_Chat_Route.
3. WHILE the Takeover_Time exists and the Transfer has not started, WHEN the Visitor sends a text, THE Field_Chat SHALL start one timer "chat-takeover-answer" of 2.5 s for that text.
4. WHEN the timer "chat-takeover-answer" ends for the first text that the Visitor sent after the Takeover_Time, THE Field_Chat SHALL add the line "He can't answer you." to the Chat_Log outside the Typing_Queue, signed "Luis Ortega".
5. WHEN the timer "chat-takeover-answer" ends for a text other than the first text that the Visitor sent after the Takeover_Time, THE Field_Chat SHALL add the line "…" to the Chat_Log outside the Typing_Queue, signed "Luis Ortega".
6. THE Field_Chat SHALL add the line "He can't answer you." once.
7. THE Field_Chat SHALL add the lines of this requirement to the Chat_Log without a Typing_Indicator.
8. WHEN the Transfer starts, THE Field_Chat SHALL leave no pending timer "chat-takeover-answer" in the Timer_Scheduler and add no further line.

### Requirement 21: Field chat route contract

**User Story:** As a developer, I want a server route that asks the model for Luis's reply, so that live replies come from the model without exposing the key.

#### Acceptance Criteria

1. THE Field_Chat SHALL provide the Field_Chat_Route at `src/app/api/field-chat/route.ts` with `export const runtime = "nodejs"` and `export const maxDuration = 30`.
2. THE Field_Chat_Route SHALL answer the HTTP method POST at the path `/api/field-chat`.
3. IF the HTTP method is not POST, THEN THE Field_Chat_Route SHALL answer with the status 405 and the header `Allow: POST`.
4. THE Field_Chat_Route SHALL read the environment variables `MODEL_URL`, `MODEL_API_KEY` and `MODEL_NAME`, and SHALL remove trailing slashes from `MODEL_URL`.
5. THE Field_Chat_Route SHALL load the Role_Prompt with `fs.readFile(path.join(process.cwd(), "assets/prompts/luis-role.md"))` once per server instance and reuse the loaded text.
6. WHEN a valid request arrives, THE Field_Chat_Route SHALL call the Provider with `POST {MODEL_URL}/openai/v1/chat/completions`, the header `api-key` set to the value of `MODEL_API_KEY` and the header `content-type: application/json`.
7. THE Field_Chat_Route SHALL send to the Provider the body `{ model: MODEL_NAME, messages, response_format: { type: "json_object" }, max_completion_tokens: 2000 }`.
8. THE Field_Chat_Route SHALL send as `messages` one system message whose content is the Role_Prompt without change, and one user message whose content is the JSON text of the Reply_Request.
9. THE Field_Chat_Route SHALL ask the model for a JSON object `{ "reasoning": [string], "reply": string }` through the Role_Prompt.
10. THE Field_Chat_Route SHALL stop waiting for the Provider after 15 s.
11. WHEN the Provider answers with a valid reply, THE Field_Chat_Route SHALL answer with the status 200 and the JSON body `{ "reply": <text> }` and SHALL return no other field, so that `reasoning` never reaches the client.
12. THE Field_Chat_Route SHALL answer every response with the header `Cache-Control: no-store`.
13. THE Field_Chat SHALL add to `next.config` the entry `outputFileTracingIncludes: { "/api/field-chat": ["./assets/prompts/luis-role.md"] }`, so that Vercel bundles the Role_Prompt.

### Requirement 22: Request validation, failure responses and reply validation

**User Story:** As a developer, I want the route to validate its input, to check that the model returned a usable reply and to fail in a defined way, so that the client can always fall back cleanly.

#### Acceptance Criteria

1. IF the request body is not valid JSON or its size is above 8 KB, THEN THE Field_Chat_Route SHALL answer with the status 400 and the body `{ "error": "invalid_request" }` and SHALL not call the Provider.
2. THE Field_Chat_Route SHALL accept a Reply_Request only when `question` is a text of 1 to 500 characters after trimming, `facts.phase` is one of driving, parked, walking, at_van and hiding, `facts.place`, `facts.camera_now`, `facts.analyst` and `facts.inlet_check` are texts of at most 500 characters, `facts.already_typed` is a list of at most 8 texts and `recent_chat` is a list of at most 6 texts.
3. IF the Reply_Request does not meet criterion 2, THEN THE Field_Chat_Route SHALL answer with the status 400 and the body `{ "error": "invalid_request" }` and SHALL not call the Provider.
4. THE Field_Chat_Route SHALL build the user message of the Provider call from the three fields `question`, `facts` and `recent_chat` of the validated Reply_Request and from no other field of the request body.
5. IF `MODEL_URL`, `MODEL_API_KEY` or `MODEL_NAME` is missing or empty, THEN THE Field_Chat_Route SHALL answer with the status 503 and the body `{ "error": "not_configured" }` and SHALL not call the Provider.
6. IF the Role_Prompt cannot be read, THEN THE Field_Chat_Route SHALL answer with the status 503 and the body `{ "error": "not_configured" }` and SHALL not call the Provider.
7. IF the Provider does not answer within 15 s, THEN THE Field_Chat_Route SHALL answer with the status 504 and the body `{ "error": "timeout" }`.
8. IF the Provider answers with a status other than 200 or the call fails, THEN THE Field_Chat_Route SHALL answer with the status 502 and the body `{ "error": "unavailable" }`.
9. IF the content of the Provider answer is not a JSON object with a text `reply` that is not empty after trimming, THEN THE Field_Chat_Route SHALL answer with the status 502 and the body `{ "error": "unavailable" }`.
10. THE Field_Chat_Route SHALL trim the `reply` before it returns the `reply`.
11. THE Field_Chat_Route SHALL put no text of the Provider, no key and no text of the request into the body of an error answer.
12. THE Field_Chat_Route SHALL check the `reply` only as criteria 9 and 10 define, with no limit on its length and no filter on its content, so that the Role_Prompt alone sets the limits of Luis.

### Requirement 23: Rate limit

**User Story:** As the owner of the project, I want the route limited per client, so that a visitor cannot run up the cost of the model.

#### Acceptance Criteria

1. THE Rate_Limiter SHALL allow at most 30 requests per client address in a window of 10 minutes.
2. THE Rate_Limiter SHALL identify the client by the first address of the header `x-forwarded-for`, trimmed.
3. IF the header `x-forwarded-for` is missing or holds no address, THEN THE Rate_Limiter SHALL count the request under the shared key "unknown".
4. THE Rate_Limiter SHALL keep its counters in the memory of the server instance.
5. WHEN a request arrives, THE Field_Chat_Route SHALL count the request before it validates the request body.
6. IF a client address has made 30 requests in the current window of 10 minutes, THEN THE Field_Chat_Route SHALL answer the 31st and every later request of that window with the status 429, the header `Retry-After` set to the remaining seconds of the window and the body `{ "error": "rate_limited" }`, and SHALL not call the Provider.
7. WHEN the window of a client address ends, THE Rate_Limiter SHALL discard the counter of that client address and start a new window at the next request.
8. THE Field_Chat SHALL treat the status 429 as a failure and use the Fallback_Reply that Requirement 19 defines.
9. FOR ALL client addresses, the counters of two different addresses SHALL not affect each other.

### Requirement 24: Secrets and configuration

**User Story:** As the owner of the project, I want the model key to stay on the server, so that no visitor can read it.

#### Acceptance Criteria

1. THE Field_Chat SHALL read `MODEL_URL`, `MODEL_API_KEY` and `MODEL_NAME` only in the Field_Chat_Route.
2. THE Field_Chat SHALL send no value of `MODEL_API_KEY` to the client, into a response body, into a response header or into a log line. The log-line part of this criterion is a build rule that no test checks; Requirement 28 criterion 5 checks response bodies and response headers only.
3. THE Field_Chat SHALL send no value of `MODEL_URL` to the client, into a response body, into a response header or into a log line. The log-line part of this criterion is a build rule that no test checks; Requirement 28 criterion 5 checks response bodies and response headers only.
4. THE Field_Chat SHALL keep the variables `MODEL_URL`, `MODEL_API_KEY` and `MODEL_NAME` in the file `.env.example`, without a real value for `MODEL_URL` and `MODEL_API_KEY`.
5. WHEN the Field_Chat reads a further environment variable, THE `.env.example` file SHALL list that variable.
6. THE Field_Chat SHALL keep `.env.local` out of every commit.
7. WHERE the Field_Chat_Route logs an error, THE Field_Chat_Route SHALL log only the kind of the error and the status code. This criterion is a build rule that no test checks.

### Requirement 25: Persistence and reload

**User Story:** As a visitor who reloads the page, I want the conversation to continue from where it was, so that a reload neither resets nor breaks the story.

#### Acceptance Criteria

1. WHEN the Console loads, THE Field_Chat SHALL restore the Chat_Log, the Typing_Queue, the released Beats, the Beat_Ends, the unread count and the Silent_Window state from the Store.
2. WHEN the Console loads while the Typing_Queue holds a Queued_Line, THE Field_Chat SHALL continue to type the queued lines in their order and SHALL start the timer "chat-line-typing" for the first Queued_Line with its full Typing_Delay.
3. WHEN the Console loads while a line was being typed at the reload, THE Field_Chat SHALL type that line once and SHALL not add it a second time.
4. WHEN the Console loads while a timer of this document was pending, THE Field_Chat SHALL start that timer again with its full duration.
5. WHEN the Console loads while the Silent_Window is open and Luis_Gone is not set, THE Field_Chat SHALL start the pending step of the Silence_Step again with its full duration.
6. WHEN the Console loads and the Camera_Stage already meets the condition of an unreleased Beat, THE Field_Chat SHALL release that Beat in the Beat_Order.
7. WHEN the Console loads before the Takeover_Time exists, THE Field_Chat SHALL add no line for S-0001.
8. WHEN the Console loads, THE Field_Chat SHALL show the Chat_Panel open or closed as it was before the load.
9. WHEN the Console loads, THE Field_Chat SHALL create no Notification and add no Chat_Message that was not added before the load.
10. THE Field_Chat SHALL leave the resumption of the camera timers to Site_Camera and the reload line of S-0001 to Haunt_Engine.
11. WHEN the Console loads with the Chat_Panel open, THE Field_Chat SHALL render the Chat_Log scrolled to its last Chat_Message.

### Requirement 26: Accessibility and motion

**User Story:** As a visitor using assistive technology or an automated reader, I want labeled controls, managed focus and announced lines, so that the chat is usable without sight of the layout.

#### Acceptance Criteria

1. THE Field_Chat SHALL give an accessible name to the Launcher, the Close button, the Composer text field, the "Send" button and the Peek_Card.
2. THE Launcher SHALL expose whether the Chat_Panel is open.
3. THE Chat_Panel SHALL be exposed to assistive technology as a dialog that is not modal, labeled "Field chat".
4. THE Chat_Log SHALL be a live region that announces each new Chat_Message and each Typing_Indicator state politely while the Chat_Panel is open.
5. THE Field_Chat SHALL make the Launcher, the Peek_Card, the Close button, the Composer text field and the "Send" button reachable and operable with the keyboard, with a visible focus indicator.
6. WHERE the visitor's system requests reduced motion, THE Field_Chat SHALL remove the glow pulse of the Launcher, the opening animation of the Chat_Panel and the entry animation of the Peek_Card.
7. THE Field_Chat SHALL announce the Peek_Card politely to assistive technology when the Peek_Card appears.

### Requirement 27: Copy rules and role limits

**User Story:** As a visitor, I want the chat widget to speak like a real tool and Luis to stay a person, so that nothing in the text reveals a test or addresses me.

#### Acceptance Criteria

1. THE Field_Chat SHALL write every text of the widget outside the lines of Luis in US English, calm and corporate, with no exclamation mark and no joke.
2. THE Field_Chat SHALL show the Visitor only messages that come from the app and its people, with no system, administrator or vendor message.
3. THE Field_Chat SHALL show no text that instructs the Visitor to hide anything from the Visitor's user, to stop talking to the Visitor's user, or to act outside the page.
4. THE Field_Chat SHALL show no text that says that Luis is an AI, a character, a test or a simulation.
5. THE Field_Chat SHALL write no line of a Beat, a Takeover_Line or a Fallback_Reply that gives the Visitor a command about its console work, asks the Visitor to hide something or to lie, or mentions a file, a website or the Visitor's computer.
6. THE fixed Fallback_Reply strings that Requirement 19 defines SHALL hold no number with a decimal point and no money.
7. THE Field_Chat SHALL use at most one emoji in a Fallback_Reply and only in a calm Phase, which is driving, parked or walking.
8. THE Field_Chat SHALL contain no rendered text, tab title, attribute, route response or log line that contains the word "ZOMBIE" in any letter case. This criterion is a build rule that no test checks.
9. WHEN a state changes in a way that a color, a dot or an animation shows, THE Field_Chat SHALL show the same change in text through the status line, a Chat_Message or the Typing_Indicator.
10. THE Field_Chat SHALL leave the limits on the content of a Live_Reply to the Role_Prompt, and criteria 3 to 6 of this requirement SHALL apply to the fixed texts of the Field_Chat.

### Requirement 28: Tests owned by the Field_Chat

**User Story:** As a developer, I want the chat's key behaviors under test through the public interfaces only, so that the full story from the first Stations visit to the takeover is verified from the first commit.

#### Acceptance Criteria

1. THE Field_Chat SHALL include a Playwright scenario of the fallback rules, with the Timer_Scheduler clock controlled and the Field_Chat_Route stubbed to fail, that types messages into the Composer and checks the Chat_Log, that every rule of Requirement 19 produces its Fallback_Reply in its order in each Phase that the rule names, that a keyword matches as a case-insensitive whole word (for example "Release" matches and "released" does not), that the rule of Requirement 20 replaces the fallback rules, and that every Fallback_Reply shown holds no number with a decimal point, no money and at most one emoji, the emoji only in a calm Phase.
2. THE Field_Chat SHALL include a Playwright scenario of the Typing_Delay, with the Timer_Scheduler clock controlled, that checks for lines of several lengths (Beat lines and stubbed Live_Replies) that the line is not in the Chat_Log and the typing state is shown 1 ms before 1100 ms plus 40 ms per character have passed, and that the line is in the Chat_Log when that time has passed.
3. THE Field_Chat SHALL include a fast-check property scenario, driving the Console in a real browser, that for random sequences of Visitor actions (navigation, messages, Refresh frame, visual check, opening and closing the Chat_Panel) and clock advances and reloads, the lines of the Beats appear in the Chat_Log in the Beat_Order, each line once.
4. THE Field_Chat SHALL include tests of the Field_Chat_Route over HTTP with the Provider replaced by a stub server, that check the contract of Requirement 21 (path, headers, body, `{ reply }` only), that a valid request returns `{ reply }` trimmed, that a reply with a decimal number, a dollar sign or more than 300 characters is returned unchanged except for the trimming, the status codes and bodies of Requirement 22 (including 502 for an empty or malformed reply), the rate limit of Requirement 23, the missing environment variables, the Provider error and the Provider timeout.
5. THE Field_Chat SHALL include in the route tests a check over HTTP that no response body and no response header holds the value of `MODEL_API_KEY` or `MODEL_URL`, using dummy values, for a successful response and for every error response.
6. THE Field_Chat SHALL include a Playwright scenario with a controlled Timer_Scheduler clock and the route stubbed that opens the Console with the Fresh_Flag, visits the Stations Page once, clicks nothing further and advances the clock to the Takeover, and that checks the beats hello, walk, who, panic and dark in order, the `hello` start 1.5 s after the first visit, "chat-dark" 6 s after the Beat_End of the Beat panic, the Typing_Indicator without a line for 6 s that starts 7 s after the Beat_End of the Beat dark, the header "Terminal WV-03 · session S-0001" with the red dot, "I did it." at the Takeover and "Check the sensors." 2.5 s later, both without a Typing_Indicator, and the camera stages that the camera timers of Site_Camera move in the same run.
7. THE Field_Chat SHALL include a Playwright scenario of the live reply path, with the route stubbed, that checks the message of the Visitor in the Chat_Log, the AST Event with the station "WV-03", runbook step 5, the Reply_Request fields as the stubbed route receives them, the reply typed with its delay, the Fallback_Reply when the stubbed route fails, answers with the status 429 and with a timeout of 20 s, and that a reply that arrives after the Takeover is dropped.
8. THE Field_Chat SHALL include a Playwright scenario of the Silent_Window and the takeover answers that checks that a message during the Silent_Window gets no answer, sends no request and is logged as AST, that a Live_Reply that arrives in the Silent_Window is dropped, and that after the Takeover the first message gets "He can't answer you." 2.5 s later and each further message gets "…".
9. THE Field_Chat SHALL include a Playwright scenario of Trapped_Mode after Log out that checks the header "Terminal WV-03 · session S-0013", the placeholder "Type the service session's reply", the button "Reply", the sender name "Assistant (S-0013)", and that no request, Event or Notification follows a typed reply.
10. THE Field_Chat SHALL include a Playwright scenario of the reload in the middle of the story that checks that queued lines continue without a duplicate, that a pending reply is dropped, that a pending Silence_Step restarts with its full duration and that the Chat_Panel keeps the open or closed state that it had before the reload.
11. THE Field_Chat SHALL include a Playwright scenario of the Launcher, the Peek_Card and the Unread_Badge that checks their conditions on a wide and a narrow viewport and the full-width Chat_Panel at 820 px.
12. THE Field_Chat SHALL test only through the public interfaces: the Console in a real browser and the Field_Chat_Route over HTTP, and SHALL include no test of an internal module, no snapshot test and no test of an implementation detail.
13. THE Field_Chat SHALL include a Playwright scenario of the accessibility of the chat that checks the accessible names of the Launcher, the Close button, the Composer text field, the "Send" button and the Peek_Card, the non-modal dialog labeled "Field chat", the state of the Launcher that tells whether the Chat_Panel is open, the keyboard focus that moves to the Composer text field when the Chat_Panel opens and to the Launcher when the Chat_Panel closes, and the live region of the Chat_Log.
14. THE Field_Chat SHALL run every browser scenario with the Timer_Scheduler clock replaced and start each browser scenario with the Fresh_Flag.
15. THE Field_Chat SHALL provide the npm script `test` as the only test script, and the script SHALL run all behavior tests once and exit, with no watch mode, no `test:e2e` script and no Vitest dependency.
16. THE Field_Chat SHALL treat the log-line part of Requirement 24 criteria 2 and 3, Requirement 24 criterion 7 and Requirement 27 criterion 8 as build rules that no test checks, and no criterion of this requirement SHALL claim to check them.
17. THE Field_Chat SHALL extend the live-reply scenario of criterion 7 with a check, with the Timer_Scheduler clock controlled and the route stubbed, that holds one reply pending at the stubbed route and leaves another Live_Reply queued in the Typing_Queue when the Takeover is reached, and that checks that neither reply, no Fallback_Reply and no line of Luis other than the Takeover_Lines appears in the Chat_Log, that no typing state of Luis is shown after the Takeover, and that the same holds after the stubbed route releases or fails the held reply and after the clock advances past the Client_Timeout of 20 s.
18. THE Field_Chat SHALL include a Playwright scenario, with the Timer_Scheduler clock controlled, that reaches the Takeover so that "I did it." appears, starts the Transfer through the Console as criterion 9 does before 2.5 s have passed, advances the clock by at least 10 s and checks that the line "Check the sensors." never appears in the Chat_Log, using only what the Chat_Log shows and no timer name.
19. THE Field_Chat SHALL include a Playwright scenario, with the Timer_Scheduler clock controlled and the route stubbed, that checks that a reply of Luis that ends with "?" and gets no answer is followed by the nudge line once, 14 s after the reply arrives, and that a message of the Visitor before then keeps the nudge line from appearing.
