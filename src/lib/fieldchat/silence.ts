import { store } from "@/lib/state/store";
import { nowMs } from "./clock";

/** "chat-silence" ended: the typing state shows with no line. Requirement 12.5. */
export function onSilenceWaitEnd(): void {
  if (store.getState().fieldChat.silence !== "waiting") return;
  store.update((draft) => {
    draft.fieldChat.silence = "typing";
  });
}

/** "chat-silence-typing" ended: Luis is gone. No line is added. Requirements 12.6 and 12.7. */
export function onSilenceTypingEnd(): void {
  if (store.getState().fieldChat.silence !== "typing") return;
  const at = nowMs();
  store.update((draft) => {
    draft.fieldChat.silence = "done";
    if (!draft.luisGone) {
      draft.luisGone = true;
      draft.fieldChat.luisGoneAt = at;
    }
  });
}

/**
 * The camera reached stage 5 while Luis was still talking: the dialogue ends. Queued beat lines
 * vanish, no further beat is released and Luis is gone. Lines already shown stay, and queued
 * replies stay until the Takeover clears them. Requirement 13.3 and 13.4.
 */
export function endDialogueIfStageFive(): void {
  const state = store.getState();
  if (state.cameraStage < 5 || state.luisGone || state.fieldChat.beats.dialogueEnded) return;
  const at = nowMs();
  store.update((draft) => {
    const chat = draft.fieldChat;
    chat.queue = chat.queue.filter((line) => line.source !== "beat");
    chat.beats.dialogueEnded = true;
    chat.silence = "done";
    draft.luisGone = true;
    chat.luisGoneAt = at;
  });
}
