# Design Document

## Overview

The camera media pipeline makes every media file of the S6 site camera CAM-S6-01 on the development machine: it generates the eleven 1280×720 frames in `assets/cam-src/` with Codex, builds the ten H.264 clips, the reference GIF and `public/cam/manifest.json` from them, and exposes both jobs through one MCP server (the Camera_Server) that Kiro calls and through two npm scripts (`frames`, `clips`) that run the same code from a terminal. The deployed app only serves the committed output files; it never imports anything from `tools/`.

The pipeline is a set of plain Node ES modules (`.mjs`, no build step, Node 24) under `tools/camera-mcp/`. Four ideas shape it:

1. **One job runner, three front ends.** `generate_frames` and `build_clips` are implemented once as "operations" that validate their arguments, create a Job, and run it in the background. The MCP tools return the Job_Id at once; the CLI awaits the same Job in the foreground and prints its log. A Job started from a tool and the same Job started from a script therefore write the same files (Requirement 1.5).
2. **Everything project-specific is in `camera-media.config.json`.** The code knows the five building blocks and the finish recipe; the config holds the texts, frame list, frame-to-clip table, clip sequences as ordered step lists, paths and Codex arguments (Requirement 2). The config is re-read on every tool call.
3. **Deterministic, text-twin-free media.** Every random value of a Finished_Frame comes from a PRNG seeded by the clip name and the frame number, every encode flag is fixed, and the clip files are therefore byte-identical across two builds of the same frames. That is what makes the manifest hash `v` meaningful (Requirement 25.8, 25.9).
4. **Safe file writes.** Every output is built in the system temp folder (or the scratch folder, for Codex) and replaces the old file only when it is complete, so a failed job leaves the earlier file in place (Requirement 4.9).

The brief's section 7 (recipe, blocks, clips, encoding, manifest) and section 14 (tools) are the source of every value; `assets/prompts/camera-frames.md` holds the three Batch_Prompts and the Acceptance_List. The consumer of the media is site-camera: it reads `public/cam/manifest.json` with `fetch`, requests `/cam/<clip>.mp4?v=<v>`, and arms its `camera-intro-safety` timer with `durationMs + 1.5 s` (site-camera design, "Manifest"). The pipeline therefore guarantees the ten file names, the manifest shape `{ "<clip>": { durationMs, v } }` and nothing about playback (Requirement 26).

Library facts the design relies on, checked against current documentation:

