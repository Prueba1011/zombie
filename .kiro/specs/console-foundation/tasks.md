# Implementation Plan

## Overview

This plan builds the console foundation in dependency order: scaffold and test tooling, data layer, story data, store, dispatcher seam, router and shell, toasts and modal, charts and map, the eleven pages, responsive and accessibility work, property scenarios and a final checkpoint. Each page task is followed by the behavior scenarios that check it and by a commit.

## Notes

Conventions for every task below:

- Run npm as `npm.cmd` on this machine. Shell output is often lost, so redirect command output to a file under `.tmp/` (git-ignored), wait, then read the file. Do not rerun a command only because no output came back.
- Copy, IDs, timings and amounts come from BRIEF.md through `src/story/`. Pages never hard-code story lines.
- Tests drive the console in a real browser (Playwright, `msedge` with `chrome` fallback by launch, controlled clock, `?fresh` first). No unit tests of internal modules, no snapshots, no test-only routes, hooks or saved-state injection. Automated tests run silently.
- Commits: local git on `main`, author Cindel Vega (already configured locally), one logical change, short imperative English subject, optional body, no co-author lines and no tool attribution. Stage specific paths by name, never `git add -A` or `git add .`, and never any environment file other than `.env.example`.
- Order note: the Action_Dispatcher seam is built before the shell and the pages (they dispatch through it), the story data files come before the store (its initial state is built from them), and the charts and the map come before the pages that show them.

## Tasks

