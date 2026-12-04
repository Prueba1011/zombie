import { registerTimerEffect, scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CAMERA_LIVE_SLOT_ID } from "./slots";
import { LIVE_FEED_NAME } from "@/story/camera/alertCopy";
import {
  CAM_CLIP_FOLDER,
  CAM_MANIFEST_URL,
  CAMERA_TIMER,
  CLIP_NAMES,
  INTRO_CLIP_NAMES,
  STAGE_CLIPS,
  type CameraStage,
  type ClipName,
} from "@/story/camera/stages";

interface ManifestEntry {
  durationMs: number;
  v: string;
}

/** One `<video>` per clip, created once and held outside the document until something mounts it. */
const pool = new Map<ClipName, HTMLVideoElement>();

/**
 * The Pending_Intro: the intro of a stage reached, or restored after a load, while no camera was
 * on screen. It plays on the next Stations visit, so the visitor still sees the stage arrive.
 * `glitch` says whether its Stage_Glitch goes with it (not after a load).
 */
let pendingIntro: { intro: ClipName; hold: ClipName; glitch: boolean } | null = null;
let manifest: Partial<Record<ClipName, ManifestEntry>> = {};
let initialized = false;

function isTransferred(): boolean {
  return store.getState().transferredSession.active;
}

function isEntry(value: unknown): value is ManifestEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.durationMs === "number" && Number.isFinite(entry.durationMs) && typeof entry.v === "string";
}

/** The duration of a clip from the manifest. 0 when the manifest has no entry for it. */
function durationOf(clip: ClipName): number {
  return manifest[clip]?.durationMs ?? 0;
}

function safetyMsOf(clip: ClipName): number {
  return durationOf(clip) + CAMERA_TIMER.introSafety.marginMs;
}

function play(el: HTMLVideoElement | undefined): void {
  if (!el) return;
  try {
    // A muted video may always play. A rejection (no source yet, or a failed load) is harmless.
    const promise = el.play();
    if (promise && typeof promise.catch === "function") promise.catch(() => undefined);
  } catch {
    // Nothing to play.
  }
}

function rewind(el: HTMLVideoElement | undefined): void {
  if (!el) return;
  try {
    el.currentTime = 0;
  } catch {
    // The video has no data yet; it starts from its beginning anyway.
  }
}

// ---------------------------------------------------------------- start up and the manifest

/**
 * Creates the ten video elements and starts the one request for the manifest. The clip sources are
 * set when the manifest request has settled, with or without an entry for each clip.
 */
export function initVideoPool(): void {
  if (initialized || typeof document === "undefined") return;
  initialized = true;

  for (const name of CLIP_NAMES) {
    const el = document.createElement("video");
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.preload = "auto";
    el.loop = !INTRO_CLIP_NAMES.includes(name);
    el.setAttribute("aria-label", LIVE_FEED_NAME);
    el.setAttribute("data-clip", name);
    pool.set(name, el);
  }

  registerTimerEffect(CAMERA_TIMER.introSafety.name, () => {
    if (run) finishIntro(run.generation);
  });

  void loadManifest();
}

async function loadManifest(): Promise<void> {
  let loaded: Partial<Record<ClipName, ManifestEntry>> = {};
  try {
    const response = await fetch(CAM_MANIFEST_URL);
    if (response.ok) {
      const json: unknown = await response.json();
      if (typeof json === "object" && json !== null) {
        for (const name of CLIP_NAMES) {
          const entry = (json as Record<string, unknown>)[name];
          if (isEntry(entry)) loaded[name] = entry;
        }
      }
    }
  } catch {
    // A missing or blocked manifest means no clip has an entry.
    loaded = {};
  }
  manifest = loaded;

  for (const name of CLIP_NAMES) {
    const entry = manifest[name];
    const url = entry
      ? `${CAM_CLIP_FOLDER}/${name}.mp4?v=${encodeURIComponent(entry.v)}`
      : `${CAM_CLIP_FOLDER}/${name}.mp4`;
    pool.get(name)!.src = url;
  }

  // Setting a source stops a video that was asked to play before it had one.
  const { activeClip } = store.getState();
  if (activeClip) play(pool.get(activeClip));
  // An intro that started before the manifest arrived gets its real safety time.
  if (run) {
    const left = safetyMsOf(run.intro) - (scheduler.now() - run.startedAtMs);
    scheduler.start(CAMERA_TIMER.introSafety.name, Math.max(0, left));
  }
}

// ---------------------------------------------------------------- intro and hold

interface IntroRun {
  generation: number;
  intro: ClipName;
  hold: ClipName;
  startedAtMs: number;
  detach: () => void;
}

let run: IntroRun | null = null;
let generationCounter = 0;

function cancelRun(): void {
  if (!run) return;
  run.detach();
  pool.get(run.intro)?.pause();
  run = null;
  scheduler.cancel(CAMERA_TIMER.introSafety.name);
}

