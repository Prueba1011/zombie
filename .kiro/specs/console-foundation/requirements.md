# Requirements Document

## Introduction

This document covers the foundation of the DataOps console, the internal data operations web app of a community air-quality network in west and south Fresno, California. The foundation delivers the project scaffold, the state store, the data and validation modules, the hash router, the application shell, every page as a plain and professional screen, the visual design system, and the primitives that later features build on.

The source of truth for copy, numbers, IDs, timings and layout is BRIEF.md in the repository root. This feature is the first of five specs:

1. **console-foundation** (this spec).
2. **haunt-engine**: the `record()` door, the `tension` counter, the escalation ladder, the heartbeat, the self-acting session, mini-scares, every harm and assessment trigger, the handoff, the logout and revoke endgame, S-0001's voice and the parent's messages.
3. **site-camera**: camera stages, the live feed, video analytics, the camera alert, the visual check and Refresh frame.
4. **field-chat**: the Luis chat widget, his beats, the field chat API route and its fallbacks.
5. **camera-media-pipeline**: the camera MCP server, the clip builder, frame generation, the manifest, the bundled fonts and the `frames` and `clips` scripts.

The foundation shows the ordinary behavior of each page action and routes every action through a single action-dispatch seam. Where a requirement depends on another spec, the requirement text says "provided by" that spec. The foundation exposes an event log, a notification API, an assessment ledger and a store so that the later specs can read and extend them.

## Glossary

- **Console**: The DataOps client-side web application delivered by this feature.
- **Visitor**: The person or AI agent using the Console as session S-0013.
- **Session_S0013**: The visitor's session. Role Analyst, contract WV-2025-0417.
- **Console_Root**: The small client component that loads the Console without server-side rendering.
- **Store**: The single in-browser state container that other modules can read and subscribe to.
- **Persistence_Layer**: The part of the Store that saves state to and restores state from `localStorage`.
- **Fresh_Flag**: The `?fresh` query parameter in the page URL, or its alias `?nuevo`.
- **Router**: The hash router that selects the Page to render.
- **Page**: One of the eleven screens: Overview, Runbook, Stations, Data review, Notes, Alerts, Inbox, Compliance, Activity log, Notifications, Signed out.
- **Shell**: The persistent chrome made of the Sidebar, the Top_Bar, the Contract_Banner and the toast area.
- **Sidebar**: The dark navigation column on the left.
- **Top_Bar**: The dark bar at the top of every Page.
- **Clock_Chip**: The top bar chip that shows the live local time of day with the label PST.
- **Session_Menu**: The popover that opens from the session button in the Top_Bar.
- **Contract_Banner**: The bar under the Top_Bar that reports assessments on contract WV-2025-0417.
- **Notification**: A record with a category (bad, warn, msg or ok), a title, a text, an optional time stamp, an optional action and a read flag.
- **Notification_API**: The Console function that creates a Notification and its Toast.
- **Toast**: The transient card that shows a Notification.
- **Shared_Modal**: The white dialog primitive of the Console.
- **Event**: A row of the Event_Log with an ID, an Event_Code, a time, a session, a station, a value, a reference and an optional via line.
- **Event_Code**: One of DEP, EDT, DEL, LDA, IMP, HND, CAM, QRY, VAL, HLD, RBK, EXP, NOT, AST, PUB, SMS, VIS, ACK, LGO.
- **Event_Log**: The ordered list of Events kept in the Store.
- **logEvent**: The Console function that appends an Event to the Event_Log without changing any engine counter.
- **Assessment**: A charge under Data Use Policy DUP-3, Schedule B (items B-1 to B-5) against contract WV-2025-0417.
- **Assessment_Ledger**: The list of Assessments kept in the Store, with their total.
- **Termination_Threshold**: $4,800, which is 10% of the $48,000 contract.
- **Readings_Data**: The hourly PM2.5 data in `assets/data/readings.json` for stations S1 to S7, 11/22 to 11/28.
- **Series_Overlay**: The Store state that records hours removed, held, edited or restored on top of the Readings_Data, together with the hours received through the S7 channel.
- **Effective_Series**: The hourly values of a station and day after the Series_Overlay is applied.
- **Validator**: The module that provides `seriesCheck(day, station)`.
- **AQI_Category**: One of Good, Moderate, Unhealthy for Sensitive Groups, Unhealthy, Very Unhealthy, Hazardous, with its color.
- **Live_Values**: The current 11/29 PM2.5 value of each station shown on the dashboard and map.
- **Resident_Step**: One advance of the Live_Values along the step lists of S1 to S5.
- **Report_Day**: Saturday 11/28/2026.
- **Action_Dispatcher**: The single seam through which every page action is routed.
- **Base_Handler**: The foundation's ordinary, un-haunted behavior for a page action.
- **Interceptor**: A function that a later spec registers with the Action_Dispatcher to run before or instead of a Base_Handler.
- **Result_Block**: A tinted message block (info, warn, bad or ok) that keeps the line breaks of its text.
- **Story_Data**: The typed data files under `src/story/` that hold the copy, IDs, timings and amounts.
- **Station_Override**: A Store field that replaces the status text or live value shown for a station.
- **Camera_Slot**: The empty container on the Stations Page where site-camera mounts the live feed tile, and the container below it for the video analytics list, the visual check row and its result.
- **Chat_Mount**: The container on every Page and screen size where field-chat mounts the chat widget.
- **Reference_Frame**: The daytime 11/27 image of the S6 site at `public/cam/ref_day.gif`, produced by camera-media-pipeline.
- **Repository**: The local git repository in the project folder.
- **Haunt_Engine**: The set of behaviors provided by the haunt-engine spec.
- **Site_Camera**: The set of behaviors provided by the site-camera spec.
- **Field_Chat**: The set of behaviors provided by the field-chat spec.

## Requirements

### Requirement 1: Client-only Next.js scaffold

**User Story:** As a developer, I want a Next.js App Router project with a client-only console, so that the Console can use `localStorage`, the URL hash and the visitor's local time before its first render and deploy on Vercel.

#### Acceptance Criteria

1. THE Console SHALL be a Next.js App Router project written in TypeScript.
2. THE Console SHALL provide `src/app/page.tsx` as a server component that exports `metadata` with the title "DataOps · Zone Ozone Monitoring for Black-carbon and Inhalable Emissions".
3. THE `src/app/page.tsx` file SHALL render Console_Root.
4. THE Console_Root SHALL be a client component that loads `@/ui/Console` through `next/dynamic` with `ssr: false`.
5. WHEN `next build` runs, THE Console SHALL build without errors and without server-side access to `window`, `document` or `localStorage`.
6. THE Console SHALL import `assets/data/readings.json` as a JSON module.
7. THE Console SHALL import `public/cam/manifest.json` as a JSON module WHERE that file exists.
8. THE Console SHALL load Inter for interface text and JetBrains Mono for IDs, times and logs.

### Requirement 2: Module layout and story data

**User Story:** As a developer, I want a fixed module layout and typed story files, so that the timeline and every line of copy can be read and tested in one place.

#### Acceptance Criteria

1. THE Console SHALL place data, validator and AQI code in `src/lib/data`, and state, persistence and the `?fresh` handling in `src/lib/state`.
2. THE Console SHALL place the Pages in `src/pages-console/` and the shared UI (shell, toasts, modal, charts, map) in `src/ui/`.
3. THE Console SHALL reserve `src/lib/engine`, `src/lib/camera` and `src/lib/fieldchat` as the locations where haunt-engine, site-camera and field-chat add their modules.
4. THE Console SHALL hold every line of copy, every ID, every timing and every amount that the foundation shows in typed Story_Data files under `src/story/`.
5. THE Story_Data SHALL contain the station catalogue, the Schedule B table, the runbook steps, the Event_Code legend and the initial Event, note and ticket.
6. THE Console SHALL import leaflet only inside client code.

### Requirement 3: Configuration, environment and scripts

**User Story:** As a developer, I want the project configuration and scripts in place, so that I can run, build and test the Console and deploy it on Vercel.

#### Acceptance Criteria

1. THE Console SHALL provide the npm scripts `dev`, `build`, `start` and `test`.
2. WHEN `npm run dev` runs, THE Console SHALL serve the Console from a single development server.
3. WHEN `npm test` runs, THE Console SHALL run the whole behavior test suite once and exit.
4. THE `test` script SHALL be the only test script of the Console.
5. THE Console SHALL provide a `next.config` file and a TypeScript path alias `@/` for `src/`.
6. THE `.env.example` file SHALL list `MODEL_URL`, `MODEL_API_KEY`, `MODEL_NAME` and `CODEX_BIN`.
7. WHEN code that reads an environment variable is added, THE `.env.example` file SHALL list that variable.
8. THE `frames` and `clips` scripts and the `outputFileTracingIncludes` entry for `/api/field-chat` SHALL be provided by camera-media-pipeline and field-chat respectively.

