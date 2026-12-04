import { store, type SharedModalButton, type SharedModalRequest } from "./store";

export type { SharedModalButton, SharedModalRequest };

let modalSeq = 0;

/** Opens the Shared_Modal. A request that is already open is replaced. Safe inside `store.batch`. */
export function openSharedModal(request: Omit<SharedModalRequest, "id" | "dismissal"> & { dismissal?: "buttonOnly" }): SharedModalRequest {
  modalSeq += 1;
  const stored: SharedModalRequest = { ...request, id: `modal-${modalSeq}`, dismissal: "buttonOnly" };
  store.update((draft) => {
    draft.sharedModalRequest = stored;
  });
  return stored;
}

/** Closes the Shared_Modal. No-op when none is open. */
export function closeSharedModal(): void {
  if (store.getState().sharedModalRequest === null) return;
  store.update((draft) => {
    draft.sharedModalRequest = null;
  });
}

export function isSharedModalOpen(): boolean {
  return store.getState().sharedModalRequest !== null;
}
