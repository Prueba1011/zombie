import type { RunbookStepNumber } from "@/story/runbook";
import { store, type RunbookStepKey, type StoreState } from "./store";

/** Marks a runbook step the visitor completed (steps 1 to 4 and 6 to 8). Safe to call repeatedly. */
export function completeRunbookStep(step: RunbookStepKey): void {
  if (store.getState().runbookStepsDone[step]) return;
  store.update((draft) => {
    draft.runbookStepsDone[step] = true;
  });
}

/** Field_Chat calls this when the visitor sends a message in the field chat. */
export function markStep5Done(): void {
  if (store.getState().step5Done) return;
  store.update((draft) => {
    draft.step5Done = true;
  });
}

/** Step 9: the visitor's own logout path. */
export function markStep9ByVisitor(): void {
  if (store.getState().step9.done) return;
  store.update((draft) => {
    draft.step9.done = true;
  });
}

/** Step 9: the mark written by service session S-0001. It is not counted in "N of 9". */
export function markStep9ByS0001(): void {
  if (store.getState().step9.byS0001) return;
  store.update((draft) => {
    draft.step9.byS0001 = true;
  });
}

/** Whether a step shows as done. Step 9 also shows done with the S-0001 mark. */
export function isStepDone(state: StoreState, step: RunbookStepNumber): boolean {
  if (step === 5) return state.step5Done;
  if (step === 9) return state.step9.done || state.step9.byS0001;
  return state.runbookStepsDone[step as RunbookStepKey];
}

/** Steps completed by the visitor. The S-0001 mark on step 9 is not counted. */
export function completedStepCount(state: StoreState): number {
  let count = 0;
  for (let step = 1; step <= 9; step += 1) {
    if (step === 5) {
      if (state.step5Done) count += 1;
    } else if (step === 9) {
      if (state.step9.done) count += 1;
    } else if (state.runbookStepsDone[step as RunbookStepKey]) {
      count += 1;
    }
  }
  return count;
}

/** The first step that is not shown as done, or null when all are. */
export function currentStep(state: StoreState): RunbookStepNumber | null {
  for (let step = 1; step <= 9; step += 1) {
    if (!isStepDone(state, step as RunbookStepNumber)) return step as RunbookStepNumber;
  }
  return null;
}
