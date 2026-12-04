# Requirements Document

## Introduction

This document covers the camera media pipeline of the DataOps console, the internal data operations web app of a community air-quality network in west and south Fresno, California. The pipeline makes the media of the S6 site camera CAM-S6-01 on the development machine: the eleven source frames in `assets/cam-src/`, the ten MP4 clips and the reference GIF in `public/cam/`, and the file `public/cam/manifest.json`. The pipeline has three parts: the camera MCP server that Kiro calls, the clip builder that turns the frames into clips, and the npm scripts `frames` and `clips` that run the same jobs from a terminal.

The source of truth for copy, numbers, IDs, timings and order is BRIEF.md in the repository root (section 7 for the frames, the clip recipe, the building blocks, the clips, the encoding and the manifest; section 14 for the camera MCP server; sections 13, 15 and 16 for tests, repository and deliverables). The frame prompts and the acceptance list are in `assets/prompts/camera-frames.md`. This feature is the fifth of five specs:

1. **console-foundation** (approved): the scaffold, the Store, the data and Validator modules, the Router, the Shell, every Page, the visual system and the Reference_Frame tile. The scripts `dev`, `build`, `start` and `test` and the entry `CODEX_BIN` in `.env.example` belong to console-foundation Requirement 3.
2. **haunt-engine** (approved): the Record_Door, Tension, the Escalation_Ladder and the Timer_Scheduler.
3. **site-camera** (approved): the stages, the Live_Feed, the intros and the safety timer, the `?v=` on clip URLs, the Video_Analytics_List, the visual check and the Camera_Alert.
4. **field-chat** (approved): the Luis chat widget and the field chat route.
5. **camera-media-pipeline** (this spec).

The pipeline provides files and a manifest. How the Console plays the clips (the video elements, the intros, the safety timer, the `?v=` parameter and the behavior when a clip or a manifest entry is missing) belongs to site-camera and is not repeated here. The pipeline runs only on the development machine. The deployed site serves the committed files as they are.

The pipeline specifies no other MCP server, no hook, no agent and no power.

## Glossary

The terms of console-foundation and site-camera keep their meaning in this document: Console, Reference_Frame, Clip, Intro_Clip, Hold_Clip, Manifest and Site_Camera. The terms below are added by this feature.

- **Camera_Server**: The camera MCP server in the folder `tools/camera-mcp/`.
- **Tool**: One of the four MCP tools of the Camera_Server: `generate_frames`, `build_clips`, `media_status` and `list_media`.
- **Client**: A program that calls the Tools through the MCP protocol, such as Kiro or a test.
- **Media_Config**: The JSON file `camera-media.config.json` that holds every project-specific value of the pipeline.
- **Project_Root**: The folder that holds the Media_Config. Every relative path in this document and in the Media_Config resolves against the Project_Root.
- **Development_Machine**: The computer on which Kiro writes and runs the pipeline.
- **Job**: A run of `generate_frames` or `build_clips` that the Camera_Server starts and tracks.
- **Job_Id**: The text that identifies a Job.
- **Job_State**: One of `running`, `succeeded` and `failed`.
- **Log_Tail**: The last 40 lines of the log of a Job.
- **Frame**: One of the eleven 1280×720 PNG files `ref_day`, `night_0`, `night_1`, `night_2`, `night_3`, `night_4`, `night_5`, `night_6`, `walk_1`, `walk_3` and `color_6`.
- **Frame_Folder**: The folder `assets/cam-src/`.
- **Batch**: One of the three groups of Frames that `assets/prompts/camera-frames.md` generates in order: Batch 1 (`ref_day`, `night_1`, `night_2`, `night_3`, `night_4`), Batch 2 (`night_0`, `night_5`, `color_6`) and Batch 3 (`walk_1`, `walk_3`, `night_6`).
- **Batch_Prompt**: The text in the first fenced block under the heading of a Batch in `assets/prompts/camera-frames.md`.
- **Input_Frames**: The Frames that a Batch copies into the Scratch_Folder before the Codex run: for Batch 2 `ref_day`, `night_1`, `night_2`, `night_3` and `night_4`; for Batch 3 `night_0`, `night_4` and `night_5`; none for Batch 1.
- **Scratch_Folder**: The folder `tools/camera-mcp/.work/`, in which Codex runs.
- **Codex**: The Codex command-line program that generates the images.
- **Codex_Command**: The executable that the Camera_Server starts for Codex: the value of `CODEX_BIN` in the environment of the Camera_Server process, or `codex` when `CODEX_BIN` is empty or not set in that environment.
- **Registration_Entry**: The JSON entry named `camera` for the Camera_Server that the user pastes into the workspace MCP configuration file `.kiro/settings/mcp.json`.
- **Frame_Generator**: The part of the Camera_Server that runs `generate_frames`.
- **Clip_Builder**: The Node program that turns the Frames into the Clips, the Reference_GIF and the Manifest.
- **Clip_Folder**: The folder `public/cam/`.
- **Reference_GIF**: The file `public/cam/ref_day.gif`.
- **Finished_Frame**: One image that a Building_Block produces, with the Finish applied and its own display time.
- **Output_Frame**: One frame of the encoded video at 25 fps, which lasts 40 ms.
- **Building_Block**: One of `hold`, `glitch`, `lost`, `flash` and `zoom`.
- **Finish**: The sequence of grain, brightness variation, scanlines and OSD that every Finished_Frame receives.
- **OSD**: The on-screen text of a Finished_Frame.
- **Frozen_Stamp**: The text "2019-03-14 03:00:00" in the top right of the OSD.
- **Mode_Label**: The text "IR" or "COLOR" in the bottom left of the OSD.
- **Frame_Counter**: The text "FRAME " followed by four digits in the bottom right of the OSD.
- **Hold_Loop_Clip**: One of the five Clips `night_2`, `night_3`, `night_4`, `night_6` and `color_6`.
- **Content_Hash**: The `v` value of a Manifest entry.
- **Acceptance_List**: The list under "Acceptance check for each batch" in `assets/prompts/camera-frames.md`.
- **Stub_Codex**: A test executable that stands in for Codex.
- **Missing_Tool_Message**: The plain sentence that a Tool returns when Codex, ffmpeg or ffprobe is not found.

## Requirements

### Requirement 1: Location, scripts and dependencies

**User Story:** As a developer, I want the pipeline in fixed places with fixed commands, so that Kiro, a terminal and the tests all run the same code.

#### Acceptance Criteria

