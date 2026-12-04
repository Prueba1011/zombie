import { store, type StoreState } from "@/lib/state/store";
import { LADDER_ORDER_IDS, type LadderStepId } from "@/story/engine/ladderCopy";
import { runQuietTick } from "./quietTicks";

export type { LadderStepId };

export interface LadderStep {
  id: LadderStepId;
  /** The normal due condition. A pure read of the state. */
  isDue(state: StoreState): boolean;
  /** The relaxed condition that only the Endgame uses. */
  relaxedIsDue(state: StoreState): boolean;
  /** The effect. Opens its own batch; the caller marks the step as fired. */
  fire(): void;
}

const registry = new Map<LadderStepId, LadderStep>();

/** Each step module registers its step here once, from `initHauntEngine`. */
export function registerLadderStep(step: LadderStep): void {
  registry.set(step.id, step);
}

/** The registered steps in the fixed order of the Escalation_Ladder. */
export function ladderInOrder(): LadderStep[] {
  const steps: LadderStep[] = [];
  for (const id of LADDER_ORDER_IDS) {
    const step = registry.get(id);
    if (step) steps.push(step);
  }
  return steps;
}

export function markStepFired(id: LadderStepId): void {
  store.update((draft) => {
    draft.engine.ladder.fired[id] = true;
  });
}

/**
 * Releases the first due, unfired step of the ladder, at most one per call, or runs one Quiet_Tick
 * when none is due. One batch: a step that throws leaves nothing behind and stays unfired.
 */
export function advance(): void {
  store.batch(() => {
    for (const step of ladderInOrder()) {
      const state = store.getState();
      if (state.engine.ladder.fired[step.id]) continue;
      if (!step.isDue(state)) continue;
      step.fire();
      markStepFired(step.id);
      return;
    }
    runQuietTick();
  });
}
