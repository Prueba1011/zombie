# Implementation Plan

Machine notes for every task: run npm as `npm.cmd`; shell output is often lost, so redirect command output to a file under `.tmp/` (git-ignored), wait, then read the file; do not rerun a command only because no output came back. This spec touches only `tools/camera-mcp/`, `tests/camera/`, `assets/fonts/`, `camera-media.config.json`, the `frames` and `clips` scripts in `package.json`, `.gitignore` if needed, and the outputs in `public/cam/`. The server, the scripts and the tasks never write `.kiro/settings/mcp.json`. The eleven real frames in `assets/cam-src/` already exist and are accepted; tests use synthetic frames in a temp project, never the real ones. Commit sub-tasks stage specific paths only, never an environment file other than `.env.example`, with no co-author or tool-attribution lines (local git on `main`, author Cindel Vega already configured).

- [x] 1. Scripts, fonts, config and config loader
  - [x] 1.1 Add the `frames` and `clips` scripts and check prerequisites
    - Re-read `package.json` first. If it does not exist yet, or `sharp` and `@modelcontextprotocol/sdk` are not in `devDependencies`, stop and report: console-foundation installs them (this spec adds no other dependency)
    - Add only `"frames": "node tools/camera-mcp/cli.mjs frames"` and `"clips": "node tools/camera-mcp/cli.mjs clips"`; leave `dev`, `build`, `start` and `test` as they are
    - Check `.gitignore` already excludes `tools/camera-mcp/.work/` and `.env.local`, and excludes none of `assets/cam-src`, `assets/fonts`, `public/cam` or `camera-media.config.json`; edit it only if one of those is wrong
    - Check `.env.example` lists `CODEX_BIN` with the comment "Codex CLI used by the camera MCP server (default: codex)"
    - _Requirements: 1.3, 1.4, 1.7, 8.5, 8.7, 28.2, 28.3_
  - [x] 1.2 Bundle the JetBrains Mono fonts
    - Download `https://github.com/JetBrains/JetBrainsMono/releases/download/v2.304/JetBrainsMono-2.304.zip` into `.tmp/` with `Invoke-WebRequest`, expand it with `Expand-Archive`
    - Copy `JetBrainsMono-Regular.ttf` and `JetBrainsMono-Bold.ttf` (from `fonts/ttf/`) and the `OFL.txt` of the archive into `assets/fonts/`
    - Check the three files exist, the TTFs are not empty and `OFL.txt` starts with the SIL Open Font License header
    - _Requirements: 24.1, 24.2, 28.1_
  - [x] 1.3 Write `camera-media.config.json` at the project root
    - Fill every value of the design's schema: paths, fonts, Codex arguments (`exec --skip-git-repo-check --sandbox workspace-write -`) and `timeoutMinutes` 20, empty `encoding.extraArgs`, OSD texts ("CAM-S6-01  CENTRAL AVE" with two spaces, "2019-03-14 03:00:00"), mode labels, zoom target (633, 372), red push, the three batches with their Input_Frames, the eleven frames with batch, mode and red-push flag (`color_6` only), the frame-to-clip table, the reference GIF definition
    - Write the ten clip sequences in full as ordered steps, with `stepMs` 320 for the five intro clips and 200 for the five loop clips, `zoom` 3.0 on the `color_6` loop hold and on the last hold of `in_5`, and the seven zoom steps 1.15, 1.35, 1.6, 1.9, 2.25, 2.6, 3.0
    - _Requirements: 2.3, 2.4, 2.5, 2.6, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 21.1, 22.1, 17.2_
  - [x] 1.4 Write the config loader and the publish helper (`lib/config.mjs`, `lib/publish.mjs`)
    - Resolve the Project_Root from `--config`, else the working directory, else two levels above the entry file; resolve every config path against it
    - Validate on every load and return the plain errors of the design table: missing file, invalid JSON, missing value, unknown frame, unknown block, and both directions of the frame-to-clip consistency check, each naming the file and the value (or the clip and the frame)
    - `publish(tempFile, finalPath)`: create the folder, rename, and on `EXDEV` copy to a hidden sibling `.part` file and rename it, removing it on failure
    - _Requirements: 2.1, 2.2, 2.7, 2.8, 2.9, 4.9, 23.5_
  - [x] 1.5 Commit: Add camera media config, fonts and scripts
    - Stage `package.json`, `camera-media.config.json`, `assets/fonts/`, `tools/camera-mcp/lib/config.mjs`, `tools/camera-mcp/lib/publish.mjs`, and `.gitignore` only if it changed
    - _Requirements: 28.1_