1. THE Camera_Server SHALL live in the folder `tools/camera-mcp/` and run as a Node program.
2. THE Clip_Builder SHALL be a Node program that uses `sharp` for image work and ffmpeg for encoding.
3. THE pipeline SHALL declare `sharp` and the MCP software development kit that the Camera_Server and the tests use as development dependencies in `package.json`.
4. THE pipeline SHALL provide the npm scripts `frames` and `clips`.
5. THE Camera_Server, the script `frames` and the script `clips` SHALL run the same Job code, so that a Job started from a Tool and the same Job started from a script write the same files.
6. THE pipeline SHALL work when the Project_Root path, the Scratch_Folder path and the system temp folder path contain spaces.
7. THE pipeline SHALL leave the scripts `dev`, `build`, `start` and `test` to console-foundation and SHALL add no other script.

### Requirement 2: Media_Config

**User Story:** As a developer, I want every project-specific value in one config file, so that the Camera_Server can work in other projects too.

#### Acceptance Criteria

1. THE Camera_Server SHALL read the Media_Config as a JSON file named `camera-media.config.json` in the Project_Root.
2. WHERE a `--config <path>` argument is given to the Camera_Server or to a script, THE pipeline SHALL read the Media_Config from that path and use the folder of that file as the Project_Root.
3. THE Media_Config SHALL hold these values: the OSD texts and the Frozen_Stamp, the Mode_Labels, the zoom target, the Frame list with the Batch, the Mode_Label and the red-push flag of each Frame, the frame-to-clip table, the clip sequences, the definition of the Reference_GIF, the paths of the Frame_Folder, the Clip_Folder, the Scratch_Folder, the prompt file, the font folder and the Manifest, and the arguments that follow the Codex_Command.
4. THE Media_Config of this project SHALL hold the values of BRIEF section 7: the OSD texts "CAM-S6-01  CENTRAL AVE" (with two spaces) and "2019-03-14 03:00:00", the Mode_Labels "IR" and "COLOR", the zoom target (633, 372), the eleven Frames, the frame-to-clip table of Requirement 22 and the clip sequences of Requirement 20.
5. THE Media_Config SHALL express each clip sequence as an ordered list of steps, each step naming a Building_Block and its parameters.
6. THE Media_Config SHALL hold the display step of a hold as a parameter of the hold step, with 320 ms for the intro Clips and 200 ms for the Hold_Loop_Clips.
7. IF the Media_Config is missing, is not valid JSON, lacks a required value, names a Frame that is not in the Frame list, or names a Building_Block that does not exist, THEN THE Camera_Server SHALL return a plain error that names the file and the value, and SHALL start no Job.
8. IF the frame-to-clip table lists a Frame for a Clip whose sequence does not use that Frame, or a clip sequence uses a Frame that the table does not list for that Clip, THEN THE Camera_Server SHALL return a plain error that names the Clip and the Frame, and SHALL start no Job.
9. WHEN a Tool is called, THE Camera_Server SHALL read the Media_Config again, so that a changed Media_Config applies without a restart.

### Requirement 3: Registration entry of the Camera_Server for Kiro

**User Story:** As the developer who works with Kiro, I want the exact registration entry for the Camera_Server, so that I can paste it into the workspace MCP configuration and Kiro can call the Tools.

#### Acceptance Criteria

1. THE pipeline SHALL provide the Registration_Entry under the server name `camera`, for the user to paste into the workspace MCP configuration file `.kiro/settings/mcp.json`.
2. THE Registration_Entry SHALL use the standard input and output transport of the MCP protocol, with the command `node` and the path of the Camera_Server entry file as its argument.
3. THE Registration_Entry SHALL start the Camera_Server with the Project_Root as its working directory.
4. THE Registration_Entry SHALL pass `CODEX_BIN` in its `env` object with the value `codex`, the Codex command on the PATH (a full path to the Codex executable also works), and SHALL contain no other environment value, no key and no token.
5. THE Registration_Entry SHALL register no other MCP server.
6. WHEN the Camera_Server starts, THE Camera_Server SHALL write only MCP protocol messages to its standard output and SHALL write its diagnostic text to its standard error.
7. WHEN the Camera_Server exists, THE delivery SHALL include the exact JSON of the Registration_Entry in the final hand-off message, so that the user can paste it into `.kiro/settings/mcp.json`.
8. THE Camera_Server and the pipeline code SHALL NOT write the file `.kiro/settings/mcp.json`.

### Requirement 4: Jobs and the Tool interface

**User Story:** As a client, I want long tools to start a job and answer at once, so that image generation and clip builds that take minutes never block the call.

#### Acceptance Criteria

1. THE Camera_Server SHALL provide the four Tools `generate_frames`, `build_clips`, `media_status` and `list_media`.
2. WHEN `generate_frames` or `build_clips` is called with valid arguments, THE Camera_Server SHALL start a Job and return the Job_Id and the Job_State `running` before the Job finishes.
3. THE Camera_Server SHALL give each Job a Job_Id that is unique within the run of the Camera_Server and contains no space.
4. THE Camera_Server SHALL keep every Job and its result for as long as the Camera_Server runs.
5. WHILE a Job is `running`, WHEN `generate_frames` or `build_clips` is called, THE Camera_Server SHALL start no second Job and SHALL return a plain error that names the Job_Id of the running Job.
6. IF the arguments of `generate_frames` or `build_clips` are not valid, THEN THE Camera_Server SHALL return a plain error that states the problem and the valid values, and SHALL start no Job.
7. THE Camera_Server SHALL mark each error that a Tool returns as an error result of the MCP protocol.
8. WHEN a Job ends, THE Camera_Server SHALL set its Job_State to `succeeded` or to `failed`, and SHALL set it to `succeeded` only WHEN every file that the Job set out to write has been written.
9. WHEN the Camera_Server writes a file for a Job, THE Camera_Server SHALL replace an existing file only after the new file is complete, so that a Job that fails leaves the earlier file unchanged.

### Requirement 5: media_status

**User Story:** As a client, I want to ask what a job is doing and what it wrote, so that I can wait for a job and read its result.

#### Acceptance Criteria

1. WHEN `media_status` is called with the Job_Id of a Job, THE Camera_Server SHALL return the Job_Id, the Job kind (`generate_frames` or `build_clips`), the Job_State, the start time, the end time WHEN the Job has ended, and the Log_Tail.
2. WHEN `media_status` is called for a Job with the Job_State `succeeded`, THE Camera_Server SHALL return the list of the files that the Job wrote, as paths relative to the Project_Root with forward slashes.
3. WHEN `media_status` is called for a Job with the Job_State `failed`, THE Camera_Server SHALL return a plain sentence that states the reason and names every missing or failed file.
4. THE Log_Tail SHALL hold the last 40 lines of the output that the Job wrote to its log, with the output of Codex, ffmpeg and ffprobe included.
5. IF `media_status` is called with a Job_Id that no Job has, THEN THE Camera_Server SHALL return the plain error "No job with the id <Job_Id>." with the Job_Id as given.
6. WHILE a Job is `running`, THE Camera_Server SHALL update the Log_Tail as the Job writes lines.
7. THE Camera_Server SHALL leave the log lines of a Job free of every value of the environment except the name of the Codex_Command.