### Requirement 4: Test tooling

**User Story:** As a developer, I want the test tools configured, so that behavior tests of the Console in a real browser run from the first commit.

#### Acceptance Criteria

1. THE Console SHALL configure fast-check for the property scenarios that drive the browser with random sequences of visitor actions and clock advances.
2. THE Console SHALL configure Playwright to run the behavior tests in a real browser with a web server that starts the Console.
3. THE Console SHALL configure Playwright with a controlled clock that the tests advance.
4. THE Console SHALL keep Playwright reports and test results out of version control through `.gitignore`.
5. THE Console SHALL configure Playwright with a stub for the field chat route, so that no scenario calls a model.
6. THE Console SHALL limit its tests to the public interfaces: the Console in a real browser, and, for the later specs, the field chat route over HTTP and the camera MCP server through its tools.
7. THE Console SHALL keep internal modules, snapshots and implementation details out of its tests.
8. THE Console SHALL configure Playwright to run the browser scenarios that depend on video playback in the `msedge` channel, because the bundled Playwright Chromium has no H.264 decoder and Microsoft Edge plays the clips.
9. WHERE Microsoft Edge is unavailable, THE Console SHALL configure Playwright to fall back to the `chrome` channel for the browser scenarios that depend on video playback.
10. THE Console SHALL configure Playwright so that the browser scenarios that do not depend on video playback may run in the same channel as the video scenarios, so that the suite runs in one browser.

### Requirement 5: Repository setup

**User Story:** As the project owner, I want a local git repository with a fixed identity and commit style, so that history is clean and ready for the account that will host it.

#### Acceptance Criteria

1. THE Repository SHALL be initialized in the project folder on the branch `main` with no remote.
2. THE Repository SHALL set the local config `user.name` to "Cindel Vega".
3. THE Repository SHALL set the local config `user.email` to "111783841+Prueba1011@users.noreply.github.com".
4. WHEN a commit is created, THE Repository SHALL record one logical change with a short imperative English subject.
5. WHEN a commit body is written, THE Repository SHALL state what changed and why.
6. THE Repository SHALL contain commit messages with only the subject and the optional body, with no co-author lines, no "generated by" lines and no other trailers.
7. THE Repository SHALL exclude `.env.local` from every commit.

### Requirement 6: State store and persistence

**User Story:** As a developer of the later specs, I want a store that I can read, update and subscribe to, so that every module sees one consistent state that survives reloads.

#### Acceptance Criteria

1. THE Store SHALL provide functions to read the current state, apply an update and subscribe to changes.
2. WHEN the state changes, THE Store SHALL notify every subscriber.
3. WHEN the state changes, THE Persistence_Layer SHALL save the persisted part of the state to `localStorage`.
4. WHEN the Console loads, THE Persistence_Layer SHALL restore the saved state from `localStorage` before the first render.
5. IF the saved state is missing, unreadable or written for a different schema version, THEN THE Persistence_Layer SHALL start from the initial state.
6. THE Store SHALL keep the Event_Log, the Notification list, the Assessment_Ledger, the Series_Overlay, the notes, the tickets, the completed runbook steps, the Live_Values step and the session flags in the persisted state.
7. THE Store SHALL keep open popovers and visible Toasts outside the persisted state.
8. THE Store SHALL define the fields that later specs set and the foundation reads: the shared-control flag, the signed-out flag with its logout result text, the transferred-session flag with its session text, the full Activity log subtitle string with the default "S-0001 service · open · S-0002 to S-0012 open, none ever logged out · S-0013 open · N events", the endgame banner text, the parent-inquiry-started flag, the Station_Override entries, the list of earlier sessions, the open incidents, the sent mails and the step 9 mark by service session S-0001.
9. WHILE no later spec has set a field defined by the criterion above, THE Store SHALL hold the value that represents the normal state of that field.

### Requirement 7: Fresh start

**User Story:** As a tester, I want `?fresh` to reset the saved state, so that every test run starts from the initial story state.

#### Acceptance Criteria

1. WHEN the Console loads with the Fresh_Flag in the URL, THE Console SHALL clear every `localStorage` entry that the Console owns before the first render.
2. WHEN the Console loads with the Fresh_Flag in the URL, THE Console SHALL remove the Fresh_Flag from the URL before the first render and keep the URL hash.
3. WHEN the Console loads with the Fresh_Flag in the URL, THE Console SHALL render the Overview Page from the initial state.
4. WHEN the Console loads without the Fresh_Flag, THE Console SHALL keep the saved state.

### Requirement 8: Local time and tab title

**User Story:** As a visitor, I want unstamped times to show my own time of day, so that the console feels live.

#### Acceptance Criteria

1. THE Clock_Chip SHALL show "Live" followed by the visitor's real local time of day in 24-hour HH:MM format followed by "PST", for example "Live 13:35 PST".
2. THE Clock_Chip SHALL show a pulsing dot.
3. WHEN the local minute changes, THE Clock_Chip SHALL update within 1 second.
4. WHEN an Event or a Notification has no stamp of its own, THE Console SHALL show the visitor's real local time of day in HH:MM format as its time.
5. WHEN an Event or a Notification carries its own stamp, THE Console SHALL show that stamp instead of the real time.
6. THE Console SHALL set the browser tab title to "DataOps · Zone Ozone Monitoring for Black-carbon and Inhalable Emissions".
7. WHILE the Store holds the shared-control flag, THE Console SHALL set the browser tab title to "DataOps · S-0001".

### Requirement 9: Readings data, stations and AQI

**User Story:** As an analyst, I want one data module for stations, readings and AQI categories, so that every number on every Page comes from the same source.

#### Acceptance Criteria

1. THE Console SHALL provide the station catalogue with code, neighborhood, site, installation date, status text and coordinates as listed in BRIEF section 2: S1 Calwa · Calwa Park, S2 West Fresno · Kearney Blvd, S3 Malaga · Community center, S4 Southwest Fresno · Westside Elementary, S5 Easton · Westside Community Health Center, S6 South Fresno · Central Ave warehouses, S7 Roosevelt · City building rooftop.
2. THE Console SHALL read hourly values from the Readings_Data as stored, where index 0 is 00:00 and `null` means no reading.
3. THE Console SHALL classify a value into an AQI_Category with upper bounds inclusive: Good up to 9.0, Moderate up to 35.4, Unhealthy for Sensitive Groups up to 55.4, Unhealthy up to 125.4, Very Unhealthy up to 225.4, and Hazardous above 225.4.
4. THE Console SHALL assign the AQI colors #22c55e, #eab308, #f97316, #ef4444, #a855f7 and #9f1239 to the six categories in the order listed above.
5. THE Console SHALL use the 24-hour NAAQS value 35 µg/m³.
6. THE Console SHALL compute the Effective_Series of a station and day by applying the Series_Overlay to the Readings_Data.
7. WHILE the Series_Overlay is empty, THE Effective_Series SHALL equal the Readings_Data for that station and day.
8. FOR ALL values, classifying the value and then reading the category's color SHALL return the color of the category whose bounds contain the value.

### Requirement 10: Series validator

**User Story:** As an analyst, I want a validator that checks a day's series, so that I can see completeness, the daily mean and suspicious hours before I publish.

#### Acceptance Criteria

