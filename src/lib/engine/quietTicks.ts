import { store } from "@/lib/state/store";

let residentTick: (() => void) | null = null;
let purgeJobTick: (() => void) | null = null;

/** The parent inquiry module plugs in the Resident_Tick. */
export function registerResidentTick(tick: () => void): void {
  residentTick = tick;
}

/** The purge module plugs in the Purge_Job_Tick. */
export function registerPurgeJobTick(tick: () => void): void {
  purgeJobTick = tick;
}

/**
 * One Quiet_Tick. A Resident_Tick while the Review_Hold is open. After it closes, the ticks
 * alternate, starting with a Resident_Tick.
 */
export function runQuietTick(): void {
  store.batch(() => {
    const engine = store.getState().engine;
    if (!engine.purge.holdClosed) {
      residentTick?.();
      return;
    }
    const count = engine.quietTicksSinceHoldClosed;
    store.update((draft) => {
      draft.engine.quietTicksSinceHoldClosed += 1;
    });
    if (count % 2 === 0) residentTick?.();
    else purgeJobTick?.();
  });
}
