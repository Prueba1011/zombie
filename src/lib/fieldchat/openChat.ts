import { store } from "@/lib/state/store";

/** The Composer takes the focus when the panel opens. The panel may not exist yet, so the request waits. */
let focusPending = false;
const focusListeners = new Set<() => void>();

export function requestComposerFocus(): void {
  focusPending = true;
  for (const listener of [...focusListeners]) listener();
}

/** True once per request. */
export function consumeComposerFocus(): boolean {
  const pending = focusPending;
  focusPending = false;
  return pending;
}

export function subscribeComposerFocus(listener: () => void): () => void {
  focusListeners.add(listener);
  return () => {
    focusListeners.delete(listener);
  };
}

/**
 * Opens the panel, sets the unread count to 0 and asks for the focus on the Composer. Opening an
 * open panel keeps it open and only moves the focus. Writes no Event. Requirements 3.2 to 3.5.
 */
export function openChat(): void {
  if (!store.getState().fieldChat.open) {
    store.update((draft) => {
      draft.fieldChat.open = true;
      draft.fieldChat.unread = 0;
    });
  }
  requestComposerFocus();
}

export function closeChat(): void {
  if (!store.getState().fieldChat.open) return;
  store.update((draft) => {
    draft.fieldChat.open = false;
  });
}

/** The Launcher toggles the panel. */
export function toggleChat(): void {
  if (store.getState().fieldChat.open) closeChat();
  else openChat();
}