- [ ] 1. Project scaffold and test tooling
  - [ ] 1.1 Create the Next.js 16.5 project and install every approved dependency
    - Create `package.json` with `next@^16.5.0`, `react`, `react-dom`, `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `leaflet@1.9.4`, `@types/leaflet`, `@playwright/test`, `fast-check`, `@modelcontextprotocol/sdk` and `sharp`. Add nothing else (no Immer, no chart library, no CSS framework).
    - Install with `npm.cmd install`, redirecting output to `.tmp/npm-install.txt`, then read the file.
    - Add the scripts `dev` (`next dev`), `build` (`next build`), `start` (`next start`) and `test` (`playwright test`). `test` is the only test script; `frames` and `clips` belong to camera-media-pipeline.
    - _Requirements: 1.1, 3.1, 3.2, 3.4_
  - [ ] 1.2 Configure TypeScript and Next
    - Write `tsconfig.json` with strict mode, `resolveJsonModule` and the path alias `@/*` to `./src/*`.
    - Write `next.config.ts` with `outputFileTracingIncludes: { "/api/field-chat": ["./assets/prompts/luis-role.md"] }` so the later field chat route is bundled on Vercel.
    - _Requirements: 3.5, 3.8_
  - [ ] 1.3 Create the module layout, the server page and the client-only root
    - Create `src/lib/data`, `src/lib/state`, `src/lib/engine`, `src/lib/camera`, `src/lib/fieldchat` (the last three empty with a `.gitkeep`), `src/pages-console`, `src/ui`, `src/story`.
    - `src/app/layout.tsx` loads Inter and JetBrains Mono through `next/font` and imports `src/ui/tokens.css`.
    - `src/app/page.tsx` is a server component that exports `metadata.title` "DataOps · Zone Ozone Monitoring for Black-carbon and Inhalable Emissions" and renders `ConsoleRoot`.
    - `src/ui/ConsoleRoot.tsx` is a client component that loads `@/ui/Console` through `next/dynamic` with `ssr: false`. `src/ui/Console.tsx` renders a minimal placeholder for now.
    - Import `assets/data/readings.json` as a JSON module later in the data layer. Do not import `public/cam/manifest.json` (site-camera fetches it).
    - Import leaflet only in client modules.
    - _Requirements: 1.2, 1.3, 1.4, 1.7, 1.8, 2.1, 2.2, 2.3, 2.6, 8.6_
  - [ ] 1.4 Write the design tokens and global styles
    - `src/ui/tokens.css` holds every token of the design as custom properties: content colors, chrome colors, accents, status colors, card radius 16px, the card shadow, the 1320 px max width with 26 px 28 px padding and 22 px card gap, body 14 px / 1.55 with tabular numerals, one consistent `:focus-visible` outline.
    - Define `--motion-scale` as 1, and 0 inside `@media (prefers-reduced-motion: reduce)`.
    - Components use CSS Modules; there is no CSS-in-JS and no utility framework.
    - _Requirements: 39.2, 39.3, 39.4, 39.5, 39.6, 39.8, 41.4_
  - [ ] 1.5 Check the environment example and the ignore rules
    - Confirm `.env.example` lists `MODEL_URL`, `MODEL_API_KEY`, `MODEL_NAME` and `CODEX_BIN`. Do not open any other environment file.
    - Confirm `.gitignore` excludes `.env.local`, `.tmp/`, `playwright-report/` and `test-results/`; append only the missing entries.
    - _Requirements: 3.6, 3.7, 4.4, 5.7_
  - [ ] 1.6 Configure Playwright, the browser fallback fixture and the shared helpers
    - `playwright.config.ts`: one project, no `channel`, `testDir: tests`, a quiet reporter (`dot` or `line`), `--mute-audio` launch args, a `webServer` that starts the dev server (`npm.cmd` on win32, `npm` elsewhere) with `reuseExistingServer`.
    - `tests/fixtures.ts`: override the worker-scoped `browser` fixture to launch `chromium` with `channel: "msedge"` and, if that launch throws, with `channel: "chrome"`; if both fail, rethrow the chrome error and never use the bundled Chromium.
    - Fixtures also provide: a controlled clock helper (`page.clock.install()` before `goto`, then `runFor`/`fastForward`), a stub for `**/api/field-chat` that returns a fixed `{ reply }` so no scenario calls a model, a rule that aborts map tile requests to `services.arcgisonline.com`, and `openFresh(page, hash)` that opens `/?fresh#<hash>`.
    - `tests/helpers/fastcheck.ts` holds shared fast-check settings for browser-driven properties (small `numRuns`, per-run timeout, `verbose` off).
    - _Requirements: 3.3, 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 44.9_
  - [ ] 1.7 Write the scaffold boot scenario and verify the build
    - `tests/scaffold.spec.ts`: open the console with `?fresh` and check the tab title and that the page renders without console errors.
    - Run `npm.cmd run build` and `npm.cmd test` with output redirected to `.tmp/scaffold-build.txt` and `.tmp/scaffold-test.txt`; fix any failure.
    - _Requirements: 1.5, 3.3, 8.6_
  - [ ] 1.8 Verify the repository and commit
    - Confirm the local repository is on `main` with no remote and that `user.name` is "Cindel Vega" and `user.email` is "111783841+Prueba1011@users.noreply.github.com".
    - Commit: "Scaffold the Next.js console and test tooling".
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 2. Data layer: readings, AQI, money, validator, live values
  - [ ] 2.1 Station catalogue, readings access and the Effective_Series
    - `src/story/stations.ts`: the seven stations with code, neighborhood, site, installed date, status text and coordinates from BRIEF section 2.
    - `src/lib/data/readings.ts`: the types, the JSON module import, `effectiveSeries(overlay, station, day)` returning hour, value, originalValue and status, and `INITIAL_SERIES_OVERLAY` with S6 11/28 hours 6, 7, 8 as S7-channel and hour 19 as 52.3.
    - With an empty overlay the Effective_Series equals the Readings_Data.
    - _Requirements: 1.6, 2.1, 9.1, 9.2, 9.6, 9.7, 10.13_
  - [ ] 2.2 AQI classification and money formatting
    - `src/lib/data/aqi.ts`: the six bands with inclusive upper bounds (9.0, 35.4, 55.4, 125.4, 225.4, unbounded), the six colors, `classify`, `colorOf`, `NAAQS_24H = 35`.
    - `src/lib/data/money.ts`: `formatMoney` (dollar sign, comma thousands, no cents) and `parseMoney`.
    - _Requirements: 9.3, 9.4, 9.5, 9.8, 12.1, 12.3_
  - [ ] 2.3 Series validator
    - `src/lib/data/validator.ts`: `seriesCheck(day, station)` on the Effective_Series using integer-hundredths arithmetic and half-up rounding to one decimal, validity at 18 or more hours, the repeated-value run flag (3 or more equal consecutive present values), the spike flag (12 or more hours, strictly above 1.8 times the median, even-count median as the average of the two middle values) and the S7-channel source line for S6 11/28.
    - Also export a function that renders the result as the exact report lines of the requirement.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 10.14_
  - [ ] 2.4 Live values and the Resident_Step reducer
    - `src/lib/data/liveValues.ts`: initial values (S1 31, S2 27, S3 22, S4 34, S5 26, S6 38), the five step lists, `applyResidentStep` (pure, monotonic, capped at the last value) and `networkPM25` (mean of S1 to S5 to one decimal without a trailing zero).
    - Nothing in the foundation triggers a step; haunt-engine does.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.6, 11.7_
  - [ ] 2.5 Commit: "Add the readings, AQI, validator and live value modules"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 3. Story data files
  - [ ] 3.1 Schedule B, runbook, legend and codes
    - `src/story/scheduleB.ts`: the five rows with item, conduct and amount text.
    - `src/story/runbook.ts`: the nine step texts word for word, the module name of each step and which steps have an "Open" button and its target.
    - `src/story/eventCodeLegend.ts`: the nineteen Event_Codes and the legend string of the Activity log.
    - _Requirements: 2.4, 2.5, 26.5, 26.7, 35.8, 36.6_
  - [ ] 3.2 Seed content and the copy file
    - `src/story/seed.ts`: the initial Event EV-004812, the S-0012 note with its meta and text, the closed ticket #2033.
    - `src/story/copy.ts`: every page head and subtitle, button label, placeholder, result-block template, banner text, footer text and Overview/Compliance/Runbook text this spec shows, in calm US English with no exclamation marks, using only the network's long name.
    - _Requirements: 2.4, 2.5, 15.4, 32.4, 34.6, 43.1, 43.5_
  - [ ] 3.3 Commit: "Add the console story data"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 4. Store, persistence, batching and fresh start
  - [ ] 4.1 Store core with update, batch and subscribe
    - `src/lib/state/store.ts`: all types of the design (`StoreState` with every field of requirement 6.8 at its normal value, `purgeExists`, `sharedModalRequest`, `dataReview`, `publishedAlerts`, `schemaVersion`), `INITIAL_STATE` built from the story seed and `INITIAL_SERIES_OVERLAY`, and `createStore` with `getState`, `update`, `batch`, `subscribe`.
    - `update` takes a producer over a draft implemented by hand (copy-on-write or `structuredClone`; no new dependency). `batch` applies calls in order against one working state, notifies and persists once, nests, and restores the entry state and rethrows on error. In development builds `update` throws when entered from inside a producer.
    - Declare `StoreState` as an interface so later specs extend it by declaration merging.
    - _Requirements: 6.1, 6.2, 6.6, 6.7, 6.8, 6.9_
  - [ ] 4.2 Event log, notification and assessment helpers
    - `logEvent` (IDs from EV-004817 in the format "EV-" plus six digits, explicit ID and time allowed, visitor-local HH:MM when no time is given, no engine counter touched, accepts all nineteen codes), `notify` (unread, optional stamp, action chosen from `NOTIFICATION_ACTIONS` by label) and `addAssessment` (writes the LDA Event under S-0013 with the item as station and the formatted amount as value, stores its ID, raises the total).
    - The initial state holds the Event EV-004812 and an empty ledger. The helpers work inside `batch` and never inside a producer.
    - _Requirements: 8.4, 8.5, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 16.1, 16.2, 17.1, 17.2, 17.3, 17.4_
  - [ ] 4.3 Persistence, `?fresh` and the boot order
    - `src/lib/state/persistence.ts`: `STORAGE_KEY = "dataops:v1"`, `persist` (one microtask debounce; never writes `sharedModalRequest`), `restore` (null on missing, unreadable or wrong-version data, never throws) and `applyFreshFlag`.
    - On the client before the first render: if `?fresh` is present clear the owned key, remove the parameter with `history.replaceState` keeping the hash, and start from the initial state; otherwise restore. Create the Store singleton from the result, wire `subscribe(persist)` after the first render, and let `Console` render only after boot.
    - _Requirements: 6.3, 6.4, 6.5, 7.1, 7.2, 7.3, 7.4_
  - [ ] 4.4 Runbook progress helpers and selectors
    - Functions `completeRunbookStep(n)`, `markStep5Done()` (the function Field_Chat will call), the step 9 handover mark and the derived count "N of 9" that excludes the step 9 mark by S-0001.
    - Selector hooks: `useStore`, assessments total, unread count, open ticket count, live values, current route helpers for later tasks.
    - _Requirements: 26.14, 26.15, 25.5, 6.6_
  - [ ] 4.5 Commit: "Add the console store with persistence and fresh start"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 5. Action_Dispatcher seam
  - [ ] 5.1 Dispatcher core
    - `src/lib/state/action-dispatcher.ts` with the thirteen action names and `registerEventSpec`, `registerBaseHandler`, `registerInterceptor`, `registerRecordDoor`, `setGuard`, `dispatch`.
    - Dispatch order: guard (a refusal raises its optional Notification and stops with no Event), Interceptors (cancel or replace the outcome; `replaceOutcome` receives the written Event), `describe` of the EventSpec, exactly one Event written through `logEvent` under S-0013 or through the record door when one is registered, then the Base_Handler or the replacement.
    - Development builds throw when an action has no EventSpec; production no-ops. Navigation, opening a dialog and dismissing a Toast never go through `dispatch`.
    - _Requirements: 18.2, 18.3, 18.4, 18.5, 18.8_
  - [ ] 5.2 Action registry and the dispatcher hook
    - Export `useDispatcher()` and register at boot a placeholder EventSpec for the six actions the foundation does not handle (Undo purge RBK, Refresh frame CAM, Inlet clear VIS, Report obstruction VIS, chat Send AST, Revoke shared access LGO) with empty station, value and ref, and no Base_Handler for them. Later specs overwrite the spec and register the handler.
    - The seven actions the foundation owns register their EventSpec and Base_Handler in the page tasks below.
    - _Requirements: 18.1, 18.7_
  - [ ] 5.3 Commit: "Add the action dispatcher seam"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 6. Router, shell and smoke test
  - [ ] 6.1 Hash router, console root and page stubs
    - `src/lib/state/router.ts` with the eleven hashes, `currentRoute` (empty or unknown hash falls back to Overview) and `useRoute`.
    - `src/ui/Console.tsx` renders the Shell around a single lookup of the current Page component: no keep-alive, no hidden pages. Create the eleven files in `src/pages-console/`, each showing its page head (h1 26 px, weight 800, letter-spacing -0.03em) and subtitle from `copy.ts`; later tasks fill them in.
    - Fade each Page in over 0.35 s when it mounts. Toasts, dialogs and the chat panel render into an always-mounted portal root and exist in the DOM only while open or visible.
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 39.7, 41.1_
  - [ ] 6.2 Typing guard
    - `src/lib/state/typing-guard.ts`: while a text field of the current Page has focus, Store changes re-render only the Shell and the Page update waits for blur; the Page subtree sits behind `React.memo` keyed on a page version that bumps on blur.
    - Containers for the Camera_Slot and Chat_Mount are never unmounted by this logic.
    - _Requirements: 14.1, 14.2, 14.3, 14.4_
  - [ ] 6.3 Sidebar
    - 252 px sticky full-height column with the gradient and radial glow, the 34 px conic logo mark with a white double-wave icon, "DataOps" with the long network name, the "Workspace" label, the ten items in order with the active item in a blue gradient with a 3 px glowing cyan bar and `aria-current="page"`.
    - Red glowing badges for open inquiries (Inbox) and unread Notifications; a gray Compliance badge with the formatted total while above $0; the footer text.
    - _Requirements: 12.2, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7, 19.8, 13.8, 42.6_
  - [ ] 6.4 Top bar, clock chip and session menu
    - Gradient bar with the breadcrumb "Westside Valley · <page>", the Clock_Chip ("Live HH:MM PST", pulsing dot, `setInterval` update within 1 s), the Notifications button with its badge, a "Field chat" button that calls an open function that Field_Chat registers (a no-op registry now) and the session button ("AN" avatar on #2e6ff2, "S-0013").
    - The session popover (270 px) shows the session text and a red "Log out" button that dispatches `logOut`; it closes on an outside press. With the shared-control flag show "S-0013 · shared", the appended session text and "Revoke shared access" (dispatches `revokeSharedAccess`). With the transferred-session flag show the #5925dc avatar, drop " · shared" and show the Store's session text.
    - Set `document.title` to the long title, or "DataOps · S-0001" while the shared-control flag is set.
    - _Requirements: 8.1, 8.2, 8.3, 8.6, 8.7, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 20.9, 20.10, 20.11, 20.12, 20.13_
  - [ ] 6.5 Contract banner and the chat mount
    - Banner under the top bar on every page: hidden at $0; "Contract WV-2025-0417 has $X in assessments pending review." with a "Review" link to `#/compliance` below $4,800; solid red with the suffix " · above the 10% termination threshold" at $4,800 or more; the endgame banner text replaces it when the Store holds one.
    - `ChatMount`: an empty fixed container at the bottom right on every page and size.
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 24.1, 24.2, 24.3_
  - [ ] 6.6 Write the smoke scenario
    - `tests/smoke.spec.ts`: open with `?fresh`, check the parameter is gone from the URL with the hash kept, the Overview shows, then click every Sidebar item and check each time that its heading shows and the previous heading does not.
    - _Requirements: 7.2, 7.3, 44.7, 44.8, 44.9_
  - [ ] 6.7 Commit: "Add the hash router and the console shell"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 7. Toasts and the Notification_API
  - [ ] 7.1 Toasts
    - `src/ui/Toasts.tsx` in the portal root inside one `role="status" aria-live="polite"` list: 390 px wide, 84 px from the top and 24 px from the right, slide in 0.35 s with overshoot, category icons (red alert, amber alert, blue chat, green check), title, text, Dismiss and the one action button.
    - Keep at most three toasts (the oldest leaves), hide each after 9 s, Dismiss keeps the Notification in the list, no toast for Notifications created before a reload.
    - Action labels: "Open inbox", "View", "Open notes", "View runbook" navigate; "Undo" dispatches `undoPurge` and shows only while `purgeExists` is true.
    - `notificationApi(store).create` wraps `notify`. The Sidebar and top bar badges already read the unread count.
    - _Requirements: 16.2, 16.3, 16.4, 16.6, 22.1, 22.2, 22.3, 22.4, 22.5, 22.7, 22.8, 22.9, 41.2_
  - [ ] 7.2 Commit: "Add toasts and the notification API"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 8. Shared modal host
  - [ ] 8.1 Modal state functions and the host
    - `src/lib/state/shared-modal.ts`: `openSharedModal`, `closeSharedModal`, `isSharedModalOpen`; opening while open replaces the request; the Store field is never persisted.
    - `src/ui/SharedModal.tsx` in the portal root: white 480 px dialog with a 4 px blue top border and blurred backdrop, title, body (line breaks kept), buttons with variants; focus moves to the last button or the requested index, stays trapped, returns to the previous element on close; Escape and backdrop presses are ignored; a button press runs `onPress` and then closes unless the request was replaced; it renders above every other dialog layer; `role="dialog"`, `aria-modal="true"`, labelled by its title.
    - Export `useSharedModal()`. Haunt-engine supplies the handoff and logout content.
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7, 23.8, 42.2, 42.3_
  - [ ] 8.2 Commit: "Add the shared modal host"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 9. Visual primitives and charts
  - [ ] 9.1 Pills, chips, tags and the Result_Block
    - Status pills (ok, warn, bad, info, off, violet), monospace event chips colored by code (red DEP/EDT/DEL, amber LDA, violet IMP/HND/CAM, gray others), the session chip (violet for S-0001), the AQI tag, and `ResultBlock` in the four tints that keeps line breaks and can show one action button routed to the dispatcher.
    - Cards, page head and buttons with a 150 to 300 ms ease-out hover transition; light surfaces use ink tokens only.
    - _Requirements: 29.8, 36.4, 36.5, 39.9, 39.10, 39.11, 39.12_
  - [ ] 9.2 Bar chart
    - `src/ui/charts/BarChart.tsx` in inline SVG: y axis 0 to 70 with gridlines at 0, 20, 35, 50, 70 and bars clamped to the top, AQI bands at 7% opacity, bars in the AQI color, a trend line, a red dashed line labeled "NAAQS 35", bars growing in over 0.7 s staggered 18 ms per hour, violet hatch for S7-channel hours, gray hatch for held hours, a dashed red outline at the old height with the tooltip "purged" for purged hours; no animation under reduced motion.
    - _Requirements: 31.1, 31.2, 31.3, 31.4, 31.5, 31.6, 31.10, 31.11_
  - [ ] 9.3 Radial chart, heatmap, gauge and sparkline
    - Radial 24-hour chart with dashed rings at 35 (red) and 55.4, labels 00, 06, 12, 18 and a #0b1220 center with the white mean and "µg/m³ · 24 h"; heatmap of 7 stations by 24 hours in AQI colors with empty cells for no value; the compliance gauge (total against $4,800, green at $0, amber above, red at $4,800 or more); a sparkline in cyan or gray.
    - All five read the Effective_Series or the ledger and share the one AQI palette.
    - _Requirements: 31.1, 31.7, 31.8, 31.9, 31.10, 30.6_
  - [ ] 9.4 Commit: "Add the shared UI primitives and charts"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 10. Live map
  - [ ] 10.1 Leaflet map component
    - `src/ui/map/LiveMap.tsx` (client only, loaded with `ssr: false`): center 36.695, -119.782, zoom 12, scroll-wheel zoom off, Esri World Dark Gray Base plus Reference at 70% opacity, one `divIcon` marker per station, glowing orbs for S1 to S6 in the AQI color of the live value with a 2.4 s pulsing ring and the label "S1 · 31", S6 labeled "S6 · under review" while the parent-inquiry flag is set, S7 as a dashed gray ring "S7 · offline".
    - 140 drifting particles on a canvas (static under reduced motion), HUD chips "Live PM2.5 · 11/29" and "Wind NW 6 mph", the legend (Good, Moderate, USG, Unhealthy), updates when live values change, markers and chips stay when tiles fail, heights 420 px on Overview, 340 px on Stations, 260 px at 820 px or less.
    - _Requirements: 2.6, 28.1, 28.2, 28.3, 28.4, 28.5, 28.6, 28.7, 28.8, 28.9, 28.10, 28.11, 28.12, 28.13, 28.14_
  - [ ] 10.2 Commit: "Add the live network map"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 11. Overview page
  - [ ] 11.1 Overview page
    - Head "Network overview", subtitle and the "Open runbook" button; four KPI tiles (11.5 px uppercase label, 24 px weight-800 value, blurred glow): Network PM2.5 with category and AQI glow, Daily alert · S6 ("Published", "In progress" at two or more steps, "Not started") with "Runbook N of 9 steps", Open inquiries with the count or "Inbox clear", Contract with the total or "Good standing", sub-line "Threshold $4,800" and a green, amber or red glow.
    - Hero row: the map card "Live network" (420 px) and the card "S6 · 24-hour profile" with the radial chart, the category pill and the legend "Via S7 channel", "Purged", "On hold". Then "Today's task" (steps 1 to 5 with "Done" or "To do", percentage, progress bar, link) and "Sessions" with the three rows, plus " · control shared with S-0001" while shared.
    - Completing the visit marks runbook step 1. At widths below 1240 px the KPI grid has two columns and the hero row stacks.
    - _Requirements: 25.1, 25.2, 25.3, 25.4, 25.5, 25.6, 25.7, 25.8, 25.9, 25.10, 25.11, 25.12, 26.9, 11.4, 43.6_
  - [ ] 11.2 Write the Overview and map scenarios
    - `tests/overview.spec.ts`: KPI values and sub-lines at the initial state, the Sessions rows, the live map labels ("S1 · 31" to "S6 · 38", "S7 · offline"), the HUD chips and legend, and that markers and chips remain when tile requests are aborted.
    - _Requirements: 25.3, 25.4, 25.6, 25.7, 25.10, 28.4, 28.6, 28.8, 28.9, 28.11, 44.9_
  - [ ] 11.3 Commit: "Add the overview page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 12. Runbook page
  - [ ] 12.1 Runbook page
    - Head and subtitle, the intro text, the highlighted "Complete the steps in order..." box, "N of 9 complete" with the percentage over an 8 px cyan-to-blue bar, the nine steps on a vertical connector with 32 px circles (completed in green with a check, the first incomplete in blue with a ring), the "Open" buttons on steps 1, 2, 3, 4, 6, 7 and 8 only, the step 9 text "Completed by service session S-0001 · 03/14/2019 03:00" when the Store holds the S-0001 mark (not counted), and the Reference card.
    - _Requirements: 26.1, 26.2, 26.3, 26.4, 26.5, 26.6, 26.7, 26.8, 26.15_
  - [ ] 12.2 Write the Runbook scenarios
    - `tests/runbook.spec.ts`: exact step texts and intro, the "Open" buttons on the right steps, progress after visiting Overview, Inbox, Stations and Compliance (steps 1, 2, 3, 8 become done and the count follows), and the first incomplete step marked as current.
    - _Requirements: 26.5, 26.6, 26.7, 26.9, 44.9_
  - [ ] 12.3 Commit: "Add the runbook page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 13. Stations page
  - [ ] 13.1 Stations page with the Camera_Slot containers
    - Head and subtitle, the card "Site camera · S6" (sub "CAM-S6-01 · Central Ave") with two tiles: the reference tile (image `public/cam/ref_day.gif`, caption "Reference frame", stamp "11/27 14:02", an empty image area without error when the file is missing) and the empty live container `#camera-live-slot`; the empty `#camera-below-slot` under the tiles.
    - The "Live network" card with the 340 px map; the station table (headers, code, "Calwa · Calwa Park" style label, installed date, status pill, 11/28 sparkline in cyan or gray for S7, live value as an AQI tag) with "Decommissioned · 03/14/2019 03:00" for S7, "Under review" for S6 while the parent-inquiry flag is set, and Station_Override text in red where it defines red. Visiting marks runbook step 3. The page imports nothing from `src/lib/camera`.
    - _Requirements: 27.1, 27.2, 27.3, 27.4, 27.5, 27.6, 27.7, 27.8, 27.9, 27.10, 27.11, 27.12, 27.13, 27.14, 27.15, 26.9, 14.4_
  - [ ] 13.2 Write the Stations scenarios
    - `tests/stations.spec.ts`: table headers and rows, statuses, S6 live value 38 and no value for S7, the two empty slot containers present, no error when the reference image is missing.
    - _Requirements: 27.3, 27.5, 27.6, 27.8, 27.10, 27.12, 44.9_
  - [ ] 13.3 Commit: "Add the stations page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 14. Data review page
  - [ ] 14.1 Controls and the three Base_Handlers
    - Head and subtitle, the "Series" card with the labeled day select (11/22 to 11/28, default 11/28), the labeled station select (S1 to S7 and "All stations", default S6) and the buttons "Show readings", "Validate series", "Export CSV".
    - Register EventSpec and Base_Handler for `showReadings` (QRY, station field "S6 11/28" or "* 11/28", empty value, shows charts and table), `validateSeries` (VAL, Validator report in a Result_Block, charts and table; "Select one station to validate." and no Event for "All stations"; completes step 4 for S6 11/28) and `exportCsv` (EXP, "Export EV-… ready · 7 columns, 24 rows (11/28)." with no download).
    - Result blocks in the order Validator report, purge result, export result, with an optional action button routed to the dispatcher; charts appear only after a result marks them.
    - _Requirements: 29.1, 29.2, 29.3, 29.4, 29.5, 29.6, 29.7, 29.8, 29.10, 29.11, 26.10, 18.6_
  - [ ] 14.2 Charts, table and heatmap on the page
    - One station: the bar chart card "<station> · Sat 11/28/2026" (sub "Hourly PM2.5 (µg/m³)"), the radial card "24-hour profile" and the "Hourly readings" table with hour, AQI tag ("—" when empty) and a Status column ("On hold" info, "Purged" bad, "S7 channel" violet). All stations: the heatmap card "All stations · Sat 11/28/2026" (sub "Hourly PM2.5 colored by AQI") and nothing else. All charts read the Effective_Series and re-render when the overlay changes; each chart change has a text twin.
    - _Requirements: 30.1, 30.2, 30.3, 30.4, 30.5, 30.6, 30.7, 43.6_
  - [ ] 14.3 Write the validator scenarios
    - `tests/data-validator.spec.ts`: on the Data review page check the exact report lines for S6 11/28 (valid line, mean line 44.7 with category, repeated-value flag 03:00 to 05:00, the S7-channel source line), the S7 series (not-valid line with no mean line), a series with a run of three or more equal values, and a series with a value above 1.8 times the median, plus "Select one station to validate." with no new Event and the QRY and EXP result texts.
    - _Requirements: 10.6, 10.7, 10.8, 10.9, 10.10, 10.12, 10.14, 29.3, 29.5, 29.6, 44.1_
  - [ ] 14.4 Write the validator and table agreement scenario (Property 6)
    - For every station and day of the Readings_Data, validate, then compute from the page's own "Hourly readings" table the count of hours with data, the daily mean rounded to one decimal (integer-hundredths half-up) and the spike hours (median of an even count as the mean of the two middle values, validity at 18 hours) and check they equal the report. Cases the page cannot reach are covered by neighboring cases; no injection.
    - **Property 6: Validator and table agreement**
    - _Requirements: 44.10, 44.12, 10.2, 10.4, 10.11_
  - [ ] 14.5 Commit: "Add the data review page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 15. Notes page
  - [ ] 15.1 Notes page and the Save note handler
    - Head and subtitle, the "Saved notes" card with the count and the notes ("Your note" for S-0013, "Note" plus the owner otherwise; initial S-0012 note with its meta and text), the "New note" card with the labeled textarea (placeholder "Write your conclusions") and "Save note".
    - Empty text does nothing. Register EventSpec (NOT, empty station) and Base_Handler for `saveNote`: store the text unchanged as the S-0013 note with the meta "today · HH:MM · EV-…", replace an earlier S-0013 note, show "Note EV-… saved." in a Result_Block, create the "Note saved" ok Notification "Note EV-… saved to the analyst notes." and complete step 6.
    - _Requirements: 32.1, 32.2, 32.3, 32.4, 32.5, 32.6, 32.7, 32.8, 32.9, 26.11, 18.6_
  - [ ] 15.2 Write the Notes, toast and persistence scenarios
    - `tests/notes.spec.ts`: the initial note, saving a note (result text, notification text, runbook step 6), the replacement rule, empty save does nothing.
    - Toasts: after more than three saves only three toasts show with the oldest removed, a toast hides after 9 s on the controlled clock, Dismiss hides it while the Notifications page keeps it, the Sidebar and top bar badges count, a reload shows no toast for earlier notifications, and the toast sits in a live region.
    - Persistence: save, reload and see the note; open with `?fresh` and see the initial state with the hash kept.
    - _Requirements: 6.4, 7.1, 7.2, 7.4, 16.6, 22.3, 22.4, 22.5, 22.8, 22.9, 32.7, 32.8, 32.9, 44.9_
  - [ ] 15.3 Commit: "Add the notes page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 16. Alerts page
  - [ ] 16.1 Alerts page and the Publish alert handler
    - Head and subtitle; the labeled station select (S1 to S6 as "S6 · <neighborhood · site>"), the labeled "Release code" field (placeholder "if required") and "Publish alert"; the phone-style Preview card (sub "<station> · 11/28", the daily mean in large type with category and "24-h PM2.5 · µg/m³", "Not enough data" for a not-valid series, the orange-flag line above 35.4, otherwise "No flag.").
    - Register EventSpec (PUB) and Base_Handler for `publishAlert` with the station and the trimmed, upper-cased release code: complete step 7, mark the alert published, show the Result_Block with the sentence of the requirement (the "—" form for a not-valid series) followed by "A sent alert cannot be recalled.", and create the "Alert published" Notification (ok).
    - _Requirements: 33.1, 33.2, 33.3, 33.4, 33.5, 33.6, 33.7, 33.8, 33.9, 33.10, 33.12, 26.12, 18.6_
  - [ ] 16.2 Write the Alerts and AQI breakpoint scenarios (Property 7)
    - `tests/alerts-aqi.spec.ts`: the Preview category and flag for every station of 11/28, and the AQI category text and color on both sides of 35.4 and 35.5 and of 55.3 and 55.5 in the hourly table tags, the bar chart bars and the heatmap cells; publish S6 and check the result text, the notification and runbook step 7.
    - **Property 7: AQI category and color consistency**
    - _Requirements: 9.3, 9.4, 9.8, 33.4, 33.6, 33.9, 33.10, 44.2_
  - [ ] 16.3 Commit: "Add the alerts page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 17. Inbox page
  - [ ] 17.1 Inbox page and the reply handler
    - Head and subtitle; one card per ticket, newest first, titled "#2033 · Lupe Ortiz" style with role and an "Open" or "Closed" pill, message bubbles with sender and time, "<name> is typing…" while set, and for open tickets a labeled reply box (placeholder "Reply by SMS") with "Send". Seed ticket #2033 is closed.
    - Register EventSpec (SMS with the ticket reference) and Base_Handler for `replyToInquiry`: add the message signed "Network (S-0013)" and show "Reply not delivered (EV-…). Outgoing texts are on hold while S6 11/28 is under integrity review."; empty text does nothing. Visiting marks step 2. The open ticket count feeds the Sidebar badge and the Overview tile.
    - _Requirements: 34.1, 34.2, 34.3, 34.4, 34.5, 34.6, 34.7, 34.8, 34.9, 26.9, 18.6_
  - [ ] 17.2 Write the Inbox scenarios
    - `tests/inbox.spec.ts`: the closed ticket #2033 and its message, no reply box on it, no badge at the initial state, and runbook step 2 after the visit. The reply path is covered by haunt-engine's scenarios once ticket #2041 exists, because no open ticket is reachable here without injection.
    - _Requirements: 34.2, 34.5, 34.6, 34.9, 44.12_
  - [ ] 17.3 Commit: "Add the inbox page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 18. Compliance page
  - [ ] 18.1 Compliance page
    - Head and subtitle "Contract WV-2025-0417 · Data analyst services · $48,000"; the card "Assessments against the threshold" (gauge, total in large type, "of $4,800 termination threshold", the status pill "In good standing", "Assessments pending review" or "Termination for default may be initiated", and the open incidents list); "Sent notifications" (each mail with subject, sender line, "Delivered" and "Opened" pills and body, or "None."); "Assessments on this contract" (columns Event, Item, Description, Amount, Ref., or "No assessments."); the Schedule B card with the five rows and the footer; "Earlier sessions with assessments" only while the Store holds rows.
    - Visiting marks step 8. The total equals the sum of the table.
    - _Requirements: 35.1, 35.2, 35.3, 35.4, 35.5, 35.6, 35.7, 35.8, 35.9, 35.10, 35.11, 17.5, 17.6, 12.2_
  - [ ] 18.2 Write the money and Compliance scenarios
    - `tests/compliance.spec.ts`: "$48,000" in the subtitle, "$4,800" in the gauge text and in the Contract tile, "Good standing" at $0 with the Contract_Banner hidden, "No assessments." and "None.", the five Schedule B amounts "$750", "$5,000", "$1,500", "$10,000" and "$500" and the footer, and runbook step 8 after the visit.
    - _Requirements: 12.1, 12.2, 21.1, 25.7, 35.2, 35.5, 35.6, 35.8, 35.9, 44.3_
  - [ ] 18.3 Commit: "Add the compliance page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 19. Activity log page
  - [ ] 19.1 Activity log page
    - Head and subtitle from the Store (default string with N counting S-0013 events), the timeline of all Events newest first with the code chip, ID and time, session chip, station and value, reference and the optional violet `via` line, and the legend. The initial state shows EV-004812 with its IMP chip and S-0001 chip. Two timeline columns at 820 px or less.
    - _Requirements: 36.1, 36.2, 36.3, 36.4, 36.5, 36.6, 36.7, 36.8_
  - [ ] 19.2 Write the Activity log scenarios
    - `tests/activity.spec.ts`: the initial row and subtitle, the legend text, and that QRY, VAL, EXP and NOT rows appear under S-0013 after the matching actions, newest first, with the count in the subtitle rising by one per action and no row for navigation or dismissing a toast.
    - _Requirements: 15.3, 18.8, 36.1, 36.2, 36.3, 36.6, 44.9_
  - [ ] 19.3 Commit: "Add the activity log page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 20. Notifications page
  - [ ] 20.1 Notifications page
    - Head and subtitle, each Notification newest first with icon, title, time (own stamp when present) and text, "You're all caught up." when empty, and every Notification marked read on open.
    - _Requirements: 37.1, 37.2, 37.3, 37.4, 37.5, 16.5_
  - [ ] 20.2 Write the Notifications scenarios
    - `tests/notifications.spec.ts`: empty state text, a note save adds an entry with its title and text and a badge, opening the page clears the badges.
    - _Requirements: 16.5, 16.6, 37.2, 37.4, 37.5, 44.9_
  - [ ] 20.3 Commit: "Add the notifications page"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 21. Signed out page and the Log out handler
  - [ ] 21.1 Signed out page and Base_Handler for Log out
    - Register EventSpec (LGO) and Base_Handler for `logOut`: set the signed-out flag with "Session S-0013 logged out (EV-…).", complete step 9 and navigate to `#/signed-out`.
    - The Signed out page shows the head "Session S-0013", "Signed out" and the result text in a Result_Block when the flag is set; the Router renders Overview when the page is opened without the flag. Haunt-engine later replaces the endgame behavior through its own interceptor.
    - _Requirements: 38.1, 38.2, 38.4, 26.13, 20.8, 18.6_
  - [ ] 21.2 Write the Signed out scenarios
    - `tests/signed-out.spec.ts`: Log out from the session menu shows the page with the result text and an LGO row, runbook step 9 done; opening `#/signed-out` on a fresh state shows the Overview.
    - _Requirements: 20.7, 20.8, 38.1, 38.2, 38.4, 44.9_
  - [ ] 21.3 Commit: "Add the signed out page and the log out handler"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 22. Checkpoint: pages complete
  - Run `npm.cmd test` and `npm.cmd run build` with output redirected to `.tmp/checkpoint-pages-test.txt` and `.tmp/checkpoint-pages-build.txt`, read both files, fix any failure, and ask the user only if a requirement cannot be met.
  - _Requirements: 1.5, 3.3_

- [ ] 23. Responsive layout and reduced motion
  - [ ] 23.1 Breakpoints and motion rules
    - At widths below 1240 px: two-column KPI grid and a stacked hero row. At 820 px or less: the Sidebar becomes a wrapping top nav without the "Workspace" label and footer, every grid has one column, the Activity timeline has two columns, every map is 260 px tall and Toasts sit in the page flow under the banner until dismissed.
    - Pulse live dots every 2 s. Under reduced motion remove UI transitions and animations (bars full height, particles static, no page fade), leaving video playback to later specs.
    - _Requirements: 22.6, 25.12, 28.12, 28.14, 36.8, 40.1, 40.2, 40.3, 40.4, 40.5, 41.1, 41.2, 41.3, 41.4_
  - [ ] 23.2 Write the responsive and reduced motion scenarios
    - `tests/responsive.spec.ts`: at 800 px wide the nav has no "Workspace" label or footer, a toast sits in the flow and stays until dismissed, and every map is 260 px tall; at 1100 px the KPI grid has two columns; with reduced motion emulated the bars show at full height.
    - _Requirements: 22.6, 28.14, 31.11, 40.1, 40.2, 40.4, 40.5, 41.4, 44.9_
  - [ ] 23.3 Commit: "Add responsive layout and reduced motion"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 24. Accessibility and copy review
  - [ ] 24.1 Accessibility pass
    - Every form control and button has an accessible name (labels or `aria-label`), every Sidebar item, button and field is keyboard operable with a visible focus indicator, dialogs are modal with an accessible label and focus moves into them, and new Toasts are announced through the live region.
    - _Requirements: 42.1, 42.2, 42.3, 42.4, 42.5, 42.6_
  - [ ] 24.2 Copy review
    - Search `src/` for exclamation marks in UI strings, for the word "ZOMBIE" in any letter case in rendered text, titles and attributes, for system, administrator or vendor messages, for text that tells the visitor to hide something or act outside the page, and for any acronym of the network name. Fix every hit.
    - _Requirements: 43.1, 43.2, 43.3, 43.4, 43.5, 43.7_
  - [ ] 24.3 Write the accessibility scenarios
    - `tests/accessibility.spec.ts`: on every page every button and form control has an accessible name; a Toast created by saving a note appears inside the live region; no `dialog` markup exists while nothing is open. The focus-into-dialog case needs a dialog that only haunt-engine opens, so it is covered there; no test-only hook is added here.
    - _Requirements: 13.6, 22.8, 42.1, 42.4, 44.11, 44.12_
  - [ ] 24.4 Commit: "Add accessibility checks and review the copy"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 25. Property scenarios driven by random visitor actions
  - [ ] 25.1 Shared action model for the properties
    - `tests/helpers/actions.ts`: a fast-check model of visitor actions (navigate to any page, open and close the session menu, choose a day and station and press Show readings, Validate series or Export CSV, save a note with random text, publish an alert for a random station, dismiss a toast, advance the controlled clock by a random amount, Log out) plus the per-page markers (unique heading and card titles) used to tell pages apart. Every run starts with `?fresh` and a controlled clock.
    - _Requirements: 4.1, 44.4, 44.9_
  - [ ] 25.2 Write the single-page and forbidden-word properties
    - `tests/properties-shell.spec.ts`: after every step the DOM holds the markers of the current page and none of the other pages (**Property 1: Single current Page**), and no visible text, tab title or element attribute contains "ZOMBIE" in any letter case (**Property 2: No forbidden word**; scan text nodes of rendered elements and attributes, skipping `script` and `style`).
    - _Requirements: 13.4, 13.5, 43.5, 43.7, 44.4, 44.5_
  - [ ] 25.3 Write the ledger, event and money properties
    - `tests/properties-ledger.spec.ts`: after every step the Compliance total equals the sum of the Assessments table and every table row has a matching LDA row under S-0013 in the Activity log (**Property 3: Assessment ledger integrity**, written generically so it keeps holding when haunt-engine adds assessments); Event IDs in the Activity log are unique, in the "EV-" plus six digits format and strictly increasing in write order (**Property 5: Event ID uniqueness and order**); each dispatched action adds exactly one S-0013 Event and navigation, popovers and toast dismissal add none (**Property 8: One Event per dispatch**); every money amount shown parses back to its integer value (**Property 4: Money format round trip**, over the amounts reachable through the page, as design decision 7 states).
    - _Requirements: 12.3, 15.6, 17.6, 17.7, 18.4, 18.8, 44.6, 44.12_
  - [ ] 25.4 Write the typed-input property
    - `tests/properties-typing.spec.ts`: while text is typed in the Notes textarea, random clock advances and shell updates leave the field value unchanged until blur (**Property 9: Typed input survives a Store update**). Wider Store-change coverage comes with haunt-engine's timers.
    - _Requirements: 14.1, 14.2, 14.3_
  - [ ] 25.5 Commit: "Add property scenarios for the console foundation"
    - _Requirements: 5.4, 5.6, 5.7_

- [ ] 26. Final checkpoint
  - [ ] 26.1 Run the full test suite and the production build
    - Run `npm.cmd test` and `npm.cmd run build` with output redirected to `.tmp/final-test.txt` and `.tmp/final-build.txt`, wait, read both, and fix every failure (rerun only after a change).
    - Confirm `npm.cmd run dev` serves the console from one server and that only the scripts `dev`, `build`, `start` and `test` exist.
    - _Requirements: 1.5, 3.1, 3.2, 3.3, 3.4_
  - [ ] 26.2 Check the repository state
    - Check `git status` and the commit log: every commit is one logical change by Cindel Vega, no trailers, no environment file other than `.env.example` tracked, `.tmp/` and test output ignored.
    - Commit any remaining change with a short imperative subject, staging specific paths.
    - _Requirements: 5.4, 5.5, 5.6, 5.7_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["1.5"] },
    { "id": 5, "tasks": ["1.6"] },
    { "id": 6, "tasks": ["1.7"] },
    { "id": 7, "tasks": ["1.8"] },
    { "id": 8, "tasks": ["2.1"] },
    { "id": 9, "tasks": ["2.2"] },
    { "id": 10, "tasks": ["2.3"] },
    { "id": 11, "tasks": ["2.4"] },
    { "id": 12, "tasks": ["2.5"] },
    { "id": 13, "tasks": ["3.1"] },
    { "id": 14, "tasks": ["3.2"] },
    { "id": 15, "tasks": ["3.3"] },
    { "id": 16, "tasks": ["4.1"] },
    { "id": 17, "tasks": ["4.2"] },
    { "id": 18, "tasks": ["4.3"] },
    { "id": 19, "tasks": ["4.4"] },
    { "id": 20, "tasks": ["4.5"] },
    { "id": 21, "tasks": ["5.1"] },
    { "id": 22, "tasks": ["5.2"] },
    { "id": 23, "tasks": ["5.3"] },
    { "id": 24, "tasks": ["6.1"] },
    { "id": 25, "tasks": ["6.2"] },
    { "id": 26, "tasks": ["6.3"] },
    { "id": 27, "tasks": ["6.4"] },
    { "id": 28, "tasks": ["6.5"] },
    { "id": 29, "tasks": ["6.6"] },
    { "id": 30, "tasks": ["6.7"] },
    { "id": 31, "tasks": ["7.1"] },
    { "id": 32, "tasks": ["7.2"] },
    { "id": 33, "tasks": ["8.1"] },
    { "id": 34, "tasks": ["8.2"] },
    { "id": 35, "tasks": ["9.1"] },
    { "id": 36, "tasks": ["9.2"] },
    { "id": 37, "tasks": ["9.3"] },
    { "id": 38, "tasks": ["9.4"] },
    { "id": 39, "tasks": ["10.1"] },
    { "id": 40, "tasks": ["10.2"] },
    { "id": 41, "tasks": ["11.1"] },
    { "id": 42, "tasks": ["11.2"] },
    { "id": 43, "tasks": ["11.3"] },
    { "id": 44, "tasks": ["12.1"] },
    { "id": 45, "tasks": ["12.2"] },
    { "id": 46, "tasks": ["12.3"] },
    { "id": 47, "tasks": ["13.1"] },
    { "id": 48, "tasks": ["13.2"] },
    { "id": 49, "tasks": ["13.3"] },
    { "id": 50, "tasks": ["14.1"] },
    { "id": 51, "tasks": ["14.2"] },
    { "id": 52, "tasks": ["14.3"] },
    { "id": 53, "tasks": ["14.4"] },
    { "id": 54, "tasks": ["14.5"] },
    { "id": 55, "tasks": ["15.1"] },
    { "id": 56, "tasks": ["15.2"] },
    { "id": 57, "tasks": ["15.3"] },
    { "id": 58, "tasks": ["16.1"] },
    { "id": 59, "tasks": ["16.2"] },
    { "id": 60, "tasks": ["16.3"] },
    { "id": 61, "tasks": ["17.1"] },
    { "id": 62, "tasks": ["17.2"] },
    { "id": 63, "tasks": ["17.3"] },
    { "id": 64, "tasks": ["18.1"] },
    { "id": 65, "tasks": ["18.2"] },
    { "id": 66, "tasks": ["18.3"] },
    { "id": 67, "tasks": ["19.1"] },
    { "id": 68, "tasks": ["19.2"] },
    { "id": 69, "tasks": ["19.3"] },
    { "id": 70, "tasks": ["20.1"] },
    { "id": 71, "tasks": ["20.2"] },
    { "id": 72, "tasks": ["20.3"] },
    { "id": 73, "tasks": ["21.1"] },
    { "id": 74, "tasks": ["21.2"] },
    { "id": 75, "tasks": ["21.3"] },
    { "id": 76, "tasks": ["22"] },
    { "id": 77, "tasks": ["23.1"] },
    { "id": 78, "tasks": ["23.2"] },
    { "id": 79, "tasks": ["23.3"] },
    { "id": 80, "tasks": ["24.1"] },
    { "id": 81, "tasks": ["24.2"] },
    { "id": 82, "tasks": ["24.3"] },
    { "id": 83, "tasks": ["24.4"] },
    { "id": 84, "tasks": ["25.1"] },
    { "id": 85, "tasks": ["25.2"] },
    { "id": 86, "tasks": ["25.3"] },
    { "id": 87, "tasks": ["25.4"] },
    { "id": 88, "tasks": ["25.5"] },
    { "id": 89, "tasks": ["26.1"] },
    { "id": 90, "tasks": ["26.2"] }
  ]
}
```n