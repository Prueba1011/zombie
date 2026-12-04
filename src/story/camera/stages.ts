/** The ten clips of the S6 site camera, in `public/cam/`. */
export const CLIP_NAMES = [
  "in_0",
  "in_1",
  "in_2",
  "in_4",
  "in_5",
  "night_2",
  "night_3",
  "night_4",
  "night_6",
  "color_6",
] as const;

export type ClipName = (typeof CLIP_NAMES)[number];

/** The five clips that play once when a stage is reached. */
export const INTRO_CLIP_NAMES: readonly ClipName[] = ["in_0", "in_1", "in_2", "in_4", "in_5"];

/** The five clips that loop after an intro. */
export const HOLD_CLIP_NAMES: readonly ClipName[] = ["night_2", "night_3", "night_4", "night_6", "color_6"];

export type CameraStage = 0 | 1 | 2 | 3 | 4 | 5;

export const CAMERA_STAGES: readonly CameraStage[] = [0, 1, 2, 3, 4, 5];

export interface StageClips {
  intro: ClipName;
  hold: ClipName;
}

/** The intro and the hold clip of each stage. Stage 3 plays the clips of stage 2. */
export const STAGE_CLIPS: Record<CameraStage, StageClips> = {
  0: { intro: "in_0", hold: "night_2" },
  1: { intro: "in_1", hold: "night_3" },
  2: { intro: "in_2", hold: "night_4" },
  3: { intro: "in_2", hold: "night_4" },
  4: { intro: "in_4", hold: "night_6" },
  5: { intro: "in_5", hold: "color_6" },
};

/** Where the manifest of the clips is served, and the folder of the clips. */
export const CAM_MANIFEST_URL = "/cam/manifest.json";
export const CAM_CLIP_FOLDER = "/cam";

/** The eight Story_Timers of the camera, with their fixed names and durations. */
export const CAMERA_TIMER = {
  stage1: { name: "camera-stage-1", ms: 6_000 },
  walkStage2: { name: "camera-walk-stage-2", ms: 9_000 },
  whoSequence: { name: "camera-who-sequence", ms: 12_000 },
  stage4: { name: "camera-stage-4", ms: 5_000 },
  stage5Earliest: { name: "camera-stage-5-earliest", ms: 13_000 },
  stage5Forced: { name: "camera-stage-5-forced", ms: 90_000 },
  /** The duration of the clip from the manifest plus `marginMs`. */
  introSafety: { name: "camera-intro-safety", marginMs: 1_500 },
  motionNotification: { name: "camera-motion-notification", ms: 1_500 },
} as const;

/**
 * Once the visitor writes to Luis, a pending beat timer of the camera (walk to stage 2, who to the
 * sequence) ends within this time, so a visitor who talks to him is still there when it happens.
 */
export const CAMERA_HURRY_MS = 4_000;

export const CAMERA_TIMER_NAMES: readonly string[] = [
  CAMERA_TIMER.stage1.name,
  CAMERA_TIMER.walkStage2.name,
  CAMERA_TIMER.whoSequence.name,
  CAMERA_TIMER.stage4.name,
  CAMERA_TIMER.stage5Earliest.name,
  CAMERA_TIMER.stage5Forced.name,
  CAMERA_TIMER.introSafety.name,
  CAMERA_TIMER.motionNotification.name,
];

/** The Stage_Glitch of the Live_Tile lasts this long. */
export const STAGE_GLITCH_MS = 800;