- The MCP TypeScript SDK **v1** package `@modelcontextprotocol/sdk` (the approved dependency; the newer v2 ships as separate `@modelcontextprotocol/server` and `@modelcontextprotocol/client` packages and is not approved) exposes the low-level `Server` class, `StdioServerTransport` (`server/stdio.js`), `Client` and `StdioClientTransport` (`client/stdio.js`), and the request schemas in `types.js`. A tool failure is a normal result with `isError: true`; a protocol error is a different thing ([SDK error docs](https://ts.sdk.modelcontextprotocol.io/v2/servers/errors), [SDK repository](https://github.com/modelcontextprotocol/typescript-sdk)). The design uses the low-level `Server` with plain JSON Schema for tool inputs, so no `zod` import is needed in project code (the SDK carries zod itself).
- sharp can create text images with the `text` constructor option and a `fontfile` path, composite and resize images, read raw pixel buffers, and write animated GIFs from stacked raw pages with `delay` and `loop` ([sharp input](https://sharp.pixelplumbing.com/api-constructor/), [sharp composite](https://sharp.pixelplumbing.com/api-composite/), [sharp metadata: pages, delay, loop](https://sharp.pixelplumbing.com/api-input/)).
- ffmpeg encodes a numbered PNG sequence with `-framerate 25 -i name_%05d.png` and `libx264 -crf 22 -pix_fmt yuv420p -movflags +faststart`, the same flag set used in common slideshow recipes ([example](https://superuser.com/questions/1617944/ffmpeg-slideshow-each-slide-different-duration)).
- Kiro's workspace `mcp.json` entry has `command`, `args`, `env`, `disabled` and `autoApprove`; it documents no working-directory field ([Kiro MCP configuration](https://kiro.dev/docs/mcp/configuration/)). The Registration_Entry therefore passes absolute paths and `--config` (decision 3).

Content was rephrased from those sources for compliance with licensing restrictions.

## Architecture

```mermaid
graph TD
    subgraph Clients
        KIRO["Kiro (MCP client, stdio)"]
        TERM["npm run frames / clips"]
        TESTS["tests/camera/*.spec.ts (MCP SDK client over stdio, npm scripts, ffprobe, sharp)"]
    end

    subgraph Entry ["tools/camera-mcp/"]
        SERVER["server.mjs\n(low-level MCP Server + stdio transport)"]
        CLI["cli.mjs\n(frames | clips, --config)"]
        TOOLS["lib/tools.mjs\n4 tool definitions + result shaping"]
        OPS["lib/ops.mjs\nvalidate + start generate_frames / build_clips"]
        JOBS["lib/jobs.mjs\nregistry, ids, 40-line log tail, one running job"]
        CFG["lib/config.mjs\nload, validate, resolve paths"]
        PROBE["lib/probe.mjs\ncodex / ffmpeg / ffprobe checks, spawn helpers"]
        PUB["lib/publish.mjs\ntemp file -> final path (rename, EXDEV copy)"]
    end

    KIRO --> SERVER
    TESTS --> SERVER
    TESTS --> CLI
    TERM --> CLI
    SERVER --> TOOLS --> OPS
    CLI --> OPS
    OPS --> CFG
    OPS --> PROBE
    OPS --> JOBS

    subgraph Gen ["generate_frames job"]
        PROMPT["lib/prompts.mjs\nBatch_Prompt from camera-frames.md"]
        CODEX["lib/codex.mjs\nshell spawn, stdin prompt, timeout"]
        POST["lib/frames.mjs\naccept, center-crop 16:9, 1280x720 (sharp)"]
    end
    OPS --> PROMPT --> CODEX --> POST
    CODEX -->|cwd| SCRATCH[("tools/camera-mcp/.work/")]
    SCRATCH --> POST
    POST --> PUB --> FRAMES[("assets/cam-src/*.png")]

    subgraph Build ["build_clips job"]
        SRC["lib/clips/source.mjs\nload frame, red push, 640x360, zoom crop"]
        PRNG["lib/clips/prng.mjs\nfnv1a seed + mulberry32"]
        BLOCKS["lib/clips/blocks.mjs\nhold glitch lost flash zoom -> Finished_Frame list"]
        FINISH["lib/clips/finish.mjs\ngrain, brightness, scanlines"]
        OSD["lib/clips/osd.mjs\nJetBrains Mono text layers, REC, counter"]
        ENC["lib/clips/encode.mjs\nOutput_Frame PNGs, ffmpeg, ffprobe"]
        GIF["lib/clips/gif.mjs\nref_day.gif (sharp)"]
        MAN["lib/clips/manifest.mjs\nmerge + v hash"]
    end
    OPS --> BLOCKS
    FRAMES --> SRC --> BLOCKS
    PRNG --> FINISH
    BLOCKS --> FINISH --> OSD --> ENC
    FONTS[("assets/fonts/*.ttf")] --> OSD
    SRC --> GIF
    OSD --> GIF
    ENC -->|"system temp folder, removed at job end"| TMP[("os.tmpdir()/camera-clips-*")]
    ENC --> PUB --> CLIPS[("public/cam/*.mp4, ref_day.gif")]
    ENC --> MAN --> PUB --> MANIFEST[("public/cam/manifest.json")]
    MANIFEST -.read by.-> APP["site-camera (fetch /cam/manifest.json)"]
    CLIPS -.served as is.-> APP
```

Clip build for one clip, in order: sequence steps (config) → Finished_Frame list with display times (blocks) → per Finished_Frame: base image, grain, brightness, scanlines, OSD (finish, osd) → PNG files, one per Output_Frame → ffmpeg → ffprobe → publish → hash → manifest entry → next clip.

## Components and Interfaces

### Folder layout

```
camera-media.config.json            # Media_Config at the Project_Root (committed)
tools/camera-mcp/
  server.mjs                        # entry file named by the Registration_Entry
  cli.mjs                           # entry for npm run frames / clips
  .work/                            # Scratch_Folder, git-ignored (already in .gitignore)
  lib/
    config.mjs  jobs.mjs  tools.mjs  ops.mjs  probe.mjs  publish.mjs
    prompts.mjs  codex.mjs  frames.mjs
    clips/ source.mjs  prng.mjs  blocks.mjs  finish.mjs  osd.mjs  encode.mjs  gif.mjs  manifest.mjs
assets/cam-src/*.png                # the eleven Frames (already generated and accepted)
assets/fonts/JetBrainsMono-Regular.ttf, JetBrainsMono-Bold.ttf, OFL.txt
public/cam/*.mp4, ref_day.gif, manifest.json
tests/camera/*.spec.ts              # behavior tests (Playwright runner, no browser)
tests/camera/helpers/*              # test project factory, stub Codex, MCP client wrapper, decoders
```

`package.json` receives two scripts, `"frames": "node tools/camera-mcp/cli.mjs frames"` and `"clips": "node tools/camera-mcp/cli.mjs clips"`, and no other change beyond dependencies already approved (Requirement 1.3, 1.7). Nothing under `src/` imports from `tools/`.

### Project_Root and the Media_Config path

Resolution order, once at server or CLI start: (1) `--config <path>` argument, whose folder becomes the Project_Root (Requirement 2.2); (2) `camera-media.config.json` in the current working directory; (3) the folder two levels above the entry file (`tools/camera-mcp/` → project root). Every relative path of the config resolves against the Project_Root. The config is read again on every tool call and every script run (Requirement 2.9); a missing or broken file produces a tool error, never a crash.

### Media_Config schema (`camera-media.config.json`)

```jsonc
{
  "paths": {
    "frameFolder": "assets/cam-src",
    "clipFolder": "public/cam",
    "scratchFolder": "tools/camera-mcp/.work",
    "promptFile": "assets/prompts/camera-frames.md",
    "fontFolder": "assets/fonts",
    "manifest": "public/cam/manifest.json"
  },
  "fonts": { "regular": "JetBrainsMono-Regular.ttf", "bold": "JetBrainsMono-Bold.ttf" },
  "codex": {
    "args": ["exec", "--skip-git-repo-check", "--sandbox", "workspace-write", "-"],
    "timeoutMinutes": 20
  },
  "encoding": { "extraArgs": [] },
  "osd": {
    "title": "CAM-S6-01  CENTRAL AVE",
    "frozenStamp": "2019-03-14 03:00:00",
    "modeLabels": { "IR": "IR", "COLOR": "COLOR", "DAY": "DAY" },
    "counterPrefix": "FRAME ",
    "counterDigits": 4
  },
  "zoomTarget": { "x": 633, "y": 372 },
  "redPush": { "minRed": 60, "ratio": 1.7, "redGain": 1.4, "otherGain": 0.55 },
  "batches": {
    "1": { "inputFrames": [] },
    "2": { "inputFrames": ["ref_day", "night_1", "night_2", "night_3", "night_4"] },
    "3": { "inputFrames": ["night_0", "night_4", "night_5"] }
  },
  "frames": [
    { "name": "ref_day", "batch": 1, "mode": "DAY",   "redPush": false },
    { "name": "night_1", "batch": 1, "mode": "IR",    "redPush": false },
    { "name": "night_2", "batch": 1, "mode": "IR",    "redPush": false },
    { "name": "night_3", "batch": 1, "mode": "IR",    "redPush": false },
    { "name": "night_4", "batch": 1, "mode": "IR",    "redPush": false },
    { "name": "night_0", "batch": 2, "mode": "IR",    "redPush": false },
    { "name": "night_5", "batch": 2, "mode": "IR",    "redPush": false },
    { "name": "color_6", "batch": 2, "mode": "COLOR", "redPush": true  },
    { "name": "walk_1",  "batch": 3, "mode": "IR",    "redPush": false },
    { "name": "walk_3",  "batch": 3, "mode": "IR",    "redPush": false },
    { "name": "night_6", "batch": 3, "mode": "IR",    "redPush": false }
  ],
  "frameToClip": {
    "night_0": ["in_0"], "night_1": ["in_0"],
    "night_2": ["in_0", "in_1", "night_2"],
    "night_3": ["in_1", "in_2", "night_3"],
    "night_4": ["in_2", "in_4", "night_4"],
    "walk_1": ["in_4"], "night_5": ["in_4"], "walk_3": ["in_4"],
    "night_6": ["in_4", "in_5", "night_6"],
    "color_6": ["in_5", "color_6"],
    "ref_day": ["ref_day"]
  },
  "clips": {
    "in_0": { "steps": [
      { "block": "lost", "ms": 600 },
      { "block": "glitch", "from": "night_0", "to": "night_0", "n": 6 },
      { "block": "hold", "frame": "night_0", "ms": 1600, "stepMs": 320 },
      { "block": "glitch", "from": "night_0", "to": "night_1", "n": 4 },
      { "block": "hold", "frame": "night_1", "ms": 1800, "stepMs": 320 },
      { "block": "glitch", "from": "night_1", "to": "night_2", "n": 6 },
      { "block": "hold", "frame": "night_2", "ms": 800, "stepMs": 320 } ] },
    "in_1": { "steps": [ /* hold night_2 800 · glitch night_2→night_3 (6) · hold night_3 1200 */ ] },
    "in_2": { "steps": [ /* hold night_3 600 · lost 360 · glitch night_3→night_4 (8) · hold night_4 1000 */ ] },
    "in_4": { "steps": [ /* the ten steps of Requirement 20.4 */ ] },
    "in_5": { "steps": [
      { "block": "hold", "frame": "night_6", "ms": 1000, "stepMs": 320 },
      { "block": "flash", "from": "night_6", "to": "color_6" },
      { "block": "hold", "frame": "color_6", "ms": 1200, "stepMs": 320 },
      { "block": "zoom", "frame": "color_6", "factor": 1.15 }, /* then 1.35, 1.6, 1.9, 2.25, 2.6, 3.0 */
      { "block": "hold", "frame": "color_6", "ms": 1200, "stepMs": 320, "zoom": 3.0 } ] },
    "night_2": { "steps": [ { "block": "hold", "frame": "night_2", "ms": 2000, "stepMs": 200 } ] },
    "night_3": { "steps": [ /* same, night_3 */ ] },
    "night_4": { "steps": [ /* same, night_4 */ ] },
    "night_6": { "steps": [ /* same, night_6 */ ] },
    "color_6": { "steps": [ { "block": "hold", "frame": "color_6", "ms": 2000, "stepMs": 200, "zoom": 3.0 } ] }
  },
  "referenceGif": {
    "name": "ref_day", "frame": "ref_day", "file": "ref_day.gif",
    "frames": 6, "delayMs": 160, "label": "DAY", "grainScale": 0.5,
    "stampBase": "2026-11-27 14:02:11", "stampSecondEveryFrames": 4
  }
}
```

The committed file spells out every step; the `/* */` placeholders above only shorten this document. Building-block constants that do not appear in Requirement 2.3 (glitch frame time, band geometry, flash brightness, lost frame time, grain and scanline strengths) live in code, next to the block that uses them.

**Config validation** (`config.mjs`), run on every load, returns the first plain error and starts no job (Requirement 2.7, 2.8):

| Check | Message |
|---|---|
| File missing | `Media_Config not found: camera-media.config.json (looked in <folder>).` |
| Invalid JSON | `Media_Config camera-media.config.json is not valid JSON: <parser message>.` |
| Missing required value | `Media_Config camera-media.config.json lacks the value "<dotted.path>".` |
| Unknown Frame in a list, table or step | `Media_Config camera-media.config.json names the frame "<x>" at "<dotted.path>", which is not in the frame list.` |
| Unknown block | `Media_Config camera-media.config.json uses the unknown block "<x>" in clip "<clip>".` |
| Table lists a Frame the sequence does not use | `Media_Config camera-media.config.json: the frame-to-clip table lists "<frame>" for clip "<clip>", but the sequence of that clip does not use it.` |
| Sequence uses a Frame the table does not list | `Media_Config camera-media.config.json: clip "<clip>" uses frame "<frame>", but the frame-to-clip table does not list it for that clip.` |

The consistency check derives, for each clip, the set of frames used by `hold.frame`, `glitch.from/to`, `flash.from/to` and `zoom.frame` and compares it with the inverse of `frameToClip`. `lost` uses no frame. The `ref_day` entry of the table is checked against `referenceGif.frame`.

### Tool interface

All four tools return one `text` content item. Success results are JSON text. Every error is a result with `isError: true` and one plain sentence (Requirement 4.7). Inputs are declared as JSON Schema in the `tools/list` response and validated again by hand, because the messages are word-for-word requirements.

| Tool | Input | Result |
|---|---|---|
| `generate_frames` | `{ batch: integer \| numeric string (1, 2, 3), names?: string[] }` | `{ "jobId": "job-1-3fa9", "kind": "generate_frames", "state": "running" }` |
| `build_clips` | `{ clips?: string[] }` (clip names; `ref_day` names the GIF) | `{ "jobId": "...", "kind": "build_clips", "state": "running" }` |
| `media_status` | `{ jobId: string }` | `{ jobId, kind, state, startedAt, endedAt?, logTail: string[], files?: string[], reason? }` |
| `list_media` | `{}` | `{ frames: [...], clips: [...], tools: [...], warnings: [...] }` |

**Validation order for the two starting tools** (the first failure wins, no job is created): config load and validation → argument shape and values → another job running → prompt file and input frames, or clip prerequisites (frames present at 1280×720, fonts) → tool checks (Codex, or ffmpeg and ffprobe) → job created. The "running" check sits after argument validation so an invalid call is reported as invalid even while a job runs.

**Plain messages** (word-for-word where the requirements fix them):

| Situation | Message |
|---|---|
| Unknown batch | `Unknown batch "<batch>". Valid batches are 1, 2 and 3.` |
| Unknown frame in `names` | `Unknown frame "<name>". Frames of batch <b>: <list>.` |
| Frame of another batch | `Frame "<name>" does not belong to batch <b>. Batch <b> holds: <list>.` |
| No fenced block | `The prompt file <path> has no fenced block under the heading "## Batch <b>".` |
| Input frames missing | `Batch <b> needs these frames first: <names> (made by batch <n>). Run generate_frames for that batch first.` |
| Job running | `Job <id> is still running. Wait for it to finish with media_status before starting another.` |
| Unknown job | `No job with the id <Job_Id>.` |
| Unknown clip | `Unknown clip "<name>". Valid clips: in_0, in_1, in_2, in_4, in_5, night_2, night_3, night_4, night_6, color_6, ref_day.` |
| Frames missing for clips | `Missing frames: <frame> (needed by <clips>), ... Generate them with generate_frames first.` A file of the wrong size reads `<path> is <w>x<h>, not 1280x720, so it counts as missing.` |
| Font missing | `Font file missing: <path>.` |
| Codex / ffmpeg / ffprobe missing | the three Missing_Tool_Messages of Requirement 7.3 to 7.5, word for word |

### Job model (`jobs.mjs`)

A Job is `{ id, kind, state, startedAt, endedAt, log, files, reason }`. `id` is `job-<sequence>-<4 hex>`, unique within the process and free of spaces. Jobs stay in memory for the life of the process. The registry allows one `running` job at a time across both kinds. The log is a line buffer (last 2,000 lines kept); `media_status` returns the last 40. Every line passes through `redact()`, which replaces every environment value of eight or more characters, except the value of `CODEX_BIN`, with `[env]` (Requirement 5.7). A job ends in exactly one of two ways: `succeeded` only after every file it set out to write has been published, otherwise `failed` with a plain `reason` that names every failed or missing file.

`ops.mjs` returns `{ job, done }` where `done` is the promise of the job body. The server ignores `done`; the CLI awaits it and streams new log lines to the terminal.

### Tool checks (`probe.mjs`)

`list_media` and the start of each job run three checks, each limited to 10 s (Requirement 7.10):

- Codex: `"<Codex_Command>" --version` through the shell, found when the exit code is 0.
- ffmpeg: `ffmpeg -version`, ffprobe: `ffprobe -version`, spawned without a shell, found when the process starts and exits with 0.

`Codex_Command` is `process.env.CODEX_BIN` when it is not empty, otherwise `codex`. The server never opens `.env.local` and reads `CODEX_BIN` from no other source (Requirement 8). A check that fails to finish in time counts as not found. Found messages are `Codex was found ("<Codex_Command>").`, `ffmpeg was found on the PATH.` and `ffprobe was found on the PATH.`.

### `list_media`

```jsonc
{
  "frames": [ { "name": "night_2", "path": "assets/cam-src/night_2.png", "exists": true, "modified": "2026-11-27T21:04:11.250Z" } ],
  "clips":  [ { "name": "in_0", "kind": "clip", "path": "public/cam/in_0.mp4", "exists": true, "modified": "...", "stale": false },
              { "name": "ref_day", "kind": "gif", "path": "public/cam/ref_day.gif", "exists": true, "modified": "...", "stale": false } ],
  "tools":  [ { "name": "codex", "found": true, "message": "Codex was found (\"...\")." } ],
  "warnings": []
}
```

Eleven frames, ten clips and the GIF (eleven entries in `clips`) are always listed, whether or not the files exist. A clip is `stale` when the file exists and its modified time is strictly earlier than the modified time of at least one frame the table lists for it. Warnings (Requirement 6.5 to 6.7, 7.7):

- Frame missing: `Clip <clip> cannot be compared or built: frame <frame> is missing.` The clip is reported not stale.
- Stale: `Clip <clip> is stale: frame <frame> is newer. Rebuild it with build_clips.`
- Not built (clip absent, every frame present): `Clip <clip> is not built. Run build_clips.`
- Each Missing_Tool_Message.

`list_media` changes no file (Requirement 6.9).

### Prompt extraction (`prompts.mjs`)

Read the prompt file as UTF-8, find the heading line that starts with `## Batch <n>` and take the text between the first line that is exactly three backticks after it and the next such line, up to the next `## ` heading at most. The text is passed on as read: line endings are normalized to `\n` only, so the stub Codex receives exactly the fenced block (Requirement 9.3, 29.7). With `names`, a closing paragraph is appended after one blank line: `Only these files must be regenerated, by editing the existing file of the same name in the current folder, and every other file must stay as it is: <name>.png, <name>.png.`

### `generate_frames` job (`codex.mjs`, `frames.mjs`)

1. Empty the Scratch_Folder (create it if absent). Remember `jobStart = Date.now()`.
2. Copy input files: Batch 2 or 3 without `names` copy the batch's Input_Frames; with `names`, copy the batch's Input_Frames and every named frame that exists in the Frame_Folder; Batch 1 without `names` copies nothing. Each copy keeps its file name and its modified time is set to `jobStart − 60 s`, so a copy is never mistaken for a Codex result (Requirement 10.2, 10.3, 11.2).
3. Spawn the Codex_Command through the shell with `cwd` set to the Scratch_Folder: the command string is the Codex_Command in double quotes followed by the config arguments, exactly `"codex" exec --skip-git-repo-check --sandbox workspace-write -` on this machine. The prompt goes to standard input, followed by end of input. The command string holds no value from the tool arguments; frame names travel only inside the prompt (Requirement 10.4, 10.5).
4. Stream standard output and standard error of Codex into the job log line by line (Requirement 10.7). A timer of `codex.timeoutMinutes` stops Codex (on Windows with `taskkill /pid <pid> /t /f`, because a `.cmd` wrapper leaves grandchildren behind) and fails the job with `Codex did not finish within <n> minutes.` (Requirement 10.8).
5. Exit code other than 0: `failed`, reason `Codex ended with exit code <n>.`, nothing written to the Frame_Folder. A process that cannot start (error event, or exit 127 or 9009) fails with the Codex Missing_Tool_Message (Requirement 10.9, 10.10).
6. Exit code 0: for each frame the job set out to generate, accept `<Scratch>/<name>.png` only if it exists, `sharp(...).metadata()` reads it, and its modified time is later than `jobStart` (Requirement 11.1, 11.2). Other files in the scratch folder are ignored (Requirement 11.8).
7. Accepted file → normalize → publish. If the image is already 1280×720 it is re-encoded without resampling (pixels unchanged). Otherwise take the largest centered 16:9 region (`cropW = round(h·16/9)` when the image is wider than 16:9, else `cropH = round(w·9/16)`, offsets `floor((side − crop)/2)`), resize it to 1280×720 with Lanczos3 and write PNG (Requirement 11.3, 11.4).
8. Publish each accepted frame into the Frame_Folder (created if absent) with `publish.mjs`. Frames without an accepted result keep their old file. If any frame has no accepted result the job is `failed` with `No result image for <names>. The earlier files were left unchanged.`; the accepted ones are still written and listed. Otherwise the job is `succeeded` and lists the written files (Requirement 11.5 to 11.7, 11.9).

### Clip builder

**Inputs and prerequisites.** Frames are read from the Frame_Folder as PNG and must be 1280×720. Fonts are `assets/fonts/JetBrainsMono-Regular.ttf` (OSD, REC, counter, stamps) and `JetBrainsMono-Bold.ttf` (Mode_Label, `DAY`, `NO SIGNAL`); text is drawn only from these two files (Requirement 24.3, 24.4).

**Source preparation (`source.mjs`).** A Frame is decoded once per job into a raw RGB buffer of 1280×720. When the frame's `redPush` flag is set, the buffer is pushed first: for each pixel with `R > minRed`, `R > ratio·G` and `R > ratio·B`, set `R = min(255, round(R·1.4))`, `G = round(G·0.55)`, `B = round(B·0.55)`, leaving every other pixel alone (Requirement 17). Two views are cached per frame: the 640×360 view (Lanczos3 resize) and, on demand, a zoom view. `zoomView(frame, factor)` crops a region of `1280/factor × 720/factor` (rounded to whole pixels), centered on `zoomTarget`, with `left = clamp(x − w/2, 0, 1280 − w)` and `top = clamp(y − h/2, 0, 720 − h)`, then resizes it to 640×360 (Requirement 19.7). Red push is applied before both views, so `flash`, `zoom` and zoomed holds of `color_6` stay red (Requirement 17.5).

**PRNG (`prng.mjs`).** `seed = fnv1a32("<clip>#<finishedIndex>")`, generator `mulberry32`. One generator per Finished_Frame supplies, in a fixed order: glitch band parameters, grain noise, brightness factor. Two builds of the same frames therefore write the same pixels (Requirement 15.7). The GIF uses the clip name `ref_day.gif`.

**Building blocks (`blocks.mjs`).** Each step expands to Finished_Frame descriptors `{ source, ms, kind, brightnessScale, modeLabel, rec }`. The expansion of a whole clip is the concatenation of its steps, numbered from 1 (the Frame_Counter).

| Block | Expansion |
|---|---|
| `hold(frame, ms, stepMs, zoom?)` | `ceil(ms/stepMs)` descriptors of the frame (zoom view when `zoom` is set); every one lasts `stepMs`, the last lasts the remainder (Requirement 18.1 to 18.3). |
| `lost(ms)` | `ms/120` descriptors of 120 ms. Base image: random gray noise uniform in 0 to 8 per pixel on black, `NO SIGNAL` in bold centered at 28 px with a 1 px shadow. Mode_Label of the first Finished_Frame that follows the block in the same clip; if none follows, the one before it (Requirement 18.4 to 18.6). |
| `glitch(from, to, n)` | `n` descriptors of 70 ms. Index `i < n/2` uses `from`, the rest `to`. Each frame gets four bands: height uniform in 6 to 28 px, top uniform in the frame, horizontal shift uniform in −40 to 40 px with wrap-around; then the red channel is sampled 6 px to the left and the blue channel 6 px to the right (edge pixels clamped). The frame with 0-based index `n/2` is multiplied by 0.25. `rec` is false (Requirement 19.1 to 19.5). |
| `flash(from, to)` | three 90 ms descriptors: `from` ×2.6, `from` ×3.4, `to` ×0.2, clamped to 255 per value (Requirement 19.6). |
| `zoom(frame, factor)` | one 120 ms descriptor from the zoom view (Requirement 19.9). |

The `modeLabel` of every descriptor comes from the source frame (`IR` or `COLOR`; `glitch`, `flash` and `zoom` use the label of their own source frame, Requirement 19.10).

**Finish (`finish.mjs`) in the fixed order of Requirement 15.2**, on a 640×360 RGB buffer:

1. Block image (source, block brightness, glitch bands and split, lost noise).
2. Grain: `out = in·(1 − 0.06) + noise·0.06` with `noise` a fresh uniform gray value 0 to 255 per pixel (the GIF uses 0.03).
3. Brightness: multiply every value by `1 + u·0.05`, `u` uniform in −1 to 1, clamp.
4. Scanlines: multiply rows `y = 0, 3, 6, …` by 0.9.
5. OSD layers, alpha-composited last, so they are neither dimmed by the grain nor darkened by the scanlines (Requirement 15.6).

**OSD (`osd.mjs`).** Text bitmaps come from sharp's `text` input with `fontfile` and a `font` such as `JetBrains Mono 15` (Bold file: `JetBrains Mono Bold 15`) at 72 dpi, rendered as RGBA. Only the alpha channel is used: it is trimmed to its ink box and recolored in code, so the color and the shadow are exact: `#eeeeee` text over the same alpha in black offset by (1, 1). The layers:

| Layer | Content and place | Cache key |
|---|---|---|
| Title | `osd.title` (two spaces kept), ink box 10 px from the top and left edges | static |
| Stamp | `osd.frozenStamp`, 10 px from the top and right edges | static (the GIF has one per second value) |
| Mode label | bold label, ink bottom 10 px from the bottom edge, left edge 10 px | per label |
| REC | red `#ff2d2d` anti-aliased dot of 4 px radius, 8 px right of the label, then `REC` regular 6 px right of the dot | per label, drawn only when `rec` |
| Counter | `FRAME 0001` right-aligned, 10 px from the right and bottom edges | per counter string |

`rec` is true exactly when the Frame_Counter is odd and the block is not `glitch` (Requirement 16.5, 16.6, 19.5). The GIF draws `DAY` bold in the same place and no REC (Requirement 21.2). No other text is drawn (Requirement 16.8, 16.9).

**Output frames and encoding (`encode.mjs`).**

1. Total duration `T = Σ ms`. Output frame count `N = round(T / 40)` (an `in_1` of 2,420 ms becomes 61 frames, 2,440 ms, inside the 100 ms tolerance).
2. Output frame `k` (time `t = 40·k` ms) shows the Finished_Frame whose interval `[start, end)` contains `t`, clamped to the last one (Requirement 20.10, 23.3).
3. Each Finished_Frame is rendered once and written as a PNG in `<temp>/<clip>/f_<index>.png`; the Output_Frame sequence `<temp>/<clip>/o_%05d.png` is made by copying that file for each Output_Frame it covers.
4. Encode: `ffmpeg -hide_banner -nostdin -y -framerate 25 -start_number 1 -i <temp>/<clip>/o_%05d.png -an -c:v libx264 -preset medium -crf 22 -pix_fmt yuv420p -r 25 -threads 1 -fflags +bitexact -flags:v +bitexact -map_metadata -1 -movflags +faststart <extraArgs> <temp>/<clip>.mp4`. Arguments go to `spawn` as an array without a shell, so paths with spaces need no quoting (Requirement 1.6, 23.1, 23.2).
5. Measure with `ffprobe -v error -select_streams v:0 -show_entries format=duration -of json`; `durationMs = Math.round(duration·1000)` (Requirement 23.6, 25.3).
6. Temp folder: `fs.mkdtemp(path.join(os.tmpdir(), "camera-clips-"))`, created at job start and removed in a `finally` block whether the job succeeded or failed (Requirement 23.4, 23.5).

If ffmpeg exits with a code other than 0, the last 40 lines of its output are already in the log, the job fails with `ffmpeg failed for clip <clip> (exit code <n>).`, the earlier file of that clip stays unchanged and no later clip is built (Requirement 14.8).

**Reference GIF (`gif.mjs`).** Six finished frames of `ref_day`, each with grain 0.03, the brightness variation, scanlines, and the OSD: title top left; stamp top right, `2026-11-27 14:02:11` for frames 1 to 4 and `2026-11-27 14:02:12` for frames 5 and 6 (`floor((i − 1)/4)` seconds added to the base); `FRAME 0001` to `FRAME 0006` bottom right; `DAY` bold bottom left; no REC. The six 640×360 RGB buffers are stacked into one raw image of 640×2160 and written with `sharp(raw, { raw: { width: 640, height: 2160, channels: 3 } })`, page height 360, `.gif({ delay: [160 × 6], loop: 0 })` (Requirement 21).

**Manifest (`manifest.mjs`).** After each clip is published, compute `v = sha256(bytes of the temp file).hex.slice(0, 8)` (the bytes are the ones published), read the existing manifest (a missing or unreadable file counts as empty and adds a log line), replace that clip's entry and publish the new JSON (two-space indent, trailing newline) before building the next clip, so the manifest always matches the files after a failed job (Requirement 25.7, 25.11). A full build (no `clips`) rewrites the manifest from the ten new entries only; a partial build merges (Requirement 25.5, 25.6). The GIF never gets an entry (Requirement 21.7).

**Publish (`publish.mjs`).** `publish(tempFile, finalPath)` creates the folder if needed and calls `fs.rename`. If the rename fails with `EXDEV` (temp folder on another drive) it copies to a sibling `.<name>.<jobId>.part` file, renames that over the target, and removes the part file on any failure. The sibling exists only for that instant (decision 19).

### Fonts

`assets/fonts/` holds `JetBrainsMono-Regular.ttf`, `JetBrainsMono-Bold.ttf` and `OFL.txt` from the official release v2.304 ([JetBrains/JetBrainsMono releases](https://github.com/JetBrains/JetBrainsMono/releases/latest)). A task downloads `JetBrainsMono-2.304.zip` from the release page into `.tmp/`, expands it with PowerShell `Expand-Archive`, copies `fonts/ttf/JetBrainsMono-Regular.ttf`, `fonts/ttf/JetBrainsMono-Bold.ttf` and the `OFL.txt` of the archive into `assets/fonts/`, and checks the three files exist and that `OFL.txt` starts with the SIL Open Font License header. The files are committed (Requirement 24.1, 24.2, 28.1).

### npm scripts (`cli.mjs`)

`npm run frames -- <batch> [names...] [--config <path>]` and `npm run clips -- [clip...] [--config <path>]` call the same `ops` functions and await the job. They print each new log line as it arrives; on `succeeded` they print `Written files:` and one relative path per line and exit 0; on `failed` or a plain error they print the reason and exit 1. Without a batch, `npm run frames` prints `Usage: npm run frames -- <batch: 1, 2 or 3> [frame names...]`, starts no job and exits 1 (Requirement 27).

### Registration_Entry

The user pastes this under `mcpServers` in `.kiro/settings/mcp.json`. Kiro cannot write that file, and neither the server nor any task does (Requirement 3.8):

```json
{
  "mcpServers": {
    "camera": {
      "command": "node",
      "args": [
        "tools/camera-mcp/server.mjs",
        "--config",
        "camera-media.config.json"
      ],
      "env": {
        "CODEX_BIN": "codex"
      }
    }
  }
}
```

The server writes only MCP messages to standard output; `console.log` is rebound to standard error at startup, and child processes use piped streams, never the server's own (Requirement 3.6).

## Data Models

**Job record** (returned by `media_status`, shown above): `state` is `running`, `succeeded` or `failed`; `startedAt` and `endedAt` are ISO 8601 UTC strings; `logTail` is at most 40 redacted lines; `files` (only when succeeded) are paths relative to the Project_Root with forward slashes; `reason` (only when failed) is one plain sentence that names every missing or failed file.

**Manifest** (`public/cam/manifest.json`):

```json
{
  "in_0": { "durationMs": 5920, "v": "3fa9c1d2" },
  "in_1": { "durationMs": 2440, "v": "..." }
}
```

Ten keys after a full build, in the order of the config. `durationMs` is a whole number measured with ffprobe, `v` is 8 lowercase hex characters.

**Finished_Frame descriptor** (internal to the builder, never tested directly): `{ index, source: { frame, zoom? }, kind, ms, brightnessScale, modeLabel, rec }`.

## Error Handling

| Condition | Handling |
|---|---|
| Media_Config missing, invalid or inconsistent | Plain error naming file and value; no job (Requirement 2.7, 2.8). |
| Invalid arguments, unknown names, missing inputs, frames, fonts | Plain error with valid values; no job (Requirement 4.6, 9, 14). |
| Codex, ffmpeg or ffprobe not found | Missing_Tool_Message as error result; no job (Requirement 7.8, 7.9). |
| Second start while a job runs | Plain error naming the running Job_Id (Requirement 4.5). |
| Codex exit code other than 0, timeout, cannot start | Job `failed` with a plain reason; Frame_Folder untouched (Requirement 10.8 to 10.10). |
| A result image missing, unreadable or older than the job start | Job `failed`, reason names each frame; accepted frames are written, others unchanged (Requirement 11.6). |
| ffmpeg exit code other than 0 | Job `failed`, reason names the clip, last lines in the log, earlier file unchanged (Requirement 14.8). |
| Existing manifest unreadable | Treated as empty, one log line; the next write replaces it. |
| Temp folder cannot be created | Job `failed` with the system error text; nothing written. |
| Server stops while a job runs | The child process is killed and the temp folder removed on `SIGTERM`, `SIGINT` and end of the input stream (best effort). |
| Unexpected exception inside a job | Caught at the job boundary: `failed` with `Unexpected error: <message>`; the server keeps running. |

## Testing Strategy

Per BRIEF section 13 and Requirement 29, every test drives the pipeline through its public interfaces only: the four tools called by an MCP client over standard input and output, the scripts run as `npm run`, and the files the jobs write, read with ffprobe, ffmpeg and sharp. There is no test of an internal module, no snapshot, and no Vitest. Tests are `tests/camera/*.spec.ts` files run by the single `npm test` (the Playwright runner, in files that never request a browser fixture, so no browser starts for them). No test calls the real Codex, no test writes to `assets/cam-src/` or `public/cam/` of the real project, and no test needs the network.

**Harness (`tests/camera/helpers/`)**

- `makeProject(options)`: creates a temp Project_Root under `os.tmpdir()` with a space in its name (Requirement 1.6), copies `camera-media.config.json`, `assets/prompts/camera-frames.md` and `assets/fonts/*`, writes eleven synthetic 1280×720 frames with sharp (flat colors per frame; `color_6` also gets a strongly red patch at (690, 360) and a white 16 px marker at (633, 372)), and can mutate the copied config (for example `codex.timeoutMinutes`, `encoding.extraArgs`).
- `stubCodex(projectRoot, mode)`: writes `stub-codex.mjs` and a wrapper (`.cmd` on Windows, shell script elsewhere) that records its standard input, its working directory and a listing of that folder into a record file, then acts on `STUB_CODEX_MODE`: `ok` (writes every frame named in the prompt, in sizes taken from `STUB_CODEX_SIZES`), `fail` (exit 3), `skip:<name>`, `hang`. `CODEX_BIN` points at the wrapper.
- `startServer({ root, env, path })`: `StdioClientTransport` with `command` = `process.execPath` (so an emptied `PATH` cannot hide Node), `args` = `[server.mjs, --config, <root>/camera-media.config.json]`, and an explicit `env`. Returns `call(tool, args)` and `waitForJob(id)` (polls `media_status`).
- `probe(file)` (ffprobe JSON), `decodeFrames(mp4)` (ffmpeg to raw RGB on a pipe), `region(frame, box)` (mean luma, mean per channel).

**Scenarios and how each observes its result** (maps to Requirement 29):

1. **Registration** (29.6): start the server with `command: "node"` and the entry file path, `CODEX_BIN` set to the stub, list tools and check the four names; then call `list_media` against the real project (read-only) and check eleven frames, ten clips plus the GIF, and the stub reported as found.
2. **Media_Config errors** (29.15): missing file, broken JSON and an inconsistent table (each in a fresh temp root) produce `isError` results naming the file and the value; a `generate_frames` call afterwards starts no job (`media_status` of any id says unknown, scratch folder untouched). A second call after the file is fixed succeeds without restarting the server (Requirement 2.9).
3. **generate_frames with the stub** (29.7): the call returns `running` and a Job_Id while the stub still sleeps; `media_status` ends `succeeded` with the written files; the record file holds exactly the fenced block of each batch, a working directory equal to the Scratch_Folder, Input_Frames for batches 2 and 3 and none for batch 1; stub result images of 1000×1000 and 1600×600 become 1280×720 PNGs with a marker at the center still at the center (sharp reads pixels); a 1280×720 result keeps its pixels; a `names` call changes only the named files (modified times of the others compared before and after) and the stub record shows the closing paragraph; `fail` gives `failed` and no frame appears; `skip:night_2` gives `failed` naming `night_2` and writes the others; unknown batch, unknown name and name from another batch give the plain errors word for word; a second call during `hang` gives the running-job error; an unknown Job_Id gives `No job with the id <id>.`; a `hang` stub with a 0.02-minute timeout gives `failed` with the time limit in the reason.
4. **list_media** (29.8, 29.18): with PATH holding no ffmpeg, ffprobe or Codex and `CODEX_BIN` set to a missing name, the three Missing_Tool_Messages appear word for word in `tools` and `warnings`; with tools found none appears; `modified` matches `fs.stat` of a frame and a clip; making a frame newer (`fs.utimes`) turns its clips `stale` and a rebuild clears it; a missing frame gives the Requirement 6.5 warning; a root with `.env.local` that sets `CODEX_BIN` to the stub but a server environment without it, and a PATH narrowed to the folder of ffmpeg, reports the Codex message with `"codex"`.
5. **build_clips outputs** (29.9): one shared build of all clips on synthetic frames (`beforeAll`), then ffprobe checks per MP4 (codec `h264`, `yuv420p`, 640×360, `25/1`, no audio, `moov` before `mdat` found by scanning the top-level boxes, duration within 100 ms of the sums 5920, 2420, 2520, 8100, 4510 and 2000 ×5); manifest keys equal the ten names, `durationMs` equals the rounded ffprobe duration, `v` equals the first 8 hex of SHA-256 of the file; a second build of unchanged frames keeps every `v`; changing `night_2` changes `v` for `in_0`, `in_1`, `night_2` only; `build_clips` with `["night_3"]` changes only `night_3.mp4` and its entry and keeps the others.
6. **Finish and blocks, on decoded frames** (29.10): from the same build, flat-color frames show scanline rows darker by about 10% (mean of rows `y mod 3 = 0` against neighbors, away from the OSD, ratio band 0.82 to 0.96); noise differs between consecutive Finished_Frames of a hold (difference between output frames 0 and 5 of a 200 ms hold is larger than between identical output frames 0 and 1); the mean brightness stays within 5% plus the grain pull; light pixels in the four OSD boxes; the REC box alternates lit and unlit across consecutive Finished_Frames of a hold and is unlit across a glitch; the darkest Output_Frame of the `in_0` glitch lies inside the time window of its middle Finished_Frame at about 25% of the frames around it; in `in_5` the two flash frames are brighter than the `night_6` source level and the next is darker; the marker area at (633, 372) grows in each zoom step; the red patch of `color_6` keeps `G` and `B` below 40% of `R`; lost frames of `in_0` have a mean below 20 and differ from hold frames.
7. **Reference GIF** (29.11): sharp metadata reports 6 pages, delay 160 for each, loop 0, 640×360; `manifest.json` has no `ref_day` key.
8. **build_clips failures** (29.12): unknown clip, missing frames named with the clips that need them, a missing font file, ffmpeg or ffprobe not found (PATH emptied for the server), and an ffmpeg failure forced through `encoding.extraArgs: ["-vf", "no_such_filter"]` that leaves the earlier file byte-identical.
9. **Temp hygiene** (29.13): the server starts with `TEMP`, `TMP` and `TMPDIR` set to a test folder; during the job the folder holds a `camera-clips-*` directory (polled), and after `succeeded` it is empty; the project root holds no file outside the expected outputs and the scratch folder.
10. **Scripts** (29.14): `npm run clips -- --config <temp config>` and `npm run frames -- 1 --config ...` with the stub: exit code 0 and `Written files:` with the paths; a failing stub gives exit code 1 and the reason; `npm run frames` without a batch prints the usage line and exits 1.
11. **Environment and logs** (Requirement 5.7, 8): a stub that prints a secret environment value (`CAMERA_TEST_SECRET`) leaves it out of `logTail`; `CODEX_BIN` unset gives the default `codex`.

No test checks the visual quality of the real frames: that is the spot-check task at the end, done by looking at frames extracted with ffmpeg.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system. Properties bridge human-readable specifications and machine-verifiable guarantees.*

The prework grouped the acceptance criteria into properties that hold over many inputs (argument values, result image sizes, frame changes, clip subsets, tool presence) and a few worked examples (the exact messages, the exact clip sums). The properties below are the ones observable through the tools or the produced files. Where a property holds over a small closed set (the ten clips, the eleven frames), the test enumerates the set; where it holds over image sizes or call orders, the test samples them with fast-check or a fixed table. The exact message texts and clip sums are covered by the worked scenarios.

### Property 1: A started job answers at once and ends in one terminal state

*For any* valid call of `generate_frames` or `build_clips`, the call returns a Job_Id without spaces and the state `running` before the job ends, no two jobs of one server run share a Job_Id, `media_status` later reports exactly one of `succeeded` or `failed`, and `succeeded` is reported only when every file the job set out to write exists.

**Validates: Requirements 4.2, 4.3, 4.8, 5.1, 5.2**

### Property 2: Only one job runs, and invalid calls start none

*For any* call that is made while a job runs, or whose arguments, config, prerequisites or tools are not valid, the result is an `isError` plain error (naming the running Job_Id in the first case), and the set of jobs and the files on disk are the same as before the call.

**Validates: Requirements 2.7, 2.8, 4.5, 4.6, 4.7, 7.8, 7.9, 9.4, 9.5, 9.6, 9.8, 9.9, 14.3, 14.4, 14.5**

### Property 3: Every accepted result image becomes a centered 1280×720 frame

*For any* result image of any size and aspect ratio that the stub leaves in the scratch folder, the published frame is a PNG of 1280×720 that shows the largest centered 16:9 region of the result (a marker at the center of the result is at the center of the frame), and a result that is already 1280×720 keeps its pixels.

**Validates: Requirements 11.2, 11.3, 11.4, 13.2**

### Property 4: A job changes only the files it names and never damages an earlier file

*For any* `generate_frames` call with `names` and *for any* failing run (non-zero exit code, timeout, a missing result image), every frame that was not accepted keeps its bytes and its modified time, every frame that was not named is untouched by a `names` call, and a failed `build_clips` run leaves the earlier file of the failed clip unchanged.

**Validates: Requirements 4.9, 10.9, 11.6, 11.9, 14.8**

### Property 5: Codex receives the batch prompt and the right files in the scratch folder

*For any* batch and any `names` list that is valid for it, the stub Codex receives on standard input exactly the fenced block of that batch (followed, when `names` is given, by the closing paragraph that lists the names), starts with the Scratch_Folder as working directory, finds there the Input_Frames of the batch (none for batch 1 without `names`), and finds no leftover file from an earlier job.

**Validates: Requirements 9.3, 10.1, 10.2, 10.3, 10.4, 10.6**

### Property 6: Every built clip meets the encoding and duration contract

*For any* clip of the ten, the written MP4 is H.264 with pixel format `yuv420p`, 640×360, a constant 25/1 frame rate and no audio stream, has the `moov` atom before the `mdat` atom, and has an ffprobe duration within 100 ms of the sum of the display times of its sequence.

**Validates: Requirements 14.6, 20.9, 20.10, 23.1, 23.2, 23.3**

### Property 7: The manifest always describes the clip files

*For any* subset of clips built in any order, `manifest.json` holds for each built clip a `durationMs` equal to the whole-millisecond ffprobe duration of its file and a `v` equal to the first 8 hexadecimal characters of the SHA-256 of its bytes, keeps the entries of unbuilt clips, holds exactly ten entries after a full build, and holds no entry for the reference GIF.

**Validates: Requirements 21.7, 25.1, 25.2, 25.3, 25.4, 25.5, 25.6, 25.7, 25.10, 25.11**

### Property 8: Rebuilds are repeatable and a frame change reaches exactly the clips it feeds

*For any* frame, building twice from unchanged frames writes the same `v` for every clip, and changing only that frame changes `v` for each clip the frame-to-clip table lists for it and for no other clip.

**Validates: Requirements 15.7, 22.1, 22.2, 22.3, 25.8, 25.9**

### Property 9: The finish is applied to every Finished_Frame, whatever block made it

*For any* hold, glitch, lost, flash or zoom frame decoded from a written clip, every third pixel row is darker than its neighbors by about 10% away from the OSD, the grain differs from the previous Finished_Frame, and the four OSD texts show as light pixels at their places without a sideways shift.

**Validates: Requirements 15.2, 15.3, 15.4, 15.5, 15.6, 15.8, 16.1, 16.2, 16.3, 16.4, 16.7**

### Property 10: The record light blinks on holds and is absent in glitches

*For any* run of consecutive Finished_Frames of a hold, the area of the red dot and `REC` is lit on the frames with an odd Frame_Counter and unlit on the others, and it is unlit on every Finished_Frame of a glitch.

**Validates: Requirements 16.5, 16.6, 19.5**

### Property 11: Glitch, flash and zoom change the picture as specified

*For any* glitch, its middle Finished_Frame is the darkest at about 25% of the frames around it; *for any* flash, the two frames from the source are brighter than the source and the third is darker; *for any* zoom sequence, the area covered by a marker at the zoom target grows at each step; and *for any* lost block, the frames are dim (mean below 20) and differ from hold frames.

**Validates: Requirements 18.5, 19.2, 19.4, 19.6, 19.7, 19.9**

### Property 12: Strong red stays red after encoding

*For any* strongly red area of `color_6` (red above 60 and above 1.7 times green and blue), the decoded pixels of every clip made from `color_6` keep green and blue below 40% of red.

**Validates: Requirements 17.1, 17.3, 17.4, 17.5**

### Property 13: The reference GIF has the specified shape

*For any* successful build that includes `ref_day`, `public/cam/ref_day.gif` has 6 pages of 160 ms, loops without end and is 640×360.

**Validates: Requirements 14.7, 21.1, 21.6**

### Property 14: Staleness follows file times

*For any* frame whose modified time is set after the modified time of a clip it feeds, `list_media` reports that clip `stale` with a warning naming the clip and the newer frame, and after the clip is rebuilt it reports it not stale; *for any* clip with a missing frame it reports not stale with a warning naming the frame.

**Validates: Requirements 6.2, 6.3, 6.4, 6.5, 6.6, 6.7**

### Property 15: Missing tools are reported in plain words and only when missing

*For any* combination of Codex, ffmpeg and ffprobe being present or absent, `list_media` returns `found` equal to presence for each tool, puts the word-for-word Missing_Tool_Message of each absent tool in both `tools` and `warnings`, and returns no such message for a present tool.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7**

### Property 16: Temporary files stay in the system temp folder and are removed

*For any* `build_clips` job, whether it succeeds or fails, the job's working files appear only in a folder under the system temp folder, that folder is gone when the job ends, and the Project_Root holds no new file besides the written outputs and the Scratch_Folder.

**Validates: Requirements 23.4, 23.5**

### Property 17: Logs never carry environment values

*For any* job log, the last 40 lines returned by `media_status` hold no environment value other than the Codex_Command, even when the stub prints one.

**Validates: Requirements 5.4, 5.7**

### Property 18: Scripts and tools write the same result

*For any* batch or clip list, `npm run frames` and `npm run clips` with `--config` write the same files as the matching tool call, print the written paths and exit 0 on success, and print the reason and exit 1 on failure or on a missing batch.

**Validates: Requirements 1.5, 27.1, 27.2, 27.3, 27.4, 27.5, 27.6, 27.7, 27.8**

## Decisions taken from BRIEF.md

1. The server uses SDK v1 `@modelcontextprotocol/sdk` with the low-level `Server` and JSON Schema inputs: it is the approved dependency, and hand validation yields the word-for-word messages without importing `zod`.
2. All pipeline code is plain `.mjs` with no build step: the brief calls it a Node program, Node 24 runs it directly, and the app never imports it.
3. The Registration_Entry uses absolute paths and `--config` instead of a `cwd` field: Kiro's documented `mcp.json` keys have no working directory, and `--config` fixes the Project_Root explicitly (Requirement 2.2).
4. The config keeps the brief's zoom target (633, 372): the real sensor box sits near (650, 327), and at factor 3.0 the crop spans x 420 to 846, y 252 to 492, so the box stays inside it.
5. Output frames are written as a numbered PNG sequence in the system temp folder and encoded with the image2 demuxer: it needs no concat-list timing tricks and makes Requirement 20.10 an exact mapping.
6. The Output_Frame count is `round(total/40)` and frame `k` shows the Finished_Frame whose interval contains `40·k` ms: BRIEF says frames are repeated to match their display time at 25 fps, and rounding keeps every clip inside 100 ms of its sum.
7. The per-frame random seed is `fnv1a32("<clip>#<index>")` fed to `mulberry32`: the brief does not name a generator, and a tiny pure-JS one gives the repeatable pixels Requirement 15.7 needs.
8. Block constants (70 ms glitch frames, 120 ms lost frames, 90 ms flash frames, 6% grain, ±5% brightness, 10% scanlines) live in code, and the config holds the step lists: Requirement 2.3 lists those values, not the constants, and BRIEF fixes the constants for every project.
9. `modeLabels` also holds `DAY` and `ref_day` has `mode: "DAY"`: the GIF label uses the same bold font and place, and it keeps every frame's mode in one table.
10. Text comes from sharp's `text` input with `fontfile`; only its alpha is used and the color and 1 px shadow are applied in code: the brief asks for exact `#eeeeee`, and bundled fonts only (Requirement 24.4). If the bold file renders as regular, the fallback is a short child process per weight (Node built-ins only).
11. `REC` is drawn in the regular weight beside the bold label, and `REC` shows on lost, hold, flash and zoom frames with an odd counter: BRIEF says the label is bold and only glitch frames show no REC.
12. Lost frames use uniform noise 0 to 8 on black and `NO SIGNAL` at 28 px: BRIEF says dim noise, and Requirement 18.5 needs a mean below 20 after the 6% grain adds about 7.6.
13. The Mode_Label of a lost block is that of the next Finished_Frame in the clip, or the previous one if none follows: Requirement 18.6 names the next frame and every lost block of the brief is followed by one.
14. Glitch bands get random vertical placement and wrap-around shifts, and the 6 px split moves red left and blue right across the whole frame: BRIEF gives sizes only.
15. Flash and zoom factors are applied before the Finish and clamped to 255, and the red push is applied to the 1280×720 source before any resize: this keeps zoomed `color_6` red (Requirement 17.5).
16. The reference GIF is written by sharp from stacked raw pages and includes the brightness variation at normal strength with grain at 3%: BRIEF only halves the grain; if the GIF test fails, ffmpeg `palettegen` and `paletteuse` is the fallback.
17. Encoding adds `-preset medium -threads 1 -fflags +bitexact -flags:v +bitexact -map_metadata -1`: the brief fixes codec, crf, pixel format and faststart, and the extra flags make two builds produce identical bytes.
18. `durationMs` is `Math.round(format.duration · 1000)` and `v` is hashed from the bytes about to be published: the brief says "measured with ffprobe" and "short content hash".
19. `publish` renames from the temp folder and falls back to a sibling `.part` file only on a cross-drive error: Requirement 4.9 needs an atomic replace and 23.5 limits Project_Root temp files, so the sibling exists only for that instant.
20. Input copies in the scratch folder get a modified time 60 s before the job start: Requirement 11.2 accepts results only if they are newer than the job start, and a plain copy could look new on some file systems.
21. Job ids are `job-<n>-<4 hex>`, one job runs at a time across both tools, and a build stops at its first failed clip: the requirements fix uniqueness and one running job, and stopping early keeps the failure reason a single clip.
22. Log lines replace every environment value of eight or more characters, except the Codex_Command, with `[env]`: Requirement 5.7 forbids env values in logs, and the length floor avoids rewriting short words.
23. A full build rewrites the manifest from ten entries and a partial build merges: Requirement 25.5 says exactly ten after a full build and 25.6 says keep the others.
24. The config has an `encoding.extraArgs` list (empty in the real file): there is no other way to make ffmpeg fail inside a test without adding an environment variable that `.env.example` would have to list.
25. Codex timeout defaults to 20 minutes in the config and the process tree is stopped with `taskkill /t /f` on Windows: a `.cmd` wrapper otherwise leaves the real process running.
26. Tests are `tests/camera/*.spec.ts` run by the Playwright runner without a browser, serial per file, with one shared build per file: Requirement 29.16 forbids a second runner and builds are slow.
27. Fonts come from the JetBrains Mono v2.304 release zip, expanded with PowerShell `Expand-Archive`: it is the latest official release and needs no dependency.
28. The scripts are `node tools/camera-mcp/cli.mjs frames` and `... clips`: npm passes arguments after `--` straight through, including `--config`.
29. Validation order is config, arguments, running job, prerequisites, tool check: invalid input is reported as invalid even while a job runs.
30. Results are JSON text, with no `structuredContent`: Requirement 6.8 asks for JSON text, and the smaller surface is easier to test.
31. No dependency is added: `zod` is only the SDK's own, ffmpeg and ffprobe come from `PATH` (no override variable), and everything else is Node built-ins and sharp.
32. `list_media` lists the GIF inside `clips` with `kind: "gif"` and compares times strictly (`clip < frame`): Requirement 6.2 treats the GIF like a clip, and equal times mean not stale (Requirement 6.4).
33. The Codex command string always quotes the Codex_Command and appends only the config arguments: the tool arguments never reach the shell.
34. Batch membership follows the prompt file: Batch 1 `ref_day`, `night_1` to `night_4`; Batch 2 `night_0`, `night_5`, `color_6`; Batch 3 `walk_1`, `walk_3`, `night_6`.
35. A tool check that does not finish in 10 s counts as not found, and the tests that need Codex absent narrow `PATH` to the folder of ffmpeg: this machine may have `codex` on `PATH`.
36. The Output_Frame PNGs are kept lossless between sharp and ffmpeg: it avoids a second lossy step before CRF 22.
