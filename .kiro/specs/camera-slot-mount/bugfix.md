# Bugfix: the S6 camera did not mount on some Stations visits

Found in the first full run of the browser suite, on 3 December 2026 at 23:57, after all five specs were implemented. Fixed in commit `5ead8b3` ("Wait for the Stations slots before mounting the camera") on 4 December 2026 at 00:26.

## Current behavior (before the fix)

- `CameraSlotsHost` is rendered by the console shell, and the Stations Page renders two empty containers for it (`camera-live-slot` and `camera-below-slot`).
- WHEN the shell's layout effect ran before the Stations Page had committed those containers THEN the host found no slots, set them to none, and never looked again for that visit.
- On those visits:
  - the live tile, the video analytics list and the visual check were missing from Stations;
  - `firstVisit()` never ran, so the feed did not start and nothing that waits on the first Stations visit followed;
  - when the camera alert closed, the shared video had no tile to go back to.
- In the suite, the scenarios that open Stations and then wait for the tile timed out, among them all of `tests/camera-after-transfer.spec.ts` and most of `tests/camera-alert-and-repress.spec.ts`.

## Expected behavior

- WHEN the visitor opens Stations THEN the system SHALL mount the live tile in `camera-live-slot` and the analytics list and visual check in `camera-below-slot`, whether the containers exist before or after the host's layout effect.
- WHEN the camera is mounted on the first Stations visit THEN the system SHALL start the feed at stage 0 with its intro (BRIEF.md section 7, "Progress").
- WHEN the camera alert closes THEN the system SHALL move the one shared video back into the Stations tile.

## Unchanged behavior

- WHEN the route is not Stations THEN the system SHALL CONTINUE TO render no camera tile, analytics list or visual check, so the DOM holds only the current page (BRIEF.md section 10, rule 1).
- WHEN the tile re-renders THEN the system SHALL CONTINUE TO move the existing video element into place without restarting the clip.
- WHEN Stations is visited again THEN the system SHALL CONTINUE TO keep the current stage and show its hold clip.

## Cause

The host read both containers once, inside a layout effect keyed on the route. The comment above it assumed the Stations Page had always committed its containers by then. That holds when the page renders before the host in the same commit, but not when the shell commits the host first. A miss left `nodes` empty for the whole visit, because the effect only ran again on the next route change.

## Fix

`src/ui/CameraSlotsHost.tsx`: on Stations, the host first looks for both containers. When either is missing, it watches the document with a `MutationObserver` (child list, subtree) until both exist, then mounts and disconnects. The observer is disconnected on cleanup and when the route leaves Stations.

## Test

Behavior tests in the browser, through the console only:
- `tests/camera-after-transfer.spec.ts` (3 scenarios);
- `tests/camera-alert-and-repress.spec.ts` (8 scenarios, including "one video is in the document, in the tile or in the alert, and it goes back to the tile");
- `tests/camera-first-visit.spec.ts` (6 scenarios).

In the rerun of the 26 failed scenarios right after the fix (4 December 2026, 00:27, 4 workers), 23 passed. The three that still failed were a too-broad toast dismissal in `tests/activity.spec.ts` (fixed in the test, commit `4bec3bf`), the video return in `camera-alert-and-repress.spec.ts:205` and `tests/camera-inlet-clear.spec.ts`, both still being fixed in the next rounds.