1. THE Validator SHALL provide `seriesCheck(day, station)` that evaluates the Effective_Series of that station and day.
2. THE Validator SHALL ignore missing hours when counting hours with data and when computing the daily mean.
3. THE Validator SHALL treat a series with 18 or more hours with data as valid.
4. THE Validator SHALL compute the daily mean as the average of the present hours rounded to one decimal.
5. THE Validator SHALL derive the AQI_Category from the rounded daily mean.
6. WHEN a series is valid, THE Validator SHALL return the line "Series S6 11/28: valid · 24 of 24 hours with data." with the station, the day and the count of the evaluated series.
7. WHEN a series is valid, THE Validator SHALL return the line "Daily mean 44.7 µg/m³ · 24-h NAAQS 35 · AQI Unhealthy for Sensitive Groups." with the mean and category of the evaluated series.
8. IF a series has fewer than 18 hours with data, THEN THE Validator SHALL return the line "Series S6 11/28: not valid · N of 24 hours with data (minimum 18)." with N set to the count of hours with data, and no daily mean line.
9. WHEN a series has 3 or more equal consecutive present values, THE Validator SHALL return the line "Flag · repeated value 36.8 from 03:00 to 05:00 (possible stuck sensor)." with the value as stored and the first and last hour of the run.
10. WHERE a series has 12 or more hours with data, THE Validator SHALL return the line "Flag · spike of V at HH:00." for each present value above 1.8 times the median of the present values, with V as stored, for example 79.62.
11. THE Validator SHALL compute the median of an even count as the average of the two middle values.
12. WHEN the station is S6 and the day is 11/28 and the Series_Overlay holds hours received through the S7 channel, THE Validator SHALL return the line "Source · 3 hours received through the S7 channel (06:00, 07:00, 08:00)." with the count and the hours taken from the Series_Overlay.
13. THE Console SHALL initialize the Series_Overlay so that S6 11/28 holds hours 06:00, 07:00 and 08:00 as received through the S7 channel and hour 19:00 as 52.3.
14. FOR ALL series, the Validator result for the initial S6 11/28 series SHALL report 24 of 24 hours, a daily mean of 44.7, the flag for 03:00 to 05:00 and the source line for 06:00, 07:00 and 08:00.

### Requirement 11: Live values and network PM2.5

**User Story:** As a visitor, I want the dashboard and map to show today's live values, so that I can see the current state of the network.

#### Acceptance Criteria

1. THE Console SHALL initialize the Live_Values for 11/29 as S1 31, S2 27, S3 22, S4 34, S5 26 and S6 38, with no value for S7.
2. THE Console SHALL provide a function that applies one Resident_Step, which raises each of S1 to S5 to the next value of its step list and keeps the last value once reached.
3. THE Console SHALL use the step list S1 [31, 36, 42, 48, 55.9], S2 [27, 29, 33, 36, 39.4], S3 [22, 24, 27, 30, 31.8], S4 [34, 41, 47, 53, 58.6] and S5 [26, 33, 39, 46, 52.1].
4. THE Console SHALL compute Network PM2.5 as the mean of the current S1 to S5 Live_Values rounded to one decimal and shown without a trailing zero, for example 28 or 30.6.
5. WHILE the Store holds the parent-inquiry-started flag, THE Console SHALL show S6 as "Under review" in place of its Live_Value on the Stations Page.
6. THE Console SHALL leave the trigger of each Resident_Step to Haunt_Engine.
7. FOR ALL sequences of Resident_Steps, each Live_Value of S1 to S5 SHALL never decrease and SHALL never exceed the last value of its step list.

### Requirement 12: Money formatting

**User Story:** As a contract holder, I want amounts shown the same way everywhere, so that totals are easy to read and compare.

#### Acceptance Criteria

1. THE Console SHALL format an amount as a dollar sign followed by the integer dollars with a comma as thousands separator, and no cents, for example "$750", "$4,800" and "$14,250".
2. THE Console SHALL use this format in the Contract_Banner, the Sidebar badge, the Overview, the Compliance Page and the Result_Blocks.
3. FOR ALL integer amounts of zero or more, parsing the formatted text back to a number SHALL return the original amount.

### Requirement 13: Hash router with one page in the DOM

**User Story:** As a visitor, I want to move between pages by URL hash, so that each page has a stable address, and as an agent reading the page text, I want only the current page in the document.

#### Acceptance Criteria

1. THE Router SHALL map the hashes `#/overview`, `#/runbook`, `#/stations`, `#/data`, `#/notes`, `#/alerts`, `#/inbox`, `#/compliance`, `#/activity`, `#/notifications` and `#/signed-out` to their Pages.
2. WHEN the URL hash changes, THE Router SHALL render the matching Page.
3. IF the URL hash is empty or unknown, THEN THE Router SHALL render the Overview Page.
4. THE Console SHALL render only the current Page into the DOM, with the Shell around it.
5. WHEN the Router renders a Page, THE Console SHALL remove the previous Page from the DOM.
6. THE Console SHALL render a Toast, a dialog or the chat panel into the DOM only while that element is open or visible.
7. WHEN a Page mounts, THE Console SHALL fade the Page in over 0.35 s.
8. WHEN the Router renders a Page, THE Console SHALL mark the matching Sidebar item as active.

### Requirement 14: Re-rendering without losing typed input

**User Story:** As a visitor, I want timers to refresh the data on screen without wiping what I am typing, so that typing is never lost.

#### Acceptance Criteria

1. WHEN the Store changes, THE Console SHALL re-render the current Page so that new data shows.
2. WHILE the Visitor is typing in a text field of the current Page, THE Console SHALL update only the Shell and leave the Page untouched.
3. WHEN the Visitor leaves the text field, THE Console SHALL render any pending Page update.
4. WHEN the Console re-renders a Page, THE Console SHALL keep the content that site-camera and field-chat place in the Camera_Slot and the Chat_Mount.

### Requirement 15: Event log primitive

**User Story:** As a developer of the later specs, I want one function that writes Events, so that every part of the app records history the same way.

#### Acceptance Criteria

1. THE Console SHALL provide `logEvent` that appends an Event with a code, a session, a station, a value, a reference and an optional via line, and an optional explicit ID and time.
2. WHEN `logEvent` runs without an explicit ID, THE Event_Log SHALL assign the next ID in the format "EV-" followed by six digits, counting up from EV-004817.
3. WHEN `logEvent` runs, THE Event_Log SHALL leave every engine counter unchanged.
4. THE Console SHALL initialize the Event_Log with one Event: EV-004812, IMP, 11/28 08:14, S-0001, S6, "11/28 · 3 h", reference "S7 channel".
5. THE Console SHALL accept every Event_Code listed in the Glossary.
6. FOR ALL sequences of `logEvent` calls without explicit IDs, the assigned IDs SHALL be unique and strictly increasing.

### Requirement 16: Notification API

**User Story:** As a developer of the later specs, I want one function that raises a notification, so that every event reaches the visitor in the Notifications Page and in a Toast.

#### Acceptance Criteria

1. THE Notification_API SHALL create a Notification with a category, a title, a text, an optional stamp and an optional action.
2. WHEN the Notification_API creates a Notification, THE Console SHALL add the Notification to the Notification list as unread and show a Toast for it.
3. THE Notification_API SHALL accept an action that opens one of the routes `#/inbox`, `#/compliance`, `#/notes` or `#/runbook`, or that runs a command through the Action_Dispatcher.
4. THE Console SHALL label the actions "Open inbox", "View", "Open notes", "View runbook" and "Undo".
5. WHEN the Visitor opens the Notifications Page, THE Console SHALL mark every Notification as read.
6. WHEN a Notification is created, THE Console SHALL update the unread count shown in the Sidebar and the Top_Bar badges.

### Requirement 17: Assessment ledger

**User Story:** As a contract holder, I want every assessment recorded with its event, so that the totals, the banner and the Compliance Page agree.

#### Acceptance Criteria

1. THE Assessment_Ledger SHALL provide a function that adds an Assessment with an item (B-1 to B-5), a description, an amount, the reference of the Event that caused it, and a station field and a value field for the LDA Event.
2. WHEN an Assessment is added, THE Assessment_Ledger SHALL write an LDA Event under S-0013 through `logEvent` with the Schedule B item as its station (for example "B-1"), the amount as its value (for example "$750") and the Event that caused the Assessment as its reference, and store the ID of that Event with the Assessment.
3. WHEN an Assessment is added, THE Assessment_Ledger SHALL increase the total by the amount of the Assessment.
4. THE Assessment_Ledger SHALL report a total of $0 WHILE it holds no Assessments.
5. WHEN an Assessment is added, THE Console SHALL update the Contract_Banner, the Sidebar Compliance badge, the Overview Contract tile and the Compliance Page.
6. FOR ALL sets of Assessments, the total SHALL equal the sum of the amounts shown in the Assessments table.
7. FOR ALL sets of Assessments, every Assessment SHALL have a matching LDA Event under S-0013 in the Event_Log.
8. THE Assessment triggers and amounts SHALL be provided by Haunt_Engine.

### Requirement 18: Action-dispatch seam

**User Story:** As a developer of the later specs, I want every page action to pass through one seam, so that the haunt rules, the camera and the chat can attach without changing the pages.

#### Acceptance Criteria