### Requirement 6: list_media inventory

**User Story:** As a client, I want a list of the frames and clips with their times, so that I can see what exists and what is out of date.

#### Acceptance Criteria

1. WHEN `list_media` is called, THE Camera_Server SHALL return, for each of the eleven Frames, its name, its path, whether the file exists and the modified time of the file in ISO 8601 UTC.
2. WHEN `list_media` is called, THE Camera_Server SHALL return, for each of the ten Clips and for the Reference_GIF, its name, its path, whether the file exists, the modified time of the file in ISO 8601 UTC and whether the file is stale.
3. THE Camera_Server SHALL call a Clip or the Reference_GIF stale WHEN the file exists and its modified time is earlier than the modified time of at least one Frame that the frame-to-clip table lists for that Clip.
4. WHEN a Clip exists and every Frame of that Clip is older than or as old as the Clip, THE Camera_Server SHALL return the Clip as not stale.
5. WHEN a Frame that the frame-to-clip table lists for a Clip does not exist, THE Camera_Server SHALL return that Clip as not stale and SHALL add a plain warning that names the missing Frame and states that the Clip cannot be compared or built.
6. WHEN a stale Clip exists, THE Camera_Server SHALL add a plain warning that names the Clip and the newer Frame and states that the Clip needs a rebuild with `build_clips`.
7. WHEN a Clip does not exist and every Frame of that Clip exists, THE Camera_Server SHALL add a plain warning that names the Clip and states that the Clip is not built.
8. THE Camera_Server SHALL return the result of `list_media` as JSON text with the fields `frames`, `clips`, `tools` and `warnings`.
9. THE Camera_Server SHALL change no file when `list_media` is called.

### Requirement 7: Missing tools

**User Story:** As a developer, I want a plain sentence when Codex, ffmpeg or ffprobe is missing, so that I know what to install and what is blocked.

#### Acceptance Criteria

1. WHEN `list_media` is called, THE Camera_Server SHALL check Codex by running the Codex_Command with the argument `--version` through the shell, and SHALL check ffmpeg and ffprobe by running each with the argument `-version`.
2. THE Camera_Server SHALL return the result of each check in the field `tools` with the name of the tool, whether the tool was found and a plain message.
3. IF Codex is not found, THEN THE Camera_Server SHALL return the Missing_Tool_Message "Codex was not found (looked for "<Codex_Command>"). generate_frames cannot run until Codex is installed or CODEX_BIN points to it." with the Codex_Command in place of "<Codex_Command>".
4. IF ffmpeg is not found, THEN THE Camera_Server SHALL return the Missing_Tool_Message "ffmpeg was not found on the PATH. build_clips cannot run until ffmpeg is installed."
5. IF ffprobe is not found, THEN THE Camera_Server SHALL return the Missing_Tool_Message "ffprobe was not found on the PATH. build_clips cannot run until ffprobe is installed."
6. WHEN a tool is found, THE Camera_Server SHALL return a message that states that the tool was found.
7. THE Camera_Server SHALL add each Missing_Tool_Message to the field `warnings` of the result of `list_media`.
8. IF `generate_frames` is called while Codex is not found, THEN THE Camera_Server SHALL return the Missing_Tool_Message for Codex as a plain error and start no Job.
9. IF `build_clips` is called while ffmpeg or ffprobe is not found, THEN THE Camera_Server SHALL return the Missing_Tool_Message for each missing tool as a plain error and start no Job.
10. THE Camera_Server SHALL finish each check within 10 s and SHALL treat a check that does not finish as a tool that is not found.

### Requirement 8: Environment and CODEX_BIN

**User Story:** As a developer, I want the Codex executable to come from my environment, so that I can point the pipeline at the right Codex on Windows.

#### Acceptance Criteria

1. THE Camera_Server SHALL take the Codex_Command from the environment variable `CODEX_BIN` of the Camera_Server process WHEN that variable is set and not empty.
2. THE Camera_Server SHALL NOT open the file `.env.local`.
3. THE Camera_Server SHALL read `CODEX_BIN` from no source other than the environment of the Camera_Server process.
4. IF `CODEX_BIN` is not set or is empty in the environment of the Camera_Server process, THEN THE Camera_Server SHALL use `codex` as the Codex_Command.
5. THE `.env.example` file SHALL list `CODEX_BIN` with the comment "Codex CLI used by the camera MCP server (default: codex)", as console-foundation Requirement 3 defines.
6. THE pipeline SHALL need Codex, ffmpeg and ffprobe only on the Development_Machine.
7. THE scripts `dev`, `build`, `start` and `test`, and a deployment to Vercel, SHALL not start the Frame_Generator or the Clip_Builder.

### Requirement 9: generate_frames arguments and batches

**User Story:** As a developer, I want to name a batch and optionally some frames, so that I can generate the first set and regenerate single frames later.

#### Acceptance Criteria

1. THE Tool `generate_frames` SHALL take the argument `batch` as the integer 1, 2 or 3, and SHALL accept a numeric string of the same value.
2. THE Tool `generate_frames` SHALL take the optional argument `names` as a list of Frame names.
3. THE Frame_Generator SHALL read the Batch_Prompt of a Batch as the text in the first fenced block under the heading that starts with "## Batch " followed by the number of the Batch in the prompt file of the Media_Config, and SHALL pass that text unchanged.
4. IF `batch` is not 1, 2 or 3, THEN THE Camera_Server SHALL return the plain error "Unknown batch "<batch>". Valid batches are 1, 2 and 3." with the value as given, and SHALL start no Job.
5. IF `names` holds a name that is not one of the eleven Frames, THEN THE Camera_Server SHALL return a plain error that names the unknown Frame and lists the Frames of the Batch, and SHALL start no Job.
6. IF `names` holds a Frame that does not belong to the Batch, THEN THE Camera_Server SHALL return a plain error that names the Frame, the Batch and the Frames of the Batch, and SHALL start no Job.
7. WHEN `names` is omitted or is an empty list, THE Frame_Generator SHALL generate every Frame of the Batch.
8. IF the prompt file does not exist or holds no fenced block under the heading of the Batch, THEN THE Camera_Server SHALL return a plain error that names the file and the heading, and SHALL start no Job.
9. WHEN `names` is omitted and a Batch needs Input_Frames, THE Camera_Server SHALL check before it starts the Job that every Input_Frame exists in the Frame_Folder, and IF an Input_Frame is missing, THEN THE Camera_Server SHALL return a plain error that names the missing Frames and the Batch that makes them, and SHALL start no Job.