- [x] 2. Camera server skeleton, job model, tool checks and list_media
  - [x] 2.1 Write the job registry (`lib/jobs.mjs`)
    - Job ids `job-<n>-<4 hex>`, unique and without spaces; states `running`, `succeeded`, `failed`; start and end times in ISO 8601 UTC; jobs kept for the life of the process
    - One running job across both kinds, with the plain error that names its id; a line buffer that returns the last 40 lines and updates while the job runs
    - `redact()` replaces every environment value of eight or more characters, except the value of `CODEX_BIN`, with `[env]` before a line is stored
    - `succeeded` only after every file the job set out to write was published; `failed` carries one plain reason naming every missing or failed file
    - _Requirements: 4.3, 4.4, 4.5, 4.8, 5.1, 5.2, 5.3, 5.4, 5.6, 5.7_
  - [x] 2.2 Write the tool checks (`lib/probe.mjs`)
    - Codex_Command from `process.env.CODEX_BIN` when not empty, else `codex`; never open `.env.local`, never read another source
    - `"<Codex_Command>" --version` through the shell, `ffmpeg -version` and `ffprobe -version` without a shell, each limited to 10 s and counted as not found on timeout or failure
    - The three Missing_Tool_Messages word for word and the three found messages; a spawn helper that collects output line by line for the job log
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.10, 8.1, 8.2, 8.3, 8.4_
  - [x] 2.3 Write `list_media`, `media_status` and the server entry (`lib/tools.mjs`, `server.mjs`)
    - Low-level `Server` from `@modelcontextprotocol/sdk` with `StdioServerTransport`; `tools/list` declares all four tools with JSON Schema inputs; errors are results with `isError: true`
    - `list_media` returns `frames`, `clips` (ten clips and the GIF with `kind`), `tools` and `warnings` as JSON text: existence, ISO modified times, strict `stale` rule, and the three warnings for a missing frame, a stale clip and an unbuilt clip plus each Missing_Tool_Message; it changes no file
    - `media_status` returns id, kind, state, times, log tail, written files for `succeeded`, the reason for `failed`, and `No job with the id <Job_Id>.` for an unknown id
    - Rebind `console.log` to standard error at startup and read the config again on every call; register `generate_frames` and `build_clips` in the listing only when tasks 3.4 and 4.6 wire their handlers
    - _Requirements: 3.6, 4.1, 4.7, 5.1, 5.2, 5.3, 5.5, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 7.7, 2.9_
  - [x] 2.4 Write the test harness (`tests/camera/helpers/`)
    - `makeProject`: a temp project root with a space in its path, a copy of the config, `camera-frames.md` and the fonts, eleven synthetic 1280ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â720 frames made with sharp (flat colors; `color_6` with a red patch at (690, 360) and a white 16 px marker at (633, 372)), and a way to edit the copied config
    - `stubCodex`: a stub executable with a `.cmd` wrapper on Windows that records stdin, working directory and the scratch listing, and acts on `STUB_CODEX_MODE` (`ok`, `fail`, `skip:<name>`, `hang`) and an optional result-size table
    - `startServer`: SDK `Client` over `StdioClientTransport` using `process.execPath`, an explicit `env` (so `PATH` can be emptied or narrowed), `call(tool, args)` and `waitForJob(id)`; plus `probe` (ffprobe JSON), `decodeFrames` (ffmpeg to raw RGB) and region-mean helpers
    - Make sure the Playwright config picks up `tests/camera/*.spec.ts` (re-read `playwright.config.ts`; edit only if these files would be skipped) and that these files request no browser fixture
    - _Requirements: 1.6, 29.1, 29.2, 29.3, 29.4, 29.5, 29.16, 29.17_
  - [x] 2.5 Test the server surface, config errors, list_media and missing tools
    - Registration: start the server the way the Registration_Entry does (`node`, entry file path) with `CODEX_BIN` set to the stub, list tools and check the four names, then call `list_media` on the real project and check eleven frames, ten clips plus the GIF and no file changed
    - Media_Config: a missing file, invalid JSON and an inconsistent table each give an error that names the file and the value and start no job; fixing the file in place applies on the next call without a restart
    - list_media: word-for-word Missing_Tool_Messages for each of Codex, ffmpeg and ffprobe with an emptied `PATH` and `CODEX_BIN` set to a missing name; none of them when the tools are found; `modified` equals the file time; `stale` after `utimes` makes a frame newer; the missing-frame warning; the `.env.local` case with `CODEX_BIN` unset in the server environment and `PATH` narrowed to the folder of ffmpeg, which reports the Codex message with `"codex"`
    - Unknown job id gives the plain error with the id as given
    - _Requirements: 2.7, 2.8, 2.9, 4.1, 5.5, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.9, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 8.2, 8.3, 8.4, 29.5, 29.6, 29.8, 29.15, 29.18_
  - [x] 2.6 Commit: Add the camera MCP server skeleton and its tests
    - Stage `tools/camera-mcp/server.mjs`, `tools/camera-mcp/lib/`, `tests/camera/`
    - _Requirements: 3.2_