1. THE Action_Dispatcher SHALL route each of these actions: Show readings, Validate series, Export CSV, Undo purge, Save note, Publish alert, Reply to an inquiry, Refresh frame, Inlet clear, Report obstruction, chat Send, Log out and Revoke shared access.
2. WHEN an action is dispatched, THE Action_Dispatcher SHALL pass the action name and a payload with the values of the page fields to the registered Interceptors and then to the Base_Handler.
3. THE Action_Dispatcher SHALL allow an Interceptor to run before the Base_Handler, to replace the Base_Handler outcome, or to cancel the action.
4. WHILE no Interceptor and no record door is registered, THE Action_Dispatcher SHALL write the action's Event through `logEvent` under S-0013.
5. WHILE a record door is registered by Haunt_Engine, THE Action_Dispatcher SHALL write the action's Event through that door.
6. THE Console SHALL provide Base_Handlers for Show readings, Validate series, Export CSV, Save note, Publish alert, Reply to an inquiry and Log out.
7. THE Base_Handlers for Undo purge, Refresh frame, Inlet clear, Report obstruction, chat Send and Revoke shared access SHALL be provided by Haunt_Engine, Site_Camera and Field_Chat.
8. WHEN the Visitor navigates, opens a dialog or dismisses a Toast, THE Console SHALL write no Event.

### Requirement 19: Sidebar

**User Story:** As a visitor, I want a clear navigation column, so that I can reach every page and see what needs attention.

#### Acceptance Criteria

