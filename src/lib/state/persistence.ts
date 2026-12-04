import { createInitialState } from "./initial";
import type { StoreState } from "./store";

/** The one `localStorage` key this console owns. */
export const STORAGE_KEY = "dataops:v1";
const SCHEMA_VERSION = 1;

/** Keys that a saved state must hold to be accepted. */
const REQUIRED_KEYS: ReadonlyArray<keyof StoreState> = [
  "events",
  "notifications",
  "assessments",
  "seriesOverlay",
  "notes",
  "tickets",
  "runbookStepsDone",
  "liveValues",
  "dataReview",
];

/**
 * Reads the saved state. Returns null when it is missing, unreadable or written for another
 * schema version. Never throws. Fields that a later spec added after the save are filled from the
 * initial state, and an open dialog is never restored.
 */
export function restore(): StoreState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoreState> | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.schemaVersion !== SCHEMA_VERSION) return null;
    for (const key of REQUIRED_KEYS) {
      if (parsed[key] === undefined || parsed[key] === null) return null;
    }
    if (!Array.isArray(parsed.events) || !Array.isArray(parsed.notifications)) return null;
    return { ...createInitialState(), ...parsed, sharedModalRequest: null } as StoreState;
  } catch {
    return null;
  }
}

/** Saves the persisted part of the state. The open dialog is never saved, nor is the camera's playback state. */
export function persist(state: StoreState): void {
  try {
    // The open dialog and the two playback fields of the camera are recomputed at every load.
    const { sharedModalRequest: _omitted, introActive: _intro, activeClip: _clip, ...rest } = state;
    void _omitted;
    void _intro;
    void _clip;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
  } catch {
    // Storage is full or blocked: the console keeps working from memory.
  }
}

export function clearSaved(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

/**
 * Looks for the `fresh` parameter, or its alias `nuevo`. With `applyToWindow`, it also clears the
 * saved state and removes the parameter from the address bar, keeping the hash.
 */
export function applyFreshFlag(url: URL, applyToWindow = false): { isFresh: boolean; cleanedUrl: URL } {
  const isFresh = url.searchParams.has("fresh") || url.searchParams.has("nuevo");
  const cleanedUrl = new URL(url.toString());
  cleanedUrl.searchParams.delete("fresh");
  cleanedUrl.searchParams.delete("nuevo");
  if (isFresh && applyToWindow) {
    clearSaved();
    window.history.replaceState(window.history.state, "", cleanedUrl.pathname + cleanedUrl.search + cleanedUrl.hash);
  }
  return { isFresh, cleanedUrl };
}

/** Subscribes `persist` to the store with a one-microtask debounce. */
export function wirePersistence(store: { getState(): StoreState; subscribe(l: () => void): () => void }): () => void {
  let queued = false;
  const unsubscribe = store.subscribe(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      persist(store.getState());
    });
  });
  return unsubscribe;
}