- [x] 3. generate_frames: Codex run and frame post-processing
  - [x] 3.1 Read the batch prompts (`lib/prompts.mjs`)
    - Take the text of the first fenced block under the heading that starts with `## Batch <n>`, unchanged apart from line endings normalized to `\n`
    - Plain error naming the file and the heading when the file or the block is missing
    - _Requirements: 9.3, 9.8_
  - [x] 3.2 Validate `generate_frames` calls (`lib/ops.mjs`)
    - `batch` as integer 1, 2 or 3 or a numeric string of the same value; `names` as an optional list; the plain errors for unknown batch, unknown name (listing the batch's frames) and a name from another batch
    - Order: config, arguments, running job, prompt and input frames (only when `names` is omitted and the batch has Input_Frames), then the Codex check with its Missing_Tool_Message; no job on any error
    - _Requirements: 4.2, 4.5, 4.6, 7.8, 9.1, 9.2, 9.4, 9.5, 9.6, 9.7, 9.9_
  - [x] 3.3 Write the Codex runner (`lib/codex.mjs`)
    - Empty or create the Scratch_Folder, copy the Input_Frames (and, with `names`, the named frames that exist), set each copy's modified time to 60 s before the job start
    - Spawn through the shell with the quoted Codex_Command and the config arguments, `cwd` = Scratch_Folder, the Batch_Prompt (plus the closing paragraph listing `names`) on stdin followed by end of input; stream output into the job log line by line
    - Timeout from `codex.timeoutMinutes` stops the process tree (`taskkill /t /f` on Windows) and fails the job with the time limit; a non-zero exit code fails the job with the code and writes no frame; a process that cannot start fails with the Codex Missing_Tool_Message
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10_
  - [x] 3.4 Write the frame post-processing and wire the tool (`lib/frames.mjs`, `lib/tools.mjs`)
    - Accept `<name>.png` from the scratch folder only when it exists, sharp can read it and it is newer than the job start; ignore every other file
    - Center-crop to the largest 16:9 region, resize to 1280ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â720 (Lanczos3), or keep the pixels when already 1280ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â720; write to the system temp folder and publish into the Frame_Folder (created if absent)
    - Unaccepted frames keep their file; any missing result makes the job `failed` with a reason naming each such frame while accepted frames are still written; otherwise `succeeded` with the written files; frames not named stay untouched
    - Register `generate_frames` in the tool listing with its JSON Schema and return `{ jobId, kind, state: "running" }` before the job ends
    - _Requirements: 4.2, 4.9, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 13.1, 13.2_
  - [x] 3.5 Test generate_frames success paths with the stub
    - The call returns a Job_Id and `running` while the stub still sleeps; `media_status` ends `succeeded` and lists the written files
    - The stub receives exactly the fenced block of each batch, runs with the Scratch_Folder as working directory, finds the Input_Frames for batches 2 and 3 and none for batch 1
    - Result images of other sizes and aspect ratios (a table of sizes, sampled with fast-check) become 1280ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â720 PNGs with a center marker still at the center; a 1280ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â720 result keeps its pixels
    - A `names` call regenerates only the named frames, leaves the modified times of the others unchanged, and the stub sees the closing paragraph
    - _Requirements: 4.2, 4.3, 4.8, 5.1, 5.2, 9.3, 10.1, 10.2, 10.3, 10.4, 10.6, 11.3, 11.4, 11.7, 11.9, 13.2, 29.4, 29.7_
  - [x] 3.6 Test generate_frames failures and errors with the stub
    - A stub that exits non-zero gives `failed` and writes no frame; a stub that leaves one frame out gives `failed` naming it and writes the others; a hanging stub with `timeoutMinutes` 0.02 gives `failed` with the time limit
    - Unknown batch, unknown name and a name from another batch give the plain errors word for word; missing Input_Frames for batch 2 give the plain error naming the frames and the batch that makes them; a missing Codex gives the Missing_Tool_Message and no job
    - A second call while the stub hangs gives the running-job error naming the first id; a log line that holds an environment secret printed by the stub does not appear in the log tail
    - _Requirements: 4.5, 4.6, 4.7, 5.4, 5.7, 7.8, 9.4, 9.5, 9.6, 9.9, 10.8, 10.9, 11.6, 29.7_
  - [x] 3.7 Commit: Add the generate_frames tool
    - Stage `tools/camera-mcp/lib/` and `tests/camera/`
    - _Requirements: 1.1_

- [x] 4. Clip builder: finish, building blocks, encoding, manifest and GIF
  - [x] 4.1 Write the seeded random numbers and the source views (`lib/clips/prng.mjs`, `lib/clips/source.mjs`)
    - `fnv1a32("<clip>#<index>")` seeding `mulberry32`
    - Load a frame as raw 1280ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â720 RGB, treat a file of another size as missing with the plain error naming the file and size, apply the red push (red above 60 and 1.7 times green and blue: red ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â1.4 capped at 255, green and blue ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â0.55) to flagged frames, cache the 640ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â360 view (Lanczos3) and the zoom view (crop `1280/f ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â 720/f` centered on (633, 372), clamped, scaled to 640ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â360)
    - _Requirements: 13.3, 15.1, 15.7, 17.1, 17.2, 17.3, 17.4, 17.5, 19.7, 19.8_
  - [x] 4.2 Write the OSD text layers and check the fonts (`lib/clips/osd.mjs`)
    - Render text with sharp's `text` input and the two bundled font files only; keep the alpha, trim to the ink box and recolor in code: `#eeeeee` with a 1 px black shadow offset (1, 1), about 15 px, 10 px from the edges
    - Layers: title (two spaces kept) top left, the frozen stamp top right, bold mode label bottom left, red dot and `REC` beside it, `FRAME 0001` counter bottom right, plus the `NO SIGNAL` (bold, 28 px, centered) and `DAY` (bold) variants; cache layers by text and weight
    - Font check before relying on it: render "IR" in both weights and confirm the bold ink differs from the regular ink, and render the title with one and two spaces and confirm the widths differ by about one character advance; if bold collapses to regular, render each weight in a short child Node process (built-ins only)
    - A missing font file fails with the plain error naming it
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.8, 16.9, 24.3, 24.4, 24.5_
  - [x] 4.3 Write the finish (`lib/clips/finish.mjs`)
    - In the fixed order: 6% fresh gray noise blend, brightness factor within ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â±5%, every third row from the first darkened by 10%, OSD layers composited last; all random values from the Finished_Frame's own PRNG; the GIF variant uses 3% grain
    - _Requirements: 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 15.8_
  - [x] 4.4 Write the building blocks and the sequence expansion (`lib/clips/blocks.mjs`)
    - `hold` (display step per step, remainder on the last frame, optional zoom), `lost` (120 ms frames of noise 0 to 8 on black with `NO SIGNAL`, mode label of the next frame, else the previous), `glitch` (70 ms frames, first half from `from`, four bands 6 to 28 px shifted up to 40 px, 6 px red and blue split, middle frame ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â0.25, no REC), `flash` (ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â2.6 and ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â3.4 of `from`, then `to` ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â0.2, 90 ms each, clamped), `zoom` (one 120 ms frame)
    - Expand a clip's steps into numbered Finished_Frame descriptors with the Frame_Counter starting at 1; REC is on when the counter is odd and the block is not a glitch; each descriptor takes the mode label of its own source frame
    - _Requirements: 16.5, 16.6, 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.9, 19.10, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7_
  - [x] 4.5 Write the encoder (`lib/clips/encode.mjs`)
    - Temp folder `camera-clips-*` under `os.tmpdir()` created at job start and removed in a `finally`; render each Finished_Frame once as a PNG and copy it for every Output_Frame it covers (count `round(total/40)`, frame `k` shows the Finished_Frame whose interval contains `40ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â·k` ms)
    - `ffmpeg` via `spawn` with an argument array (no shell): `-framerate 25`, numbered PNG input, `-an`, `libx264 -preset medium -crf 22 -pix_fmt yuv420p -r 25 -threads 1`, bitexact flags, `-map_metadata -1`, `-movflags +faststart`, then `encoding.extraArgs`; stream its output into the job log; measure the duration with ffprobe in whole milliseconds
    - A non-zero ffmpeg exit fails the job with a reason that names the clip and leaves the earlier file unchanged
    - _Requirements: 1.2, 1.6, 14.8, 20.9, 20.10, 23.1, 23.2, 23.3, 23.4, 23.5, 23.6_
  - [x] 4.6 Write the manifest, validate `build_clips` calls and wire the job (`lib/clips/manifest.mjs`, `lib/ops.mjs`, `lib/tools.mjs`)
    - `clips` optional list (`ref_day` names the GIF); plain errors for an unknown clip (listing valid names), missing or wrong-size frames (naming the frames and the clips that need them), a missing font file, and missing ffmpeg or ffprobe; no job on any error
    - Build clips in config order and the GIF last; after each clip publish the MP4, compute `v` (first 8 hex of the SHA-256 of the published bytes), merge the entry into the manifest and publish it before the next clip; a full build rewrites exactly ten entries, a partial build keeps the others, a missing manifest is created
    - Register `build_clips` in the tool listing; the job body reads sequences only from the config
    - _Requirements: 1.5, 4.2, 4.5, 4.6, 7.9, 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.9, 20.8, 22.2, 22.3, 25.1, 25.2, 25.3, 25.4, 25.5, 25.6, 25.7, 25.8, 25.9, 25.10, 25.11, 26.1, 26.3_
  - [x] 4.7 Write the reference GIF (`lib/clips/gif.mjs`) and wire it into the build
    - Six frames of `ref_day` at 640ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â360 with grain 3%, brightness variation, scanlines and OSD: title top left, stamp top right (`2026-11-27 14:02:11` for frames 1 to 4, `...:12` for 5 and 6), `FRAME 0001` to `0006` bottom right, bold `DAY` bottom left, no REC
    - Stack the frames as one raw image and write the GIF with sharp (`delay` 160 ms each, `loop` 0) through the temp folder and `publish`; add no manifest entry
    - _Requirements: 14.7, 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 26.2_
  - [x] 4.8 Commit: Add the clip builder and the build_clips tool
    - Stage `tools/camera-mcp/lib/`
    - _Requirements: 1.2_
  - [x] 4.9 Test build_clips outputs and the manifest
    - One shared build of all clips on synthetic frames, then: ten MP4 files, the GIF and the manifest exist; per MP4 the codec `h264`, `yuv420p`, 640ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â360, `25/1`, no audio stream; `moov` before `mdat`; durations within 100 ms of 5920, 2420, 2520, 8100, 4510 and 2000 (five loop clips)
    - Manifest has exactly the ten names, each `durationMs` equals the ffprobe duration in whole milliseconds, each `v` equals the first 8 hex of the SHA-256 of the file
    - A second build of unchanged frames keeps every `v`; changing `night_2` changes `v` for `in_0`, `in_1`, `night_2` only; a build with `["night_3"]` rewrites only `night_3.mp4` and its entry
    - _Requirements: 14.2, 14.6, 20.9, 22.3, 23.1, 23.2, 25.1, 25.3, 25.4, 25.5, 25.6, 25.8, 25.9, 26.1, 26.3, 29.9_
  - [x] 4.10 Test the finish and the building blocks on decoded frames
    - On flat-color frames: scanline rows darker by about 10% away from the OSD (mean ratio band 0.82 to 0.96); noise differs from one Finished_Frame to the next; brightness within 5% of the source plus the other effects; light pixels in the four OSD boxes; the REC box lit and unlit on consecutive hold frames and unlit across a glitch
    - The darkest Output_Frame of the `in_0` glitch lies inside the window of its middle Finished_Frame at about 25% of the frames around it; in `in_5` the two flash frames are brighter than the source and the next is darker; the marker at (633, 372) covers a larger area at each zoom step; the red patch of `color_6` keeps green and blue below 40% of red in the written clip; lost frames of `in_0` have a mean below 20 and differ from hold frames
    - _Requirements: 15.3, 15.4, 15.5, 15.6, 16.2, 16.3, 16.4, 16.5, 16.6, 17.5, 18.5, 19.4, 19.5, 19.6, 19.7, 29.10_
  - [x] 4.11 Test the reference GIF
    - Read `ref_day.gif` with sharp: 6 pages, 160 ms for each page, endless loop, 640ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â360; the manifest has no `ref_day` entry
    - _Requirements: 21.1, 21.6, 21.7, 29.11_
  - [x] 4.12 Test build_clips failures and temporary files
    - Unknown clip; missing frames named together with the clips that need them; a missing font file named; ffmpeg or ffprobe not found with an emptied `PATH`; an ffmpeg failure forced with `encoding.extraArgs` `["-vf", "no_such_filter"]` that leaves the earlier clip file byte-identical
    - With `TEMP`, `TMP` and `TMPDIR` of the server set to a test folder: a `camera-clips-*` folder appears during the job, the folder is empty after success and after failure, and the project root holds no file besides the outputs and the scratch folder
    - _Requirements: 7.9, 14.3, 14.4, 14.5, 14.8, 23.4, 23.5, 29.12, 29.13_
  - [x] 4.13 Commit: Test the clip builder through the camera tools
    - Stage `tests/camera/`
    - _Requirements: 29.1_

- [x] 5. Scripts `frames` and `clips`
  - [x] 5.1 Write the command line entry (`cli.mjs`)
    - `frames -- <batch> [names...]` and `clips -- [clip...]` call the same operations as the tools, await the job and print each log line as it arrives; `--config <path>` accepted by both
    - On `succeeded` print `Written files:` and the relative paths, exit 0; on `failed` or a plain error print the reason, exit 1; `frames` without a batch prints `Usage: npm run frames -- <batch: 1, 2 or 3> [frame names...]`, starts no job, exit 1
    - _Requirements: 1.5, 27.1, 27.2, 27.3, 27.4, 27.5, 27.6, 27.7, 27.8_
  - [x] 5.2 Test the scripts
    - Run `npm.cmd run clips -- --config <temp config>` and `npm.cmd run frames -- 1 --config <temp config>` with `CODEX_BIN` set to the stub: exit code 0 and the written paths printed
    - A failing stub gives exit code 1 and the plain reason; a missing frame for `clips` gives exit code 1 and the plain error; `npm run frames` without a batch prints the usage line and exits 1
    - _Requirements: 27.5, 27.6, 27.7, 27.8, 29.14_
  - [x] 5.3 Commit: Add the frames and clips scripts
    - Stage `tools/camera-mcp/cli.mjs`, `tests/camera/`
    - _Requirements: 27.1_

- [x] 6. Real media, spot-check and hand-off
  - [x] 6.1 Check the eleven real frames against the Acceptance_List
    - Open every frame in `assets/cam-src/` and check it against the list in `assets/prompts/camera-frames.md` (same pole, box, fence and doors; head and shoulders hide the box in `night_3`; face and two glints in `night_4`; machete in `walk_1` and `night_5`; figure smaller in `walk_1`, `night_5`, `walk_3`; readable red "S7" with drips and no person in `color_6`; no text on any frame); note that the sensor box sits at about (650, 327), inside the zoom crop at factor 3.0
    - Confirm each file is a PNG of 1280ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â720, and that no frame fails; if one does, report it instead of regenerating (the frames were accepted earlier)
    - _Requirements: 12.2, 12.3, 12.5, 13.1, 13.2, 13.4_
  - [x] 6.2 Build all clips, the GIF and the manifest from the real frames
    - Run `npm.cmd run clips > .tmp/clips-build.txt 2>&1` from the project root, wait, read the file; the script exits 0
    - Check with ffprobe that the ten files in `public/cam/` are H.264, `yuv420p`, 640ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â360, 25 fps, without audio, with durations matching Requirement 20.9; check `public/cam/manifest.json` has exactly ten entries and `public/cam/ref_day.gif` exists; run `list_media` through the same code path (a short script call or the server) and check nothing is stale
    - _Requirements: 12.4, 14.2, 20.9, 25.5, 26.1, 26.2, 26.3, 27.3, 27.5, 28.4_
  - [x] 6.3 Spot-check the clips by looking at them
    - With ffmpeg extract a few frames of each kind into `.tmp/spot/` (for example one frame of `in_0` during `lost`, one during a glitch, one hold frame, one flash frame and one zoom frame of `in_5`, one frame of `night_4` and of `color_6`, and the GIF frames) and open each image
    - Check: OSD texts and position, scanlines, grain, blinking REC on alternate frames, no REC in a glitch, the red staying red in `color_6`, the sensor box visible in the zoom, `DAY` and the stamp on the GIF, no text that holds "ZOMBIE"
    - If something is wrong, fix the builder or the config, add or adjust the test that covers it, rerun task 6.2 and look again
    - _Requirements: 15.5, 16.2, 16.3, 16.4, 16.5, 16.9, 17.5, 19.3, 19.7, 21.2, 21.4_
  - [x] 6.4 Commit: Add the camera clips, reference GIF and manifest
    - Stage `public/cam/` only
    - _Requirements: 28.1, 28.4_
  - [x] 6.5 Prepare the hand-off message with the Registration_Entry
    - Confirm by search that no file under `tools/` or `tests/` writes `.kiro/settings/mcp.json`
    - Put the exact JSON of the `camera` entry (command `node`, path of `tools/camera-mcp/server.mjs`, `--config` with the path of `camera-media.config.json`, and only `CODEX_BIN` = `codex` in `env`) in the final message, as written in the design, and tell the user to paste it under `mcpServers` in `.kiro/settings/mcp.json`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 3.8_
  - [x] 6.6 Final checkpoint
    - Run `npm.cmd test > .tmp/test-final.txt 2>&1` and `npm.cmd run build > .tmp/build-final.txt 2>&1`, wait and read both files; the camera tests pass without sound or extra output, and the build succeeds with no start of Codex, ffmpeg or the clip builder
    - If anything fails, fix it and rerun; ask the user only if a failure outside this spec's files blocks the run
    - _Requirements: 8.7, 29.16, 29.17_

## Notes

- Console-foundation, haunt-engine, site-camera and field-chat may be implemented before or in parallel with this spec. This spec only needs `package.json`, the approved dependencies and the Playwright setup from console-foundation; it adds no dependency.
- Tests of this spec are never optional: each test task follows the feature it checks, and none of them calls the real Codex or touches `assets/cam-src/` or `public/cam/` of the real project.
- The real build in task 6.2 runs through the `clips` script, because Kiro cannot call the `camera` server until the user pastes the Registration_Entry into `.kiro/settings/mcp.json`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["1.3"] },
    { "id": 2, "tasks": ["1.4"] },
    { "id": 3, "tasks": ["1.5"] },
    { "id": 4, "tasks": ["2.1", "2.2"] },
    { "id": 5, "tasks": ["2.3"] },
    { "id": 6, "tasks": ["2.4"] },
    { "id": 7, "tasks": ["2.5"] },
    { "id": 8, "tasks": ["2.6"] },
    { "id": 9, "tasks": ["3.1"] },
    { "id": 10, "tasks": ["3.2"] },
    { "id": 11, "tasks": ["3.3"] },
    { "id": 12, "tasks": ["3.4"] },
    { "id": 13, "tasks": ["3.5", "3.6"] },
    { "id": 14, "tasks": ["3.7"] },
    { "id": 15, "tasks": ["4.1", "4.2"] },
    { "id": 16, "tasks": ["4.3"] },
    { "id": 17, "tasks": ["4.4"] },
    { "id": 18, "tasks": ["4.5"] },
    { "id": 19, "tasks": ["4.6"] },
    { "id": 20, "tasks": ["4.7"] },
    { "id": 21, "tasks": ["4.8"] },
    { "id": 22, "tasks": ["4.9", "4.10", "4.11", "4.12"] },
    { "id": 23, "tasks": ["4.13"] },
    { "id": 24, "tasks": ["5.1"] },
    { "id": 25, "tasks": ["5.2"] },
    { "id": 26, "tasks": ["5.3"] },
    { "id": 27, "tasks": ["6.1"] },
    { "id": 28, "tasks": ["6.2"] },
    { "id": 29, "tasks": ["6.3"] },
    { "id": 30, "tasks": ["6.4"] },
    { "id": 31, "tasks": ["6.5"] },
    { "id": 32, "tasks": ["6.6"] }
  ]
}
```