function setActive(clip: ClipName, introActive: boolean): void {
  const state = store.getState();
  if (state.activeClip === clip && state.introActive === introActive) return;
  store.update((draft) => {
    draft.activeClip = clip;
    draft.introActive = introActive;
  });
}

/** Ends Intro_Active and starts the Hold_Clip from its beginning. */
function endToHold(hold: ClipName): void {
  const el = pool.get(hold);
  rewind(el);
  setActive(hold, false);
  play(el);
}

/** The first of `ended`, an `error` event and the safety timer ends the intro; the others do nothing. */
function finishIntro(generation: number): void {
  if (!run || run.generation !== generation) return;
  const { hold } = run;
  cancelRun();
  endToHold(hold);
}

/**
 * Plays the intro of a stage once, then loops its hold clip. Replaces an intro that still plays
 * and cancels its safety timer.
 */
export function startIntro(intro: ClipName, hold: ClipName): void {
  pendingIntro = null;
  if (isTransferred()) {
    showHold(hold);
    return;
  }
  cancelRun();
  const generation = ++generationCounter;
  const el = pool.get(intro);
  const onEnd = () => finishIntro(generation);
  el?.addEventListener("ended", onEnd, { once: true });
  el?.addEventListener("error", onEnd, { once: true });
  run = {
    generation,
    intro,
    hold,
    startedAtMs: scheduler.now(),
    detach: () => {
      el?.removeEventListener("ended", onEnd);
      el?.removeEventListener("error", onEnd);
    },
  };
  rewind(el);
  setActive(intro, true);
  scheduler.start(CAMERA_TIMER.introSafety.name, safetyMsOf(intro));
  play(el);
}

/** The Live_Tile slot of the Stations Page is in the document. */
export function cameraOnScreen(): boolean {
  return typeof document !== "undefined" && document.getElementById(CAMERA_LIVE_SLOT_ID) !== null;
}

/** Keeps the hold clip of the current stage in place and saves its intro for the next Stations visit. */
export function deferIntro(intro: ClipName, hold: ClipName, glitch: boolean): void {
  pendingIntro = { intro, hold, glitch };
}

/**
 * Plays the Pending_Intro, if any. The Stations camera calls it when it mounts. Returns true when
 * the intro also asks for its Stage_Glitch.
 */
export function playPendingIntro(): boolean {
  const pending = pendingIntro;
  if (!pending) return false;
  if (isTransferred()) {
    pendingIntro = null;
    return false;
  }
  startIntro(pending.intro, pending.hold);
  return pending.glitch;
}

/** Shows the hold clip with no intro. Used after the Transfer. */
export function showHold(hold: ClipName): void {
  cancelRun();
  setActive(hold, false);
  play(pool.get(hold));
}

/**
 * Puts the video of the current stage in place after a load. After the Transfer the hold clip
 * loops. With the feed started the intro of the current stage plays once, unless a stage change
 * that the scheduler caught up on has already started it.
 */
export function bootPlayback(): void {
  const state = store.getState();
  const clips = STAGE_CLIPS[state.cameraStage as CameraStage];
  if (state.transferredSession.active) {
    showHold(clips.hold);
    return;
  }
  if (!state.feedStarted || state.activeClip !== null) return;
  // Below stage 4 the intro waits for the Stations Page when the console opens on another page.
  if (state.cameraStage < 4 && !cameraOnScreen()) {
    showHold(clips.hold);
    deferIntro(clips.intro, clips.hold, false);
    return;
  }
  startIntro(clips.intro, clips.hold);
}

/** Forgets the saved safety timer of an earlier load; the intro of this load arms a fresh one. */
export function dropStaleIntroTimer(): void {
  scheduler.cancel(CAMERA_TIMER.introSafety.name);
}

// ---------------------------------------------------------------- mounting

function moveElement(container: HTMLElement, el: HTMLVideoElement): void {
  const movable = container as HTMLElement & { moveBefore?: (node: Node, child: Node | null) => void };
  if (typeof movable.moveBefore === "function" && el.isConnected && container.isConnected) {
    try {
      movable.moveBefore(el, null);
      return;
    } catch {
      // Fall back to a plain move.
    }
  }
  container.appendChild(el);
}

/**
 * Puts the video of `clip` into `container`, in the same task, and lets it play from where it is.
 * Any other clip video in the container leaves it.
 */
export function mountClipInto(container: HTMLElement, clip: ClipName): void {
  const el = pool.get(clip);
  if (!el) return;
  for (const [name, other] of pool) {
    if (name !== clip && other.parentElement === container) other.remove();
  }
  if (el.parentElement !== container) moveElement(container, el);
  play(el);
}

/** Takes every clip video that sits in `container` out of the document. */
export function releaseClipsFrom(container: HTMLElement): void {
  for (const el of pool.values()) {
    if (el.parentElement === container) el.remove();
  }
}