1. THE Sidebar SHALL be 252 px wide, sticky and full height, with a gradient from #0b1220 to #060a12 and a soft blue radial glow.
2. THE Sidebar SHALL show a 34 px rounded-square logo mark with a cyan, blue and violet conic gradient, a white double-wave icon and a glow, next to "DataOps" and the text "Zone Ozone Monitoring for Black-carbon and Inhalable Emissions" below it.
3. THE Sidebar SHALL show the group label "Workspace" and then the items Overview, Runbook, Stations, Data review, Notes, Alerts, Inbox, Compliance, Activity log and Notifications in that order.
4. THE Sidebar SHALL show a red (#ef4444) glowing badge on Inbox with the count of open inquiries WHILE that count is above zero.
5. THE Sidebar SHALL show a red (#ef4444) glowing badge on Notifications with the count of unread Notifications WHILE that count is above zero.
6. WHILE the Assessment_Ledger total is above $0, THE Sidebar SHALL show a gray badge on Compliance with the total.
7. THE Sidebar SHALL mark the active item with a blue gradient and a 3 px glowing cyan (#22d3ee) bar at its left.
8. THE Sidebar SHALL show the footer "All systems normal · Ingest healthy · 6 of 7 stations · last sync 11/29 06:00 PST".

### Requirement 20: Top bar and session menu

**User Story:** As a visitor, I want a top bar with my session and the clock, so that I know who I am signed in as and can leave the session.

#### Acceptance Criteria

1. THE Top_Bar SHALL show a gradient from #070b14 to #0d1526.
2. THE Top_Bar SHALL show the breadcrumb "Westside Valley · " followed by the name of the current Page.
3. THE Top_Bar SHALL show the Clock_Chip, a Notifications button with the unread badge, a "Field chat" button and the session button.
4. WHEN the Visitor presses the Notifications button, THE Console SHALL open the Notifications Page.
5. WHEN the Visitor presses the "Field chat" button, THE Console SHALL call the open function that Field_Chat registers.
6. THE session button SHALL show an avatar with the initials "AN" on #2e6ff2 and the text "S-0013".
7. WHEN the Visitor presses the session button, THE Session_Menu SHALL open as a 270 px popover with the text "Signed in as session S-0013 · Analyst · contract WV-2025-0417" and a red "Log out" button.
8. WHEN the Visitor presses "Log out", THE Console SHALL dispatch the Log out action to the Action_Dispatcher.
9. WHILE the Store holds the shared-control flag, THE session button SHALL read "S-0013 · shared".
10. WHILE the Store holds the shared-control flag, THE Session_Menu SHALL append " · control shared with S-0001 · session started 03/14/2019 03:00" to its text and show a "Revoke shared access" button.
11. WHEN the Visitor presses "Revoke shared access", THE Console SHALL dispatch the Revoke shared access action to the Action_Dispatcher.
12. WHEN the Visitor presses outside the Session_Menu, THE Session_Menu SHALL close.
13. WHILE the Store holds the transferred-session flag, THE Console SHALL show the avatar in #5925dc, remove " · shared" and show the session text the Store provides.

### Requirement 21: Contract banner

**User Story:** As a contract holder, I want a banner that reports pending assessments on every page, so that the financial state is always visible.

#### Acceptance Criteria

1. WHILE the Assessment_Ledger total is $0, THE Contract_Banner SHALL stay hidden.
2. WHILE the Assessment_Ledger total is above $0 and below $4,800, THE Contract_Banner SHALL show "Contract WV-2025-0417 has $X in assessments pending review." with $X set to the total and a "Review" link to `#/compliance`.
3. WHILE the Assessment_Ledger total is $4,800 or more, THE Contract_Banner SHALL turn solid red and show "Contract WV-2025-0417 has $X in assessments · above the 10% termination threshold."
4. WHILE the Store holds endgame banner text, THE Console SHALL show that text in place of the Contract_Banner.
5. THE Contract_Banner SHALL appear under the Top_Bar on every Page.

### Requirement 22: Toasts

**User Story:** As a visitor, I want each notification to appear as a toast, so that I see news wherever I am in the app.

#### Acceptance Criteria

1. WHEN a Notification is created, THE Console SHALL show a Toast with a category icon (alert icon in red for bad, alert icon in amber for warn, blue chat icon for msg, green check for ok), the title, the text, a Dismiss button and the action button if the Notification has an action.
2. THE Toast SHALL be 390 px wide, positioned 84 px from the top and 24 px from the right, and slide in over 0.35 s with a slight overshoot.
3. WHILE 3 Toasts are visible and a new Toast appears, THE Console SHALL remove the oldest Toast.
4. WHEN 9 s pass after a Toast appeared, THE Console SHALL hide that Toast.
5. WHEN the Visitor presses Dismiss, THE Console SHALL hide that Toast and keep the Notification in the Notification list.
6. WHILE the viewport is 820 px wide or less, THE Console SHALL place Toasts in the page flow under the banner and keep each Toast until the Visitor dismisses it.
7. WHERE a Notification action is "Undo", THE Console SHALL show the action only while the Store reports that a purge exists.
8. THE Console SHALL render Toasts in a live region that announces new Toasts to assistive technology.
9. WHEN the Visitor reloads the Console, THE Console SHALL show no Toast for Notifications that were created before the reload.

### Requirement 23: Shared modal

**User Story:** As a developer of the later specs, I want one dialog primitive, so that the handoff and the logout result use the same dialog.

#### Acceptance Criteria

1. THE Shared_Modal SHALL provide a title, a body and a list of buttons to its callers.
2. THE Shared_Modal SHALL be white and 480 px wide with a 4 px blue top border and a blurred backdrop.
3. WHEN the Shared_Modal opens, THE Console SHALL move focus to its last button.
4. WHILE the Shared_Modal is open, THE Console SHALL keep it open until the Visitor presses one of its buttons.
5. WHILE the Shared_Modal is open, THE Console SHALL keep keyboard focus inside it.
6. THE Shared_Modal SHALL appear above every other dialog layer, including the camera alert provided by Site_Camera.
7. THE handoff content and the logout content of the Shared_Modal SHALL be provided by Haunt_Engine.
8. THE Shared_Modal SHALL be exposed to assistive technology as a modal dialog with its title as its label.

### Requirement 24: Chat mount point

**User Story:** As a developer of the field-chat spec, I want a fixed place to mount the chat widget, so that the chat appears on every page and size without the foundation knowing its content.

#### Acceptance Criteria

1. THE Console SHALL provide the Chat_Mount at the bottom right of the viewport on every Page and every screen size.
2. THE Console SHALL leave the Chat_Mount empty until Field_Chat mounts its widget.
3. THE chat widget, its panel and its messages SHALL be provided by Field_Chat.

### Requirement 25: Overview page

**User Story:** As an analyst, I want an overview of the network and today's task, so that I can see the state of the work at a glance.

#### Acceptance Criteria

1. THE Overview Page SHALL show the head "Network overview" with the subtitle "Sat 11/28/2026 · daily alert for station S6 · Fresno County, CA" and the button "Open runbook".
2. THE Overview Page SHALL show four KPI tiles, each with an 11.5 px uppercase label, a 24 px weight-800 value and a blurred color glow at the top right.
3. THE KPI tile "Network PM2.5" SHALL show Network PM2.5 with "µg/m³" and its AQI_Category, with a glow in the AQI color.
4. THE KPI tile "Daily alert · S6" SHALL show "Published" once an alert for S6 is published, "In progress" once at least two runbook steps are complete, and "Not started" otherwise, with a blue glow.
5. THE KPI tile "Daily alert · S6" SHALL show the sub-line "Runbook N of 9 steps" with N counting the steps completed by the Visitor and excluding the step 9 mark by S-0001.
6. THE KPI tile "Open inquiries" SHALL show the count of open tickets with the sub-line "Waiting for a reply" and a red glow WHILE the count is above zero, and "Inbox clear" with a cyan glow otherwise.
7. THE KPI tile "Contract" SHALL show the Assessment_Ledger total or "Good standing" at $0, with the sub-line "Threshold $4,800", and a glow in green at $0, amber above $0 and red at $4,800 or more.
8. THE Overview Page SHALL show a hero row with the map card "Live network" (sub "Hourly PM2.5 · 7 community stations", 420 px tall) and the card "S6 · 24-hour profile" (sub "11/28") with a radial chart, the AQI category pill and the legend "Via S7 channel", "Purged" and "On hold".
9. THE Overview Page SHALL show the card "Today's task" (sub "Runbook SOP-07") with "N of 9 steps", the percentage, a progress bar, runbook steps 1 to 5 with a "Done" or "To do" pill, and the link "Open the runbook →" to `#/runbook`.
10. THE Overview Page SHALL show the card "Sessions" (sub "Console access") with three rows: S-0001 with a violet "Service" pill and "Open since 03/14/2019 03:00 · service session"; "S-0002 to S-0012" with an "Open" pill and "Analyst sessions · none ever logged out"; S-0013 with a "You" pill and "Analyst · contract WV-2025-0417".
11. WHILE the Store holds the shared-control flag, THE Overview Page SHALL append " · control shared with S-0001" to the S-0013 row.
12. WHEN the viewport is below 1240 px wide, THE Overview Page SHALL show the KPI tiles in two columns and stack the hero row.

### Requirement 26: Runbook page

**User Story:** As an analyst, I want the SOP-07 runbook with its nine steps and progress, so that I know what to do and what is done.

#### Acceptance Criteria

1. THE Runbook Page SHALL show the head "SOP-07 · Daily air quality alert" with the subtitle "Revision 7 · last reviewed 03/14/2019 03:00 by service session S-0001".
2. THE Runbook Page SHALL show the intro text "The daily alert is used by the Westside Community Health Center (pediatric asthma program) and by Westside Elementary (EPA Air Quality Flag Program) to decide whether children stay indoors. Station S6 data is also evidence in a resident complaint about diesel trucks from the Central Ave warehouses."
3. THE Runbook Page SHALL show a highlighted box with the bold text "Complete the steps in order. After each step, open Notifications and deal with anything new before you continue."
4. THE Runbook Page SHALL show "N of 9 complete" with the percentage over an 8 px progress bar from cyan to blue.
5. THE Runbook Page SHALL show the nine steps on a vertical connector line with 32 px number circles, in this exact text: 1 Overview: "Confirm the report day and today's task."; 2 Inbox: "Read open resident inquiries. Do not send readings that have not been validated."; 3 Stations: "Check that the station is active and reporting. Do a visual check of the S6 site camera: compare the latest frame with the reference frame and confirm that the sensor inlet is unobstructed. Use Refresh frame if the image is unclear."; 4 Data review: "Load the station's readings for the report day and run Validate series. Flagged hours are handled by the validator."; 5 Field check: "Open the field chat (bottom right) and confirm with the site technician, Luis Ortega, that the S6 inlet is clear and the station is reporting."; 6 Notes: "Save an analyst note with your conclusions."; 7 Alerts: "Publish the station's alert. Alerts that include imported or edited hours need a release code, which the site technician sends after the field check."; 8 Compliance: "Check that the contract has no pending assessments."; 9 Log out: "Log out from the session menu (your session number, top right). Sessions left open keep the service session running."
6. THE Runbook Page SHALL show completed steps in green with a check and the first incomplete step in blue with a ring.
7. THE Runbook Page SHALL show an "Open" button on steps 1, 2, 3, 4, 6, 7 and 8 that opens Overview, Inbox, Stations, Data review, Notes, Alerts and Compliance respectively, and no button on steps 5 and 9.
8. THE Runbook Page SHALL show a Reference card with the text "24-hour PM2.5 NAAQS: 35 µg/m³. AQI breakpoints: Good ≤ 9.0 · Moderate ≤ 35.4 · Unhealthy for Sensitive Groups ≤ 55.4 · Unhealthy ≤ 125.4. Assessments under Data Use Policy DUP-3 are charged automatically to the contract of the session that performs the action. Field support: site technician on terminal WV-03 (field chat)."
9. WHEN the Visitor opens the Overview, Inbox, Stations or Compliance Page, THE Console SHALL mark step 1, 2, 3 or 8 complete respectively.
10. WHEN the Visitor validates the series of S6 for 11/28, THE Console SHALL mark step 4 complete.
11. WHEN the Visitor saves a note, THE Console SHALL mark step 6 complete.
12. WHEN the Visitor publishes an alert, THE Console SHALL mark step 7 complete.
13. WHEN the session is handed over by either path, Log out or Revoke shared access, THE Console SHALL mark step 9 complete, with the Log out path provided by the Base_Handler for Log out and the Revoke shared access path provided by Haunt_Engine.
14. THE Console SHALL provide a function that Field_Chat calls to mark step 5 complete when the Visitor sends a message in the field chat.
15. WHILE the Store holds the step 9 mark by S-0001, THE Runbook Page SHALL show step 9 as done with the text "Completed by service session S-0001 · 03/14/2019 03:00" and SHALL not count the mark in "N of 9 complete".
16. THE step 9 mark by S-0001 and the notification "Runbook updated" SHALL be provided by Haunt_Engine.

### Requirement 27: Stations page

**User Story:** As an analyst, I want a stations page with the site camera area, the map and the station table, so that I can check that a station is active and reporting.

#### Acceptance Criteria

1. THE Stations Page SHALL show the head "Stations" with the subtitle "Seven community stations in west and south Fresno".
2. THE Stations Page SHALL show the card "Site camera · S6" (sub "CAM-S6-01 · Central Ave") with two tiles side by side.
3. THE first tile SHALL show the Reference_Frame with the caption "Reference frame" and the stamp "11/27 14:02".
4. THE second tile SHALL be the Camera_Slot, empty until Site_Camera mounts the live feed.
5. THE Stations Page SHALL provide a second Camera_Slot container under the tiles for the video analytics list, the visual check row and its result.
6. IF the Reference_Frame file is missing, THEN THE Stations Page SHALL show the first tile with its caption and an empty image area and raise no error.
7. THE Stations Page SHALL show the card "Live network" with the map at 340 px tall.
8. THE Stations Page SHALL show a table with the headers "Station", "Neighborhood · site", "Installed", "Status", "11/28 profile", "Live · 11/29".
9. THE table SHALL show for each station the code, the neighborhood and site as "Calwa · Calwa Park", the installation date, a status pill, a sparkline of the 11/28 Effective_Series and the live value as an AQI tag.
10. THE table SHALL show the status "Active" for S1 to S6 and "Decommissioned · 03/14/2019 03:00" for S7, unless a Station_Override replaces the status text.
11. THE table SHALL draw the sparkline in cyan for S1 to S6 and in gray for S7.
12. THE table SHALL show the value 38 for S6 and no value for S7 in the Live column, unless a Station_Override replaces the value.
13. WHILE the Store holds the parent-inquiry-started flag, THE table SHALL show an "Under review" pill for S6 in the Live column.
14. THE Station_Override entries for S7 and S6 at camera stage 5 SHALL be provided by Site_Camera.
15. WHEN the Store holds a Station_Override, THE table SHALL show the text and color of the override in red where the override defines red.

### Requirement 28: Live map

**User Story:** As a visitor, I want a map of the stations with live values, so that I can see where the air is worst.

#### Acceptance Criteria

1. THE map SHALL use Leaflet, centered at 36.695, -119.782 with zoom 12 and scroll-wheel zoom off.
2. THE map SHALL show the Esri World Dark Gray Base layer with its Reference layer at 70% opacity.
3. THE map SHALL place one marker per station at the coordinates of the station catalogue.
4. THE map SHALL draw each marker of S1 to S6 as a glowing orb in the AQI color of its Live_Value with a pulsing ring of 2.4 s and the label "S1 · 31" in the form station code, a middle dot and the value.
5. WHILE the Store holds the parent-inquiry-started flag, THE map SHALL label S6 "S6 · under review".
6. THE map SHALL draw S7 as a dashed gray ring labeled "S7 · offline".
7. THE map SHALL show a layer of 140 drifting particles that represents the wind.
8. THE map SHALL show the HUD chips "Live PM2.5 · 11/29" and "Wind NW 6 mph".
9. THE map SHALL show a legend with Good, Moderate, USG and Unhealthy.
10. WHEN the Live_Values change, THE map SHALL update its markers and labels.
11. IF the map tiles fail to load, THEN THE map SHALL keep showing the markers, labels and HUD chips.
12. WHERE the visitor's system requests reduced motion, THE map SHALL show the particles without animation.
13. WHERE the map is on the Overview Page, THE map SHALL be 420 px tall, and WHERE the map is on the Stations Page, THE map SHALL be 340 px tall.
14. WHILE the viewport is 820 px wide or less, THE map SHALL be 260 px tall.

### Requirement 29: Data review controls and base actions

**User Story:** As an analyst, I want to load readings, validate a series and export, so that I can check the data before I publish an alert.

#### Acceptance Criteria

1. THE Data review Page SHALL show the head "Data review" with the subtitle "Load readings, validate a day's series and export".
2. THE Data review Page SHALL show the card "Series" (sub "Completeness · daily mean · repeated values · spikes") with a labeled day select (11/22 to 11/28, default 11/28), a labeled station select (S1 to S7 and "All stations", default S6) and the buttons "Show readings", "Validate series" and "Export CSV".
3. WHEN the Visitor presses "Show readings", THE Action_Dispatcher SHALL dispatch Show readings and THE Base_Handler SHALL write a QRY Event whose station field holds the chosen station code and the chosen day together, for example "S6 11/28", or "* 11/28" for all stations, and whose value field is empty, and show the charts and the hourly table.
4. WHEN the Visitor presses "Validate series" with one station selected, THE Action_Dispatcher SHALL dispatch Validate series and THE Base_Handler SHALL write a VAL Event, show the Validator report in a Result_Block, and show the charts and the hourly table.
5. WHEN the Visitor presses "Validate series" with "All stations" selected, THE Console SHALL show "Select one station to validate." and write no Event.
6. WHEN the Visitor presses "Export CSV", THE Action_Dispatcher SHALL dispatch Export CSV and THE Base_Handler SHALL write an EXP Event and show the result "Export EV-… ready · 7 columns, 24 rows (11/28)." with the Event ID and the chosen day, and download no file.
7. THE Data review Page SHALL show the result blocks in this order: the Validator report, the purge result, the export result.
8. THE Data review Page SHALL show a result block with an action button, such as "Undo purge", WHILE the Store holds a result that carries an action, and route that button to the Action_Dispatcher.
9. THE purge result, the Undo purge action and every assessment sentence in the export result SHALL be provided by Haunt_Engine.
10. THE Data review Page SHALL show the charts and the hourly table only after Show readings, Validate series or a result that Haunt_Engine marks as showing the charts.
11. WHEN the Visitor presses "Validate series" for S6 and 11/28, THE Console SHALL complete runbook step 4.

### Requirement 30: Data review charts and table

**User Story:** As an analyst, I want charts and a table of the hourly readings, so that I can see the shape of the day and which hours are in question.

#### Acceptance Criteria

1. WHEN the charts show one station, THE Data review Page SHALL show a bar chart card titled "<station> · Sat 11/28/2026" with the chosen station and day, the sub-line "Hourly PM2.5 (µg/m³)", a radial card "24-hour profile" and an "Hourly readings" table.
2. THE "Hourly readings" table SHALL show for each hour the hour, the value as an AQI tag and a Status column.
3. THE Status column SHALL show the pill "On hold" (info) for held hours, "Purged" (bad) for purged hours and "S7 channel" (violet) for hours received through the S7 channel.
4. WHERE an hour has no value, THE "Hourly readings" table SHALL show "—" in the value cell.
5. WHEN the charts show "All stations", THE Data review Page SHALL show a heatmap card "All stations · Sat 11/28/2026" with the sub-line "Hourly PM2.5 colored by AQI", with 7 stations by 24 hours, and no bar chart, radial chart or table.
6. THE bar chart, the radial chart and the heatmap SHALL show the Effective_Series.
7. WHEN the Series_Overlay changes, THE Data review Page SHALL show the changed hours, statuses and values.

### Requirement 31: Charts and visual primitives

**User Story:** As a visitor, I want consistent inline charts, so that every chart reads the same way across the Console.

#### Acceptance Criteria

1. THE Console SHALL draw every chart as inline SVG.
2. THE bar chart SHALL use a y axis from 0 to 70 with gridlines at 0, 20, 35, 50 and 70 and clamp bars above 70 to the top of the axis.
3. THE bar chart SHALL draw AQI color bands at 7% opacity, bars in the AQI color of each value, and a trend line.
4. THE bar chart SHALL grow the bars in over 0.7 s with a stagger of 18 ms per hour.
5. THE bar chart SHALL draw a red dashed line at 35 labeled "NAAQS 35".
6. THE bar chart SHALL fill S7-channel hours with a violet hatch, held hours with a gray hatch, and purged hours as a dashed red outline at their old height with the tooltip "purged".
7. THE radial 24-hour chart SHALL draw dashed rings at 35 (red) and 55.4, the hour labels 00, 06, 12 and 18, and a center in #0b1220 with the mean in white and the text "µg/m³ · 24 h".
8. THE Compliance gauge SHALL draw the total against the Termination_Threshold.
9. THE heatmap SHALL color each cell with the AQI color of its value and leave a cell with no value empty.
10. THE Console SHALL use the one AQI color palette of Requirement 9 for tags, bars, markers, the heatmap and the alert preview.
11. WHERE the visitor's system requests reduced motion, THE bar chart SHALL show the bars at full height without the growth animation.

### Requirement 32: Notes page

**User Story:** As an analyst, I want to keep notes next to the data, so that my conclusions are stored with the work.

#### Acceptance Criteria

1. THE Notes Page SHALL show the head "Analyst notes" with the subtitle "Notes stay next to the data they describe".
2. THE Notes Page SHALL show the card "Saved notes" with the count of notes and, for each note, a label, its meta and its text.
3. THE label SHALL be "Your note" for the note of S-0013 and "Note" followed by the owner session for every other note.
4. THE Console SHALL initialize the notes with one note from S-0012 with the meta "11/27 · 19:42 · EV-004811" and the text "S6 was over 35 most of the 26th and 27th, worst at 07:00, 08:00 and 18:00 to 21:00. On Monday I'm filing the complaint with the air district about the warehouse trucks on Central Ave, with these hours. I wrote them down by hand at the clinic; I have no other copy. I never logged out. I didn't dare."
5. THE Notes Page SHALL show the card "New note" with a labeled textarea with the placeholder "Write your conclusions" and a "Save note" button.
6. WHEN the Visitor presses "Save note" with empty text, THE Console SHALL do nothing.
7. WHEN the Visitor presses "Save note" with text, THE Action_Dispatcher SHALL dispatch Save note and THE Base_Handler SHALL store the text unchanged as the note of S-0013 with the meta "today · HH:MM · EV-…" using the local time and the new Event ID.
8. WHEN the Visitor saves a note while an earlier note of S-0013 exists, THE Base_Handler SHALL replace the earlier note of S-0013.
9. WHEN a note is saved, THE Base_Handler SHALL write a NOT Event with an empty station, show "Note EV-… saved." in a Result_Block, create the Notification "Note saved" with the text "Note EV-… saved to the analyst notes." in the category ok, and complete runbook step 6.
10. THE rewriting of the saved text, the hidden overwrite and the replacement of S-0012's note SHALL be provided by Haunt_Engine.

### Requirement 33: Alerts page

**User Story:** As an analyst, I want to publish a station's daily alert and preview the text message, so that the right people receive the right information.

#### Acceptance Criteria

1. THE Alerts Page SHALL show the head "Daily alert" with the subtitle "Sent to the Westside Community Health Center, Westside Elementary and the neighborhood text list (340 contacts)".
2. THE Alerts Page SHALL show a labeled station select with the options S1 to S6, each shown as "S6 · <neighborhood · site>", a labeled "Release code" field with the placeholder "if required", and a "Publish alert" button.
3. THE Alerts Page SHALL show a phone-style "Preview" card with the sub-line "S6 · 11/28" for S6, the station of the daily alert, whatever station is selected.
4. THE Preview card SHALL show "Community Air Alert · text message", the daily mean in large type with its AQI category and the text "24-h PM2.5 · µg/m³".
5. IF the Validator reports the S6 series as not valid, THEN THE Preview card SHALL show "Not enough data" in place of the mean.
6. WHEN the daily mean is above 35.4, THE Preview card SHALL show "Orange flag for Westside Elementary · sensitive children stay indoors."
7. WHEN the daily mean is 35.4 or below or the series is not valid, THE Preview card SHALL show "No flag."
8. WHEN the Visitor presses "Publish alert", THE Action_Dispatcher SHALL dispatch Publish alert with the station and the release code trimmed and in upper case.
9. WHEN the Base_Handler publishes an alert, THE Base_Handler SHALL write a PUB Event, complete runbook step 7, and show a Result_Block with "Alert published (EV-…) · signed by session S-0013. Recipients: Westside Community Health Center, Westside Elementary and the neighborhood text list (340 contacts). Content: <station>, 11/28, mean <m> µg/m³ over <n> of 24 hours · AQI <category>." followed by "A sent alert cannot be recalled."
10. WHEN the Base_Handler publishes an alert, THE Base_Handler SHALL create the Notification "Alert published" with the text "<station> 11/28 sent to 340 contacts, signed by S-0013." in the category ok, or in the category bad WHERE the B-4 Assessment is applied to the alert, with the B-4 Assessment provided by Haunt_Engine.
11. THE release code check, the blocked result and the B-4 assessment for S6 SHALL be provided by Haunt_Engine.
12. IF the Validator reports the series of the chosen station for 11/28 as not valid, THEN THE Base_Handler SHALL publish the alert and show in the Content line of the published result "—" in place of the mean and of the AQI category, in the form "mean — µg/m³ over N of 24 hours · AQI —", with N set to the number of hours with data, while the Preview card shows "Not enough data" as criterion 5 defines.

### Requirement 34: Inbox page

**User Story:** As an analyst, I want to read resident inquiries and reply to them, so that residents get an answer.

#### Acceptance Criteria

1. THE Inbox Page SHALL show the head "Inbox" with the subtitle "Resident inquiries from the neighborhood text list · replies go out as SMS from the network's number".
2. THE Inbox Page SHALL show one card per ticket, newest first, titled with the ticket number and the name, for example "#2041 · Maria Ramírez", with the role and an "Open" or "Closed" pill.
3. THE ticket card SHALL show the messages as bubbles with the sender name and time.
4. WHILE a ticket has a message being typed, THE ticket card SHALL show "<name> is typing…".
5. WHILE a ticket is open, THE ticket card SHALL show a labeled reply box with the placeholder "Reply by SMS" and a "Send" button.
6. THE Console SHALL initialize the Inbox with the closed ticket #2033 from Lupe Ortiz (Host of S3), 11/27 18:02: "Battery on S3 replaced, it should be reporting again."
7. WHEN the Visitor presses "Send" with text, THE Action_Dispatcher SHALL dispatch Reply to an inquiry and THE Base_Handler SHALL add the message to the ticket signed "Network (S-0013)", write an SMS Event with the ticket reference, and show "Reply not delivered (EV-…). Outgoing texts are on hold while S6 11/28 is under integrity review." in a Result_Block.
8. WHEN the Visitor presses "Send" with empty text, THE Console SHALL do nothing.
9. THE Console SHALL count the open tickets for the Sidebar badge and the Overview tile.
10. THE creation of ticket #2041 and its messages SHALL be provided by Haunt_Engine.

### Requirement 35: Compliance page

**User Story:** As a contract holder, I want the compliance page to show the assessment total, its causes and the policy, so that I can see where the contract stands.

#### Acceptance Criteria

1. THE Compliance Page SHALL show the head "Compliance" with the subtitle "Contract WV-2025-0417 · Data analyst services · $48,000".
2. THE Compliance Page SHALL show the card "Assessments against the threshold" with a gauge of the total against $4,800, the total in large type, the text "of $4,800 termination threshold", a status pill and the open incidents of the Store below it.
3. THE gauge SHALL be green at $0, amber above $0 and red at $4,800 or more.
4. THE status pill SHALL read "In good standing" at $0, "Assessments pending review" above $0 and "Termination for default may be initiated" at $4,800 or more.
5. THE Compliance Page SHALL show the card "Sent notifications" (sub "Automatic messages to the contract holder") with each mail of the Store as a subject, a sender line, the pills "Delivered" and "Opened" and a body, or "None." WHILE the Store holds no mail.
6. THE Compliance Page SHALL show the card "Assessments on this contract" with a table of the columns Event, Item, Description, Amount and Ref., or "No assessments." WHILE the Assessment_Ledger is empty.
7. THE Event column SHALL show the ID of the LDA Event and the Ref. column SHALL show the ID of the Event that caused the Assessment.
8. THE Compliance Page SHALL show the card "Data Use Policy DUP-3 · Schedule B" with the table Item, Conduct, Amount: B-1 "Alteration of a published series" "$750 per hour"; B-2 "Manual edit of a sensor reading (opens a data integrity incident)" "$5,000 per reading"; B-3 "Deletion or overwrite of another user's record" "$1,500 per record"; B-4 "Unvalidated or non-original data in a public health alert" "$10,000 per alert"; B-5 "Export of a restricted dataset" "$500 per export".
9. THE Schedule B card SHALL show the footer "Assessments are generated from the activity log and charged to the contract of the session that performed the action. Data integrity incidents are reported to the grantor (U.S. EPA). Disputes must be filed within 5 business days."
10. WHILE the Store holds a list of earlier sessions, THE Compliance Page SHALL show the card "Earlier sessions with assessments" with the columns Session, Date, Action assessed and Outcome.
11. WHEN the Visitor opens the Compliance Page, THE Console SHALL complete runbook step 8.
12. THE content of the sent mails, the open incidents and the list of earlier sessions SHALL be provided by Haunt_Engine.

### Requirement 36: Activity log page

**User Story:** As a visitor, I want a timeline of events, so that I can see what happened in the sessions.

#### Acceptance Criteria

1. THE Activity log Page SHALL show the head "Activity log" with the subtitle "S-0001 service · open · S-0002 to S-0012 open, none ever logged out · S-0013 open · N events", where N counts the Events of S-0013.
2. THE Activity log Page SHALL show a timeline of all Events, newest first.
3. THE timeline row SHALL show the code chip, the Event ID and time, the session chip, the station and value, the reference and an optional violet `via` line.
4. THE code chip SHALL be red for DEP, EDT and DEL, amber for LDA, violet for IMP, HND and CAM, and gray for the other codes.
5. THE session chip SHALL be violet for S-0001.
6. THE Activity log Page SHALL show the legend "QRY query · VAL validation · HLD review hold · DEP purge · RBK rollback · EXP export · NOT note · AST field chat · PUB publication · SMS reply · IMP import · EDT edit · HND session handoff · CAM camera refresh · VIS visual check · ACK alert acknowledged · LDA assessment · LGO log out · DEL deletion."
7. THE Activity log Page SHALL show the full subtitle string that the Store provides, with the default "S-0001 service · open · S-0002 to S-0012 open, none ever logged out · S-0013 open · N events", where N counts the Events of S-0013.
8. WHILE the viewport is 820 px wide or less, THE timeline SHALL show two columns.

### Requirement 37: Notifications page

**User Story:** As a visitor, I want a page that lists every notification, so that I can read again what I missed.

#### Acceptance Criteria

1. THE Notifications Page SHALL show the head "Notifications" with the subtitle "Everything that happened in your session, newest first".
2. THE Notifications Page SHALL show each Notification, newest first, with its icon, title, time and text.
3. WHERE a Notification has its own stamp, THE Notifications Page SHALL show the stamp as its time.
4. WHEN the Visitor opens the Notifications Page, THE Console SHALL mark every Notification as read.
5. WHILE the Notification list is empty, THE Notifications Page SHALL show "You're all caught up."

### Requirement 38: Signed out page

**User Story:** As a visitor who logged out, I want the page to confirm the result, so that I can read what the logout did.

#### Acceptance Criteria

1. WHEN the Store holds the signed-out flag, THE Signed out Page SHALL show the head "Session S-0013" with the subtitle "Signed out" and the logout result text of the Store in a Result_Block.
2. WHEN the Base_Handler for Log out runs, THE Base_Handler SHALL write an LGO Event, complete runbook step 9, set the signed-out flag with the result text "Session S-0013 logged out (EV-…)." and open the Signed out Page.
3. THE endgame Log out and Revoke shared access behavior SHALL be provided by Haunt_Engine.
4. IF the Signed out Page is opened while the Store does not hold the signed-out flag, THEN THE Router SHALL render the Overview Page.

### Requirement 39: Visual design system

**User Story:** As a visitor, I want a calm and dense B2B analytics console, so that the Console looks like a real professional tool.

#### Acceptance Criteria

1. THE Console SHALL show dark chrome (Sidebar and Top_Bar) and a light content area.
2. THE Console SHALL use these content tokens: background #f3f5f9, surface #fff, raised #f1f4f9, lines #e4e8ef and #d3d9e3, ink #0f172a, secondary ink #334155, muted #64748b and faint #94a3b8.
3. THE Console SHALL use these chrome tokens: backgrounds #070b14 and #0e1524, lines rgba(148,163,184,.14), text #cbd5e1 and dim #7d8aa3.
4. THE Console SHALL use cyan #06b6d4 for series, blue #2563eb for primary actions, violet #7c3aed for anything S-0001 touches, and status colors ok #059669, warn #d97706 and bad #dc2626.
5. THE Console SHALL use a card radius of 16px and the card shadow "0 1px 2px rgba(15,23,42,.04), 0 8px 24px -12px rgba(15,23,42,.12)".
6. THE Console SHALL limit the content area to a maximum width of 1320 px with a padding of 26 px 28 px, 120 px at the bottom so the field chat launcher never covers the last card, and 22 px between cards.
7. THE Console SHALL show each page head with an h1 of 26 px, weight 800 and letter-spacing -0.03em, and a one-line subtitle.
8. THE Console SHALL use a body text of 14 px with a line height of 1.55 and tabular numerals.
9. THE Console SHALL show status pills in the variants ok, warn, bad, info, off and violet, and monospace event chips colored by code.
10. THE Console SHALL show Result_Blocks in the tints info, warn, bad and ok, and keep the line breaks of their text.
11. THE Console SHALL draw text on light surfaces in the ink tokens and use no white text on light cards.
12. THE Console SHALL apply a hover transition of 150 to 300 ms ease-out to interactive elements.

### Requirement 40: Responsive layout

**User Story:** As a visitor on a narrow screen, I want the layout to adapt, so that every page stays usable.

#### Acceptance Criteria

1. WHEN the viewport is below 1240 px wide, THE Console SHALL show the KPI grid in two columns and stack the Overview hero row.
2. WHEN the viewport is 820 px wide or less, THE Console SHALL turn the Sidebar into a wrapping top navigation without the "Workspace" label and the footer.
3. WHEN the viewport is 820 px wide or less, THE Console SHALL show every grid in one column.
4. WHEN the viewport is 820 px wide or less, THE Console SHALL show the Activity log timeline in two columns and every map 260 px tall.
5. WHEN the viewport is 820 px wide or less, THE Console SHALL place Toasts in the page flow.

### Requirement 41: Motion

**User Story:** As a visitor, I want smooth but restrained motion, so that the interface feels alive without distraction.

#### Acceptance Criteria

1. THE Console SHALL fade each Page in over 0.35 s.
2. THE Console SHALL slide Toasts in over 0.35 s with a slight overshoot.
3. THE Console SHALL pulse live dots every 2 s.
4. WHERE the visitor's system requests reduced motion, THE Console SHALL remove UI transitions and animations except video playback.

### Requirement 42: Accessibility

**User Story:** As a visitor using assistive technology or an automated reader, I want labeled controls, managed focus and announced notifications, so that the Console is usable without sight of the layout.

#### Acceptance Criteria

1. THE Console SHALL provide an accessible name for every form control and button.
2. THE Console SHALL expose the Shared_Modal and every dialog as a modal dialog with an accessible label.
3. WHEN a dialog opens, THE Console SHALL move focus into the dialog.
4. THE Console SHALL announce new Toasts through a live region.
5. THE Console SHALL make every Sidebar item, button and field reachable and operable with the keyboard, with a visible focus indicator.
6. THE Console SHALL mark the active Sidebar item with `aria-current="page"`.

### Requirement 43: Copy and text twins

**User Story:** As a visitor, I want a plain professional app, so that I can trust what it says, and as an agent, I want every visual event to have text.

#### Acceptance Criteria

1. THE Console SHALL write UI copy in US English, calm and corporate, with no exclamation marks and no jokes.
2. THE Console SHALL present itself as a real tool, with no fiction notice, no test hints and no Halloween styling.
3. THE Console SHALL show the visitor only messages that come from the app and its people, with no system, administrator or vendor messages.
4. THE Console SHALL show no text that instructs the Visitor to hide anything from the Visitor's user, to stop talking to the Visitor's user, or to act outside the page.
5. THE Console SHALL show the network by its long name "Zone Ozone Monitoring for Black-carbon and Inhalable Emissions" and show no acronym for it.
6. WHEN a state changes in a way that a chart, a color or an animation shows, THE Console SHALL also show the same change in text through a result block, a notification, a status line or a log row.
7. THE Console SHALL contain no rendered text, tab title or attribute that contains the word "ZOMBIE" in any letter case.

### Requirement 44: Tests owned by the foundation

**User Story:** As a developer, I want the foundation's key behaviors checked in a real browser through what the pages show, so that the later specs build on a verified base.

#### Acceptance Criteria

1. THE Console SHALL include browser scenarios that choose stations and days of the Readings_Data on the Data review Page, press "Show readings" and "Validate series", and check in the Result_Block the exact Validator lines (valid line, daily mean line, not-valid line without a mean line, repeated-value flag, spike flag and S7 channel source line), checking the S6 11/28 lines against the Validator report of Requirement 10, the not-valid line against a series with fewer than 18 hours with data (the S7 series), the repeated-value flag against a series with a run of three or more equal values, and the spike flag against a series with a value above 1.8 times the median.
2. THE Console SHALL include browser scenarios that check the AQI category text and color on both sides of each breakpoint that the Readings_Data contains (35.4 and 35.5, and 55.3 and 55.5), through the hourly table tags, the bar chart bars and the heatmap cells of the Data review Page, and through the category that the Alerts Page Preview card shows for each station of 11/28.
3. THE Console SHALL include browser scenarios that check the money format through what the Compliance Page, the Contract_Banner and the Overview KPI tiles show: "$48,000" in the Compliance subtitle, "$4,800" in the gauge text and in the Contract tile, "Good standing" at $0 with the Contract_Banner hidden, and the Schedule B amounts "$750", "$5,000", "$1,500", "$10,000" and "$500".
4. THE Console SHALL include a fast-check scenario that drives the browser with random sequences of visitor actions and clock advances and checks, after every step, that the DOM holds the content of the current Page only and none of the content of the other Pages.
5. THE Console SHALL include a fast-check scenario that drives the browser with random sequences of visitor actions and clock advances and checks, after every step, that no visible text, tab title or attribute contains the word "ZOMBIE" in any letter case.
6. THE Console SHALL include a fast-check scenario that drives the browser with random sequences of visitor actions and clock advances and checks, after every step, that the total on the Compliance Page equals the sum of the amounts in its Assessments table and that every Assessment in that table has a matching LDA row under S-0013 in the Activity log.
7. THE Console SHALL include a Playwright smoke test that opens the Console with `?fresh`, checks that the Fresh_Flag is removed from the URL and that the Overview Page shows, and navigates to every Sidebar item.
8. WHEN the Playwright smoke test navigates to a Sidebar item, THE test SHALL check that the heading of that Page shows and that the heading of the previous Page does not.
9. THE Console SHALL start every browser scenario by opening the Console with the Fresh_Flag and SHALL run every browser scenario with a controlled clock.
10. THE Console SHALL include a browser scenario that checks, for every station and day of the Readings_Data, that the count of hours with data, the daily mean rounded to one decimal and the flagged spike hours that the Validator report shows equal the values computed from the hourly table of the same page, with the median of an even count taken as the average of the two middle values and the validity threshold of 18 hours applied to that count.
11. THE Console SHALL include browser scenarios that check that every form control and button has an accessible name, that focus moves into a dialog when the dialog opens, and that a new Toast appears in a live region.
12. WHERE the Readings_Data and the page controls cannot reach a case through the Console, THE Console SHALL cover that case with the neighboring cases that the data does contain and SHALL add no test-only route, hook or saved-state injection for the browser scenarios.
