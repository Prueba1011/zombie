# Bugfix: the Stations tile kept the previous clip while the camera alert showed the video

Found in the fix rounds of the browser suite, on 4 December 2026, after the camera slot fix (`.kiro/specs/camera-slot-mount/`). Fixed in commit `36b41c3` ("Release the camera clip when its container stops showing it") at 01:28.

## Current behavior (before the fix)

- The live tile and the camera alert both call `useActiveClipMount`. The tile enables it while the alert is closed, the alert while it is open. `mountClipInto` moves the active clip's video into the enabled container and removes other clips from that same container only.
- WHEN camera stage 4 opened the alert in the same render that changed the active clip (the `night_4` hold gives way to the `in_4` intro) THEN the alert received `in_4`, but the tile, now disabled, returned early and kept the `night_4` video.
- The document then held two camera videos: the live one in the alert and a stale one in the tile, behind the "Live view open in camera alert" text. An agent reading the page found two videos, and the tile kept playing a clip from an earlier stage.
- The same early return left a video in a container whenever the active clip became none.

## Expected behavior

- WHEN a container stops being the one that shows the video (its mount is disabled, or there is no active clip) THEN the system SHALL take every clip video out of that container.
- WHILE the camera alert is open THE system SHALL keep exactly one camera video in the document, inside the alert, and the tile SHALL show "Live view open in camera alert".
- WHEN the alert closes (Acknowledge or Open Stations) THEN the system SHALL move the one video back into the Stations tile.

## Unchanged behavior

- WHEN the video moves between the tile and the alert THEN the system SHALL CONTINUE TO move the same element in the same task, so playback goes on without restarting the clip.
- WHEN a container unmounts THEN the system SHALL CONTINUE TO take its video out of the document with it.
- WHEN the alert is closed THEN the system SHALL CONTINUE TO keep one persistent video element per clip, mounted only in the tile on Stations.

## Cause

`useActiveClipMount` treated "not enabled" as "nothing to do". A disabled container was never cleaned, and `mountClipInto` only cleans the container it mounts into. So a clip left behind in the tile stayed there whenever the tile lost the video in the same render that the active clip changed.

## Fix

`src/lib/camera/useActiveClipMount.ts`: when the container is not enabled or there is no active clip, the hook calls `releaseClipsFrom(container)` before returning. Only the enabled container mounts the active clip.

## Test

`tests/camera-alert-and-repress.spec.ts`, scenario "one video is in the document, in the tile or in the alert, and it goes back to the tile": Stations shows one video in the tile; Inlet clear and 5 s bring the alert with one video inside it and the tile's "Live view open in camera alert"; Acknowledge leaves one video, back in the tile.

It failed in the rerun right after the slot fix (4 December 2026, 00:27), once the tile mounted reliably and the alert could open over it. With this change in place it passed in the fourth fix round (00:36 to 00:57, 4 workers).