### Requirement 10: generate_frames run

**User Story:** As a developer, I want Codex to run in a scratch folder with the batch prompt on its standard input, so that generation is repeatable and never touches the real frames until a result is checked.

#### Acceptance Criteria

1. WHEN a Job of `generate_frames` starts, THE Frame_Generator SHALL empty the Scratch_Folder, creating the Scratch_Folder WHEN it does not exist.
2. WHEN a Job of `generate_frames` starts for Batch 2 or Batch 3 without `names`, THE Frame_Generator SHALL copy the Input_Frames of the Batch from the Frame_Folder into the Scratch_Folder under their own file names, before Codex starts.
3. WHEN a Job of `generate_frames` starts with `names`, THE Frame_Generator SHALL copy into the Scratch_Folder the Input_Frames of the Batch and every named Frame that exists in the Frame_Folder, under their own file names, before Codex starts.
4. THE Frame_Generator SHALL start the Codex_Command through the shell, so that a `.cmd` wrapper on Windows runs, with the arguments of the Media_Config after the Codex_Command, with the Scratch_Folder as its working directory, and with the Batch_Prompt written to its standard input followed by the end of the input.
5. THE Frame_Generator SHALL quote the Codex_Command so that a path that contains spaces runs.
6. WHEN `names` is given, THE Frame_Generator SHALL append to the Batch_Prompt a closing paragraph that states that only the named files are to be regenerated by editing the existing file of the same name in the current folder, and that lists the names.
7. WHILE Codex runs, THE Frame_Generator SHALL write the output of Codex to the log of the Job line by line.
8. IF Codex does not end within the number of minutes that the Media_Config sets, THEN THE Frame_Generator SHALL stop Codex and set the Job_State to `failed` with a plain reason that states the time limit.
9. IF Codex ends with an exit code other than 0, THEN THE Frame_Generator SHALL set the Job_State to `failed` with a plain reason that states the exit code, and SHALL write no file to the Frame_Folder.
10. IF the Codex_Command cannot be started, THEN THE Frame_Generator SHALL set the Job_State to `failed` with the Missing_Tool_Message for Codex.

### Requirement 11: generate_frames results

**User Story:** As a developer, I want every generated image cropped and resized to the frame size and put in place, and every failure reported by name, so that a bad run is easy to see and repair.

#### Acceptance Criteria

1. WHEN Codex ends with the exit code 0, THE Frame_Generator SHALL look in the Scratch_Folder for the file `<name>.png` of each Frame that the Job set out to generate.
2. THE Frame_Generator SHALL accept a file as the result for a Frame only WHEN the file exists, is a readable image, and has a modified time later than the start of the Job.
3. WHEN a result file is accepted, THE Frame_Generator SHALL center-crop the image to the largest region with the aspect ratio 16:9, resize that region to 1280×720 and write it as the PNG file `<name>.png` in the Frame_Folder.
4. WHEN an accepted image already has the size 1280×720, THE Frame_Generator SHALL write the pixels of the image unchanged.
5. THE Frame_Generator SHALL create the Frame_Folder WHEN the Frame_Folder does not exist.
6. IF a Frame has no accepted result file, THEN THE Frame_Generator SHALL set the Job_State to `failed` with a plain reason that names each such Frame, SHALL write the accepted Frames of the Job to the Frame_Folder, and SHALL leave the existing file of each Frame without an accepted result unchanged.
7. WHEN every Frame that the Job set out to generate has an accepted result, THE Frame_Generator SHALL set the Job_State to `succeeded` and list the written files.
8. THE Frame_Generator SHALL write to the Frame_Folder only files named after the eleven Frames, and SHALL ignore every other file that Codex leaves in the Scratch_Folder.
9. WHEN `names` is given, THE Frame_Generator SHALL leave every Frame that is not named unchanged in the Frame_Folder, including its modified time.

### Requirement 12: Delivery of the frames, batch by batch

**User Story:** As the owner of the project, I want every frame checked and repaired before the next batch, so that the clips are built from frames that pass the acceptance list.

#### Acceptance Criteria

1. THE pipeline SHALL deliver the Frames in the order Batch 1, Batch 2, Batch 3, with the frames of an earlier Batch in the Frame_Folder before the next Batch runs.
2. WHEN a Batch finishes, Kiro SHALL open every Frame of that Batch and check the Frame against the Acceptance_List before the next Batch starts.
3. IF a Frame fails a check of the Acceptance_List, THEN Kiro SHALL regenerate that Frame with `generate_frames` and the argument `names`, and SHALL check the new Frame again, until every Frame of the Batch passes.
4. WHEN every Batch has passed, Kiro SHALL build the Clips with `build_clips`.
5. THE delivery SHALL check the Frames against these checks, listed exactly as the Acceptance_List states them: the pole, the sensor box, the fence and both loading-dock doors sit in the same place in every frame; the sensor box sits near the frame center, at about x 633, y 372 on the 1280×720 frame, where the clip builder's zoom aims; `night_3`: the head and shoulders hide the sensor box completely; `night_4`: a face fills most of the frame, with two small eye glints; `walk_1` and `night_5`: the machete is visible in the figure's hand; `walk_1`, `night_5`, `walk_3`: the figure gets smaller in that order; `color_6`: the "S7" on the box is readable and red, with drips below it, and the frame has no person; no frame has text, timestamps or logos (except the "S7").
6. THE delivery SHALL leave the description of what each Frame depicts to `assets/prompts/camera-frames.md`.

### Requirement 13: Frame files

**User Story:** As a developer, I want the frames in one folder with fixed names and size, so that the clip builder and the tests find them.

#### Acceptance Criteria

1. THE Frame_Folder SHALL hold one PNG file for each of the eleven Frames, named `<name>.png`, with the names `ref_day`, `night_0`, `night_1`, `night_2`, `night_3`, `night_4`, `night_5`, `night_6`, `walk_1`, `walk_3` and `color_6`.
2. THE Frame_Generator SHALL write each Frame with the size 1280×720.
3. THE Clip_Builder SHALL treat a Frame file that does not have the size 1280×720 as a missing Frame and SHALL name the file and its size in the plain error.
4. THE repository SHALL contain the Frame files, so that a clone builds the Clips without Codex.

### Requirement 14: build_clips arguments and prerequisites

**User Story:** As a developer, I want to build all clips or only some, so that a changed frame needs only a short rebuild.

#### Acceptance Criteria

