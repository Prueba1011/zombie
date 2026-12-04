---
inclusion: fileMatch
fileMatchPattern: ["src/lib/camera/**", "src/story/camera/**", "tools/camera-mcp/**", "camera-media.config.json", "public/cam/**", "assets/cam-src/**", "assets/prompts/camera-frames.md", "tests/camera/**", "tests/camera-*.spec.ts"]
---

# The S6 site camera

The full specification is BRIEF.md section 7 (feed, clips, stages, analytics, alert) and section 14 (camera MCP server). The specs are `.kiro/specs/site-camera/` and `.kiro/specs/camera-media-pipeline/`. These rules apply whenever you touch camera code, media or tests.

## Media

- Frames, clips, `ref_day.gif` and `manifest.json` come from the camera MCP server (`generate_frames`, `build_clips`) or `npm run frames` / `npm run clips`. Never edit them by hand.
- Project values (OSD texts, frozen stamp `2019-03-14 03:00:00`, mode labels, zoom target (633, 372), frame list, frame-to-clip table, clip sequences) live in `camera-media.config.json`. The server stays project-agnostic.
- After regenerating a frame, rebuild every clip that frame feeds (the table in BRIEF section 7) and check that `list_media` reports no stale clip.
- After each frame batch, open every frame and check it against the acceptance list in `assets/prompts/camera-frames.md`. Regenerate failures before building clips.
- `color_6` gets the red boost before the finish so the blood stays red after encoding. In the zoomed clips the sensor box and "S7" must stay readable.
- Clip URLs carry `?v=<hash>` from the manifest. Intro safety timers use the manifest `durationMs` plus 1.5 s.

## Feed behavior

- Stages only go up. A new stage replaces any intro still playing. Going from stage 2 to 3 plays no new intro.
- One persistent `<video muted playsinline preload="auto">` per clip, created at startup and moved into place on each render, so a re-render never restarts a clip.
- Stage 5 waits until Luis has gone silent, except for the 90 s cap after the sequence starts.
- Every visual event has a text twin: the analytics line, the notification, the alert text, the result block. Analytics lines and camera notifications are stamped 03:00.
- The camera alert opens at stage 4 over any page, sits below the shared modal, updates in place at stage 5 and reopens then even if acknowledged.

## Copy

- Every line of camera copy comes from `src/story/camera/`, copied exactly from BRIEF section 7.
- No visible text, title or attribute contains the word "ZOMBIE". No exclamation marks.

## Tests

- Camera tests drive the console in a real browser (Edge, then Chrome, since the bundled Chromium cannot play H.264) or call the MCP tools as a client would. They do not import camera modules.
