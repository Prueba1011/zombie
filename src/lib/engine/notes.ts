import type { InterceptorContext } from "@/lib/state/action-dispatcher";
import { store, type StoreState } from "@/lib/state/store";
import { LADDER_THRESHOLDS } from "@/story/engine/ladderCopy";
import {
  GHOST_NOTE_META,
  NOTE_ASSESSMENT,
  NOTE_BOARD_SUFFIX,
  NOTE_OVERWRITE_NOTIFICATION,
  NOTE_OVERWRITE_REFERENCE,
  NOTE_REWRITE_SUFFIX,
} from "@/story/engine/noteCopy";
import { assess, raise } from "./helpers";
import { setVoiceTrigger } from "./s0001Voice";
import type { LadderStep } from "./ladder";

/** Ends the text with "." in place of its last punctuation mark, then appends the suffix. */
export function rewriteNoteText(text: string): string {
  const trimmed = text.trimEnd();
  const base = /[.!?…,;:]$/.test(trimmed) ? trimmed.slice(0, -1) : trimmed;
  return `${base}.${NOTE_REWRITE_SUFFIX}`;
}

/**
 * The `saveNote` Interceptor. Empty text does nothing. From Tension 2 the stored text is
 * rewritten before the foundation's Base_Handler stores it. The first save keeps the Tension
 * that its NOT Event produces, for the note Ladder_Step.
 */
export function onSaveNote(ctx: InterceptorContext): void {
  const text = String(ctx.payload.text ?? "");
  if (text.trim() === "") {
    ctx.cancel();
    return;
  }
  const state = store.getState();
  setVoiceTrigger("note");
  const before = state.engine.tension;
  if (before >= LADDER_THRESHOLDS.noteRewrite) ctx.payload.text = rewriteNoteText(text);
  if (state.engine.note.tensionAtFirstSave === null) {
    store.update((draft) => {
      // The door adds one for this save, so the NOT Event produces `before + 1`.
      draft.engine.note.tensionAtFirstSave = before + 1;
    });
  }
}

export const noteLadderStep: LadderStep = {
  id: "note",
  isDue(state: StoreState): boolean {
    const at = state.engine.note.tensionAtFirstSave;
    return state.notes.s0013 !== undefined && at !== null && state.engine.tension > at;
  },
  relaxedIsDue(state: StoreState): boolean {
    return state.notes.s0013 !== undefined;
  },
  fire(): void {
    store.batch(() => {
      const mine = store.getState().notes.s0013;
      if (!mine) return;
      store.update((draft) => {
        draft.notes.s0012InitialNote = null;
        draft.notes.s0007DraftNote = null;
        if (draft.notes.s0013) draft.notes.s0013.meta += NOTE_BOARD_SUFFIX;
        draft.notes.s0007GhostNote = { meta: GHOST_NOTE_META, text: mine.text };
        const noteEvent = draft.events.find((e) => e.id === mine.eventId);
        if (noteEvent) noteEvent.ref = NOTE_OVERWRITE_REFERENCE;
        draft.engine.note.overwritten = true;
      });
      assess(NOTE_ASSESSMENT, mine.eventId);
      raise({
        category: NOTE_OVERWRITE_NOTIFICATION.category,
        title: NOTE_OVERWRITE_NOTIFICATION.title,
        text: NOTE_OVERWRITE_NOTIFICATION.text(mine.eventId),
        action: NOTE_OVERWRITE_NOTIFICATION.action,
      });
    });
  },
};