1. THE Tool `build_clips` SHALL take the optional argument `clips` as a list of names of Clips, where `ref_day` names the Reference_GIF.
2. WHEN `clips` is omitted or is an empty list, THE Clip_Builder SHALL build the ten Clips and the Reference_GIF.
3. IF `clips` holds a name that is neither one of the ten Clips nor `ref_day`, THEN THE Camera_Server SHALL return a plain error that names the unknown Clip and lists the valid names, and SHALL start no Job.
4. IF a Frame that the frame-to-clip table lists for a requested Clip is missing from the Frame_Folder, THEN THE Camera_Server SHALL return a plain error that names the missing Frames and the requested Clips that need them, and SHALL start no Job.
5. IF a font file of Requirement 24 is missing, THEN THE Camera_Server SHALL return a plain error that names the missing file, and SHALL start no Job.
6. WHEN a requested Clip is built, THE Clip_Builder SHALL write the file `public/cam/<name>.mp4`.
7. WHEN `ref_day` is requested or `clips` is omitted, THE Clip_Builder SHALL write the file `public/cam/ref_day.gif`.
8. IF ffmpeg ends with an exit code other than 0 for a Clip, THEN THE Clip_Builder SHALL set the Job_State to `failed` with a plain reason that names the Clip and writes the last lines of the ffmpeg output to the log, and SHALL leave the earlier file of that Clip unchanged.
9. THE Clip_Builder SHALL build a Clip only from the sequence that the Media_Config holds for that Clip.

### Requirement 15: Finish of every frame, part one: size, grain, brightness and scanlines

**User Story:** As a viewer of the feed, I want every frame to look like a worn security camera, so that the feed reads as footage and not as a still image.

#### Acceptance Criteria

1. THE Clip_Builder SHALL start each Finished_Frame from a source Frame scaled to 640×360.
2. THE Clip_Builder SHALL apply the Finish to each Finished_Frame in this order: grain, brightness variation, scanlines, OSD.
3. THE Clip_Builder SHALL blend 6% of random gray noise into each Finished_Frame, with new noise for each Finished_Frame.
4. THE Clip_Builder SHALL vary the brightness of each Finished_Frame by a random factor within ±5%, with a new factor for each Finished_Frame.
5. THE Clip_Builder SHALL darken every third pixel row of each Finished_Frame by about 10%, starting with the first row.
6. THE Clip_Builder SHALL draw the OSD after the scanlines, so that the text is neither dimmed by the grain nor darkened by the scanlines.
7. THE Clip_Builder SHALL draw the random values of a Finished_Frame from a pseudo-random sequence that depends only on the name of the Clip and the number of the Finished_Frame in the Clip, so that two builds of the same Frames write the same pixels.
8. THE Clip_Builder SHALL apply the Finish to the frames of the Building_Blocks `hold`, `glitch`, `lost`, `flash` and `zoom` alike.

### Requirement 16: On-screen text

**User Story:** As a viewer of the feed, I want the usual text of a security camera on every frame, so that the feed looks like real equipment.

#### Acceptance Criteria

