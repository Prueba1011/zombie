"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { assessmentsTotal, store, type StoreState } from "./store";

/** The live Store state. The Shell reads this directly. */
export function useStoreState(): StoreState {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

/**
 * The state that the current Page renders. Console provides it: it follows the Store, except
 * while the visitor types in a text field of the Page, when it keeps the state the Page last drew.
 */
export const PageStateContext = createContext<StoreState | null>(null);

export function usePageState(): StoreState {
  const fromContext = useContext(PageStateContext);
  const live = useStoreState();
  return fromContext ?? live;
}

export function useAssessmentsTotal(): number {
  return assessmentsTotal(useStoreState());
}

export function unreadCount(state: StoreState): number {
  return state.notifications.filter((n) => !n.read).length;
}

export function openTicketCount(state: StoreState): number {
  return state.tickets.filter((t) => t.open).length;
}
