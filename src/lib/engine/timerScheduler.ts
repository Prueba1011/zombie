import { store, type Store } from "@/lib/state/store";
import type { TimerOnLoad, TimerRecord } from "./storeSlice";

export type { TimerOnLoad, TimerRecord };

export type TimerEffect = (context: Record<string, unknown> | undefined) => void;

export interface TimerStartOptions {
  /** What the timer does after a reload. Default "remaining". */
  onLoad?: TimerOnLoad;
  /** False keeps the timer out of the Store, so a reload forgets it (the Heartbeat). Default true. */
  persist?: boolean;
}

export interface TimerScheduler {
  /** Arms the timer `name`. A timer with the same name is replaced, never doubled. */
  start(name: string, durationMs: number, context?: Record<string, unknown>, options?: TimerStartOptions): void;
  cancel(name: string): void;
  cancelAll(): void;
  isPending(name: string): boolean;
  /** Read-only list of the pending timers. */
  list(): Array<{ name: string; remainingMs: number }>;
  now(): number;
  /**
   * Re-arms the timers saved in the Store, or runs the ones that are due, in the order they were
   * started. Timers whose effect is not registered yet stay saved; call this again after the
   * effect is registered.
   */
  restore(): void;
}

interface LiveTimer {
  handle: ReturnType<typeof setTimeout>;
  startedAtMs: number;
  durationMs: number;
  persisted: boolean;
  context?: Record<string, unknown>;
}

/** One registry for the whole process: the effects of the three specs that use the scheduler. */
const effects = new Map<string, TimerEffect>();

export function registerTimerEffect(name: string, effect: TimerEffect): void {
  effects.set(name, effect);
}

export function createTimerScheduler(target: Store): TimerScheduler {
  const live = new Map<string, LiveTimer>();

  function now(): number {
    return Date.now();
  }

  function removeRecord(name: string): void {
    if (!target.getState().timers.some((t) => t.name === name)) return;
    target.update((draft) => {
      draft.timers = draft.timers.filter((t) => t.name !== name);
    });
  }

  function arm(record: TimerRecord, persisted: boolean, delayMs: number): void {
    const previous = live.get(record.name);
    if (previous) clearTimeout(previous.handle);
    const handle = setTimeout(() => fire(record.name, record.startedAtMs), Math.max(0, delayMs));
    live.set(record.name, {
      handle,
      startedAtMs: record.startedAtMs,
      durationMs: record.durationMs,
      persisted,
      context: record.context,
    });
  }

  function fire(name: string, startedAtMs: number): void {
    const entry = live.get(name);
    // Replaced or cancelled since it was armed.
    if (!entry || entry.startedAtMs !== startedAtMs) return;
    if (entry.persisted) {
      const record = target.getState().timers.find((t) => t.name === name && t.startedAtMs === startedAtMs);
      // The batch that armed this timer was rolled back.
      if (!record) {
        live.delete(name);
        return;
      }
    }
    live.delete(name);
    if (entry.persisted) removeRecord(name);
    if (target.getState().transferredSession.active) return;
    effects.get(name)?.(entry.context);
  }

  const scheduler: TimerScheduler = {
    start(name, durationMs, context, options) {
      if (target.getState().transferredSession.active) return;
      const persisted = options?.persist !== false;
      const record: TimerRecord = {
        name,
        startedAtMs: now(),
        durationMs,
        ...(context ? { context } : {}),
        ...(options?.onLoad ? { onLoad: options.onLoad } : {}),
      };
      arm(record, persisted, durationMs);
      if (persisted) {
        target.update((draft) => {
          draft.timers = draft.timers.filter((t) => t.name !== name);
          draft.timers.push(record);
        });
      }
    },

    cancel(name) {
      const entry = live.get(name);
      if (entry) {
        clearTimeout(entry.handle);
        live.delete(name);
      }
      removeRecord(name);
    },

    cancelAll() {
      for (const entry of live.values()) clearTimeout(entry.handle);
      live.clear();
      if (target.getState().timers.length > 0) {
        target.update((draft) => {
          draft.timers = [];
        });
      }
    },

    isPending(name) {
      return live.has(name);
    },

    list() {
      const at = now();
      return [...live.entries()].map(([name, entry]) => ({
        name,
        remainingMs: Math.max(0, entry.durationMs - (at - entry.startedAtMs)),
      }));
    },

    now,

    restore() {
      if (target.getState().transferredSession.active) {
        scheduler.cancelAll();
        return;
      }
      const records = [...target.getState().timers].sort((a, b) => a.startedAtMs - b.startedAtMs);
      for (const record of records) {
        if (live.has(record.name)) continue;
        const effect = effects.get(record.name);
        if (!effect) continue;
        const mode = record.onLoad ?? "remaining";
        if (mode === "drop") {
          removeRecord(record.name);
          continue;
        }
        if (mode === "full") {
          const restarted: TimerRecord = { ...record, startedAtMs: now() };
          arm(restarted, true, restarted.durationMs);
          target.update((draft) => {
            draft.timers = draft.timers.map((t) => (t.name === record.name ? restarted : t));
          });
          continue;
        }
        const remaining = record.durationMs - (now() - record.startedAtMs);
        if (remaining <= 0) {
          removeRecord(record.name);
          try {
            effect(record.context);
          } catch (error) {
            console.error("A timer effect failed on load.", error);
          }
        } else {
          arm(record, true, remaining);
        }
      }
    },
  };

  return scheduler;
}

/** The scheduler that this spec, Site_Camera and Field_Chat share. */
export const scheduler: TimerScheduler = createTimerScheduler(store);