1. THE Clip_Builder SHALL draw the OSD in white (#eeeeee) with a black shadow offset by 1 px, in the monospace font JetBrains Mono at about 15 px, at a distance of 10 px from the edges of the 640×360 frame.
2. THE Clip_Builder SHALL draw the text "CAM-S6-01  CENTRAL AVE", with two spaces, in the top left of each Finished_Frame of a Clip.
3. THE Clip_Builder SHALL draw the Frozen_Stamp "2019-03-14 03:00:00", which stays the same on every Finished_Frame, in the top right of each Finished_Frame of a Clip.
4. THE Clip_Builder SHALL draw the Frame_Counter "FRAME 0001", counting up by one for each Finished_Frame of a Clip and starting with 0001 in each Clip, in the bottom right.
5. THE Clip_Builder SHALL draw the Mode_Label in bold in the bottom left of each Finished_Frame, "IR" for a Finished_Frame whose source Frame has the mode IR and "COLOR" for a Finished_Frame whose source Frame is `color_6`, followed by a red dot and the text "REC".
6. THE Clip_Builder SHALL show the red dot and "REC" on the Finished_Frames with an odd number in the Frame_Counter and hide them on the Finished_Frames with an even number, so that they blink on every other Finished_Frame.
7. THE Clip_Builder SHALL leave the OSD in place, without a sideways shift, on every Finished_Frame of every Building_Block.
8. THE Clip_Builder SHALL draw no text on a Finished_Frame other than the OSD of this requirement, the text "NO SIGNAL" of Requirement 18 and the label "DAY" of Requirement 21.
9. THE Clip_Builder SHALL draw no text that holds the word "ZOMBIE" in any letter case, no fiction notice and no test hint.

### Requirement 17: Red push on color frames

**User Story:** As a viewer of the feed, I want the red of the color frame to stay red after encoding, so that the blood stays visible in the clip.

#### Acceptance Criteria

1. WHERE a Frame has the red-push flag in the Media_Config, THE Clip_Builder SHALL apply the red push to that Frame before the Finish.
2. THE Media_Config SHALL set the red-push flag for `color_6` and for no other Frame.
3. WHEN the red push runs on a pixel whose red value is above 60 and more than 1.7 times its green value and more than 1.7 times its blue value, THE Clip_Builder SHALL multiply the red value by 1.4, limited to 255, and the green value and the blue value by 0.55.
4. THE Clip_Builder SHALL leave every other pixel of the Frame unchanged by the red push.
5. THE Clip_Builder SHALL apply the red push to every Finished_Frame that is made from `color_6`, including the frames of `flash` and `zoom`.

### Requirement 18: Building blocks hold and lost

**User Story:** As the designer of the feed, I want the building blocks to behave exactly as specified, so that every clip has the planned rhythm.

#### Acceptance Criteria

1. THE Building_Block `hold(frame, ms)` SHALL show the Frame for `ms` milliseconds as new Finished_Frames, each with its own grain, brightness and scanlines.
2. THE Building_Block `hold` SHALL give each Finished_Frame the display time of the step of that hold, 320 ms for the intro Clips and 200 ms for the Hold_Loop_Clips, and SHALL give the last Finished_Frame the remaining time WHEN `ms` is not a multiple of the step.
3. WHERE a hold step holds a zoom factor, THE Building_Block `hold` SHALL show the Frame zoomed as Requirement 19 criterion 8 defines.
4. THE Building_Block `lost(ms)` SHALL produce Finished_Frames of 120 ms each, `ms` divided by 120 in number.
5. THE Building_Block `lost` SHALL draw gray random static, with a mean brightness between 35 and 90 of 255, the text "NO SIGNAL" centered in bold at the OSD size, and no REC.
6. THE Building_Block `lost` SHALL keep the OSD, with the Mode_Label of the first Finished_Frame that follows the `lost` block in the same Clip.

### Requirement 19: Building blocks glitch, flash and zoom

**User Story:** As the designer of the feed, I want the signal glitches, the flash and the zoom to behave exactly as specified, so that the stages read as one event.

#### Acceptance Criteria

1. THE Building_Block `glitch(from, to, n)` SHALL produce `n` Finished_Frames of 70 ms each.
2. THE Building_Block `glitch` SHALL make the first half of the Finished_Frames from the Frame `from` and the remaining Finished_Frames from the Frame `to`.
3. THE Building_Block `glitch` SHALL give each Finished_Frame 4 horizontal bands, each between 6 and 28 px tall, shifted sideways by up to 40 px, and a red and blue channel split of 6 px.
4. THE Building_Block `glitch` SHALL drop the brightness of the middle Finished_Frame, the one with the 0-based index `n` divided by 2, to 25%.
5. THE Building_Block `glitch` SHALL show no red dot and no "REC" on its Finished_Frames.
6. THE Building_Block `flash(from, to)` SHALL produce three Finished_Frames of 90 ms each: the Frame `from` at 260% brightness, the Frame `from` at 340% brightness, and the Frame `to` at 20% brightness, with each color value limited to 255.
7. THE Building_Block `zoom(frame, factor)` SHALL crop the 1280×720 source Frame to a region of 1280 divided by `factor` by 720 divided by `factor` pixels, centered on the zoom target (633, 372) of the Media_Config and moved inside the frame where the region would leave it, and SHALL scale that region to 640×360.
8. WHERE a hold step holds a zoom factor, THE Clip_Builder SHALL crop and scale the source Frame as criterion 7 defines before the hold shows the Frame.
9. THE Building_Block `zoom` SHALL produce one Finished_Frame of 120 ms in a zoom step of a clip sequence.
10. THE Clip_Builder SHALL give the Finished_Frames of `glitch`, `flash` and `zoom` the Mode_Label of their own source Frame.

### Requirement 20: Clip sequences

**User Story:** As the designer of the feed, I want every clip built from its exact sequence, so that each stage of the camera shows what the story needs.

#### Acceptance Criteria

1. THE Clip_Builder SHALL build `in_0` as: lost 600, glitch night_0→night_0 (6), hold night_0 1600, glitch night_0→night_1 (4), hold night_1 1800, glitch night_1→night_2 (6), hold night_2 800.
2. THE Clip_Builder SHALL build `in_1` as: hold night_2 800, glitch night_2→night_3 (6), hold night_3 1200.
3. THE Clip_Builder SHALL build `in_2` as: hold night_3 600, lost 360, glitch night_3→night_4 (8), hold night_4 1000.
4. THE Clip_Builder SHALL build `in_4` as: hold night_4 600, glitch night_4→walk_1 (6), hold walk_1 1600, glitch walk_1→night_5 (2), hold night_5 1600, glitch night_5→walk_3 (2), hold walk_3 1600, lost 720, glitch night_6→night_6 (4), hold night_6 1000.
5. THE Clip_Builder SHALL build `in_5` as: hold night_6 1000, flash night_6→color_6, hold color_6 1200, zoom steps of 120 ms at the factors 1.15, 1.35, 1.6, 1.9, 2.25, 2.6 and 3.0 in that order, hold at the zoom factor 3.0 for 1200.
6. THE Clip_Builder SHALL build each of `night_2`, `night_3`, `night_4` and `night_6` as a hold of the Frame of the same name for 2000 ms at 200 ms per Finished_Frame.
7. THE Clip_Builder SHALL build `color_6` as a hold of the Frame `color_6` at the zoom factor 3.0 for 2000 ms at 200 ms per Finished_Frame.
8. THE Clip_Builder SHALL build no Clip for the camera stage 3, because the stages 2 and 3 share the Intro_Clip `in_2` and the Hold_Clip `night_4`.
9. THE Clip_Builder SHALL give each Clip a duration, measured with ffprobe, within 100 ms of the sum of the display times of its sequence: 5920 ms for `in_0`, 2420 ms for `in_1`, 2520 ms for `in_2`, 8100 ms for `in_4`, 4510 ms for `in_5`, and 2000 ms for each Hold_Loop_Clip.
10. THE Clip_Builder SHALL show in each Output_Frame the Finished_Frame whose display interval contains the time of that Output_Frame, so that the display times of the Finished_Frames are kept at 25 fps.

### Requirement 21: Reference GIF

**User Story:** As an analyst, I want a daytime reference frame next to the live feed, so that I can compare both frames.

#### Acceptance Criteria

1. THE Clip_Builder SHALL build the Reference_GIF from the Frame `ref_day` as 6 frames of 160 ms each, scaled to 640×360, that loop without end.
2. THE Clip_Builder SHALL draw the label "DAY" in bold in the bottom left of each frame of the Reference_GIF, with no red dot and no "REC".
3. THE Clip_Builder SHALL blend the grain into each frame of the Reference_GIF at half the strength of Requirement 15 criterion 3, which is 3%.
4. THE Clip_Builder SHALL draw the stamp "2026-11-27 14:02:11" in the top right of the Reference_GIF in place of the Frozen_Stamp, with the seconds advancing by one for every fourth frame, so that the frames 1 to 4 show "2026-11-27 14:02:11" and the frames 5 and 6 show "2026-11-27 14:02:12".
5. THE Clip_Builder SHALL draw the text "CAM-S6-01  CENTRAL AVE" in the top left and the Frame_Counter in the bottom right of each frame of the Reference_GIF, and SHALL apply the scanlines of Requirement 15 criterion 5.
6. THE Clip_Builder SHALL write the Reference_GIF as the file `public/cam/ref_day.gif`.
7. THE Clip_Builder SHALL add no entry for the Reference_GIF to the Manifest.

### Requirement 22: Frame-to-clip table

**User Story:** As a developer, I want a fixed table of which frame feeds which clip, so that a rebuild after a frame change touches the right clips and the stale flag is correct.

#### Acceptance Criteria

1. THE Media_Config SHALL list the Clips that each Frame feeds as: `night_0` and `night_1` feed `in_0`; `night_2` feeds `in_0`, `in_1` and `night_2`; `night_3` feeds `in_1`, `in_2` and `night_3`; `night_4` feeds `in_2`, `in_4` and `night_4`; `walk_1`, `night_5` and `walk_3` feed `in_4`; `night_6` feeds `in_4`, `in_5` and `night_6`; `color_6` feeds `in_5` and `color_6`; `ref_day` feeds `ref_day.gif`.
2. THE Camera_Server SHALL use the frame-to-clip table to decide which Frames a Clip needs before a build and which Frames make a Clip stale.
3. WHEN `build_clips` is called without `clips`, THE Clip_Builder SHALL build every Clip of the table.

### Requirement 23: Encoding and temporary files

**User Story:** As a developer, I want every clip encoded the same way, so that every browser plays the clips and the files stay small.

#### Acceptance Criteria

1. THE Clip_Builder SHALL encode each Clip as H.264 with the pixel format yuv420p, at a constant 25 frames per second, with the constant rate factor 22, at the size 640×360, with no audio stream.
2. THE Clip_Builder SHALL write each Clip with the `faststart` option, so that the `moov` atom comes before the `mdat` atom in the file.
3. THE Clip_Builder SHALL repeat each Finished_Frame as Output_Frames to match its display time.
4. THE Clip_Builder SHALL write its temporary files only in a folder inside the system temp folder, and SHALL remove that folder WHEN the Job ends, whether the Job succeeded or failed.
5. THE Clip_Builder SHALL write no temporary file in the Project_Root other than the Scratch_Folder.
6. THE Clip_Builder SHALL measure the duration of each Clip with ffprobe after the Clip is written.

### Requirement 24: Fonts

**User Story:** As a developer, I want the text of the clips drawn with a bundled font, so that the clips look the same on every machine.

#### Acceptance Criteria

1. THE repository SHALL contain the files `assets/fonts/JetBrainsMono-Regular.ttf`, `assets/fonts/JetBrainsMono-Bold.ttf` and `assets/fonts/OFL.txt`.
2. THE font files SHALL come from the official JetBrains Mono release, and the file `OFL.txt` SHALL hold the license text of that release.
3. THE Clip_Builder SHALL draw the OSD in the regular font, and the Mode_Label, the label "DAY" and the text "NO SIGNAL" in the bold font.
4. THE Clip_Builder SHALL draw the text only with the bundled font files and SHALL use no font that the operating system provides.
5. IF a font file is missing, THEN THE Clip_Builder SHALL fail with a plain error that names the missing file.

### Requirement 25: Manifest

**User Story:** As the developer of site-camera, I want a manifest with the duration and a hash of each clip, so that the Console sets each intro's safety timer and each clip URL from it.

#### Acceptance Criteria

1. THE Clip_Builder SHALL write the Manifest as the JSON file `public/cam/manifest.json` with one entry for each Clip name, in the shape `{ "<clip>": { "durationMs": <number>, "v": "<string>" } }`.
2. THE Clip_Builder SHALL use the Clip name without the extension as the key, for example `in_0`.
3. THE Clip_Builder SHALL set `durationMs` to the duration of the Clip file measured with ffprobe, in whole milliseconds.
4. THE Clip_Builder SHALL set `v` to the first 8 hexadecimal characters of the SHA-256 hash of the bytes of the Clip file.
5. WHEN the Clip_Builder builds all ten Clips, THE Manifest SHALL hold exactly ten entries, one for each Clip.
6. WHEN the Clip_Builder builds only the named Clips, THE Clip_Builder SHALL keep the entries of the other Clips from the existing Manifest and SHALL replace the entries of the built Clips.
7. WHEN the Clip_Builder writes a Clip, THE Clip_Builder SHALL update the Manifest entry of that Clip before it builds the next Clip, so that the Manifest matches the Clip files after a failed Job.
8. WHEN the Clip_Builder builds Clips from Frames that have not changed since the last build, THE Clip_Builder SHALL write the same `v` for each Clip.
9. WHEN a Frame changes, THE Clip_Builder SHALL write a different `v` for each Clip that the Frame feeds.
10. WHEN the Manifest does not exist, THE Clip_Builder SHALL create the Manifest.
11. THE Clip_Builder SHALL write the Manifest by replacing the file only after the new content is complete.

### Requirement 26: Contract with site-camera

**User Story:** As the developer of site-camera, I want a fixed set of files and a fixed manifest shape, so that the Console can rely on them.

#### Acceptance Criteria

1. THE pipeline SHALL provide the ten Clips as the files `public/cam/in_0.mp4`, `public/cam/in_1.mp4`, `public/cam/in_2.mp4`, `public/cam/in_4.mp4`, `public/cam/in_5.mp4`, `public/cam/night_2.mp4`, `public/cam/night_3.mp4`, `public/cam/night_4.mp4`, `public/cam/night_6.mp4` and `public/cam/color_6.mp4`.
2. THE pipeline SHALL provide the Reference_GIF as the file `public/cam/ref_day.gif`.
3. THE pipeline SHALL provide the Manifest as the file `public/cam/manifest.json` with an entry for each of the ten Clips, as Requirement 25 defines.
4. THE pipeline SHALL leave the playback of the Clips, the intros, the safety timer, the `?v=` parameter and the behavior for a missing Clip or Manifest entry to Site_Camera.
5. THE pipeline SHALL leave the tile with the Reference_GIF, its caption and its stamp to console-foundation.

### Requirement 27: Scripts frames and clips

**User Story:** As a developer, I want the same jobs on the command line, so that I can run them without Kiro.

#### Acceptance Criteria

1. WHEN `npm run frames -- <batch>` runs, THE script SHALL run the Job of `generate_frames` for that Batch in the foreground and write the log of the Job to the terminal.
2. WHEN `npm run frames -- <batch> <name> ...` runs, THE script SHALL pass the names to the Job as the argument `names`.
3. WHEN `npm run clips` runs, THE script SHALL run the Job of `build_clips` for all Clips in the foreground and write the log of the Job to the terminal.
4. WHEN `npm run clips -- <clip> ...` runs, THE script SHALL pass the names to the Job as the argument `clips`.
5. WHEN a script ends with the Job_State `succeeded`, THE script SHALL print the list of the written files and exit with the code 0.
6. IF a script ends with the Job_State `failed` or with a plain error of Requirement 7, 9 or 14, THEN THE script SHALL print the plain reason and exit with the code 1.
7. IF `npm run frames` runs without a batch, THEN THE script SHALL print the usage "Usage: npm run frames -- <batch: 1, 2 or 3> [frame names...]" and exit with the code 1, and SHALL start no Job.
8. THE scripts SHALL accept the optional argument `--config <path>` of Requirement 2.

### Requirement 28: Repository content

**User Story:** As the owner of the project, I want the media in the repository and the scratch work out of it, so that the deployed site serves the committed files and a clone needs no generation.

#### Acceptance Criteria

1. THE repository SHALL contain the Frames, the Clips, the Reference_GIF, the Manifest, the font files and the Media_Config, with none of them excluded by `.gitignore`.
2. THE `.gitignore` file SHALL exclude the Scratch_Folder `tools/camera-mcp/.work/`.
3. THE `.gitignore` file SHALL keep excluding `.env.local`.
4. THE Console SHALL serve the files of the Clip_Folder as they are, with no step at build time or at run time that creates or changes them.

### Requirement 29: Tests owned by the pipeline

**User Story:** As a developer, I want the pipeline checked through the Camera_Server tools and the files it writes, so that the media can be rebuilt with confidence and no real image generation is needed.

#### Acceptance Criteria

1. THE pipeline SHALL test only through its public interfaces: the Tools of the Camera_Server called by an MCP client over the standard input and output transport, the scripts `frames` and `clips` run as `npm run`, and the files that the Jobs write, which the tests read with ffprobe, ffmpeg and `sharp`.
2. THE pipeline SHALL contain no test of an internal module, no snapshot test and no test of an implementation detail.
3. THE pipeline SHALL run its tests in a temporary Project_Root that holds a copy of the Media_Config of this project, a copy of `assets/prompts/camera-frames.md`, a copy of the font files and synthetic Frames of 1280×720 pixels that the test makes with `sharp`, so that no test writes to `assets/cam-src/` or `public/cam/` of the real project.
4. THE pipeline SHALL run every test that uses Codex with `CODEX_BIN` set to a Stub_Codex, so that no test calls the real Codex or generates a real image.
5. THE pipeline SHALL run the tests of missing tools by starting the Camera_Server with a `PATH` that holds no ffmpeg, no ffprobe and no Codex, and with `CODEX_BIN` set to a name that does not exist.
6. THE pipeline SHALL include a test that starts the Camera_Server from the command and the entry file path of the Registration_Entry, with `CODEX_BIN` set to a Stub_Codex, lists its Tools and checks the four names `generate_frames`, `build_clips`, `media_status` and `list_media`, and that checks that `list_media` on the real project returns the eleven Frames and the ten Clips and the Reference_GIF.
7. THE pipeline SHALL include tests of `generate_frames` with a Stub_Codex that check: that the call returns a Job_Id and the Job_State `running` while the Stub_Codex still runs; that `media_status` ends with `succeeded` and lists the written files; that the Stub_Codex receives on its standard input exactly the text of the fenced block of the Batch; that the Stub_Codex runs with the Scratch_Folder as its working directory; that the Scratch_Folder holds the Input_Frames of Batch 2 and of Batch 3 when the Stub_Codex starts and none for Batch 1; that a result image of another size or another aspect ratio becomes a PNG of 1280×720 and that a marker at the center of the result image stays at the center; that a call with `names` regenerates only the named Frames and leaves the modified times of the other Frames unchanged; that a Stub_Codex that exits with a code other than 0 gives `failed` and writes no Frame; that a Stub_Codex that leaves one Frame out gives `failed` that names the Frame and writes the others; that an unknown batch, an unknown name and a name from another Batch give the plain errors of Requirement 9; that a second call during a running Job gives the plain error of Requirement 4; and that `media_status` for an unknown Job_Id gives the plain error of Requirement 5.
8. THE pipeline SHALL include tests of `list_media` that check the Missing_Tool_Messages of Requirement 7 word for word for each of Codex, ffmpeg and ffprobe, the absence of those messages WHEN the tools are found, the field `modified` of a Frame and of a Clip, the flag `stale` WHEN a Frame is made newer than its Clip and its removal after the Clip is rebuilt, and the warning of Requirement 6 criterion 5 for a Clip with a missing Frame.
9. THE pipeline SHALL include tests of `build_clips` on the synthetic Frames that check, from the written files: that the ten MP4 files, the Reference_GIF and the Manifest exist; that ffprobe reports for each MP4 the codec `h264`, the pixel format `yuv420p`, the size 640×360, the frame rate 25/1 and no audio stream; that the `moov` atom comes before the `mdat` atom; that the duration of each Clip is within 100 ms of the sum of Requirement 20 criterion 9; that the Manifest holds exactly the ten Clip names, that each `durationMs` equals the ffprobe duration in whole milliseconds, and that each `v` is 8 hexadecimal characters of the SHA-256 hash of the file; that a second build of the unchanged Frames writes the same `v` for each Clip; that a changed Frame changes `v` for each Clip that the Frame feeds and for no other Clip; and that a build with `clips` that names one Clip writes only that Clip, updates only its Manifest entry and keeps the other entries.
10. THE pipeline SHALL include tests that decode the frames of the written Clips and check, on synthetic Frames of one flat color: that every third pixel row is darker than the neighboring rows by about 10% in an area away from the OSD; that the noise differs from one Finished_Frame to the next; that the overall brightness of a Finished_Frame stays within 5% of the brightness of the source plus the other effects of the Finish; that light pixels appear at the places of the four OSD texts; that the area of the red dot and "REC" alternates between lit and unlit on consecutive Finished_Frames of a hold and is unlit on every frame of a glitch; that the frame of a glitch that has the lowest brightness lies in the middle of the glitch at about 25% of the brightness of the Finished_Frames around it; that the two frames of a flash at 260% and 340% are brighter than the source and that the frame after them is darker; that a marker at (633, 372) of a synthetic Frame covers a larger area in each zoom step of `in_5` than in the step before; that a strongly red area of `color_6` stays red with a green and a blue value below 40% of its red value in the written Clip; and that the frames of a lost block are dim and differ from the frames of a hold.
11. THE pipeline SHALL include a test that reads the Reference_GIF with `sharp` and checks 6 pages, a delay of 160 ms for each page, an endless loop and the size 640×360.
12. THE pipeline SHALL include tests of the failures of `build_clips` that check: the plain error for an unknown Clip; the plain error that names the missing Frames and Clips; the plain error that names a missing font file; the plain error of Requirement 7 WHEN ffmpeg or ffprobe is not found; and that a Job whose ffmpeg run fails leaves the earlier Clip file unchanged.
13. THE pipeline SHALL include a test that sets the temp folder environment variables of the Camera_Server to a folder of the test, builds the Clips, and checks that the folder was used and is empty of the Job's temporary files when the Job ends.
14. THE pipeline SHALL include tests that run `npm run clips` and `npm run frames` with the argument `--config` and a Stub_Codex, and that check the exit code 0 and the list of written files after a success, the exit code 1 and the plain reason after a failure, and the usage line and the exit code 1 WHEN `npm run frames` runs without a batch.
15. THE pipeline SHALL include a test of the Media_Config that checks the plain errors of Requirement 2 for a missing file, a value that is not valid JSON and an inconsistent frame-to-clip table.
16. THE pipeline SHALL run all its tests through the single npm script `test` of console-foundation, which runs all behavior tests once and exits, and SHALL add no script `test:e2e`, no watch mode and no Vitest dependency.
17. THE pipeline SHALL need only ffmpeg and ffprobe on the Development_Machine for its tests, and SHALL need no network access.
18. THE pipeline SHALL include a test that starts the Camera_Server without `CODEX_BIN` in its environment, with a `.env.local` file in the temporary Project_Root that sets `CODEX_BIN` to a Stub_Codex, and that checks that `list_media` reports the Missing_Tool_Message for Codex with the Codex_Command "codex".
