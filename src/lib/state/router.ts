"use client";

import { useSyncExternalStore } from "react";
import type { PageId } from "@/story/copy";

export type RouteHash =
  | "#/overview"
  | "#/runbook"
  | "#/stations"
  | "#/data"
  | "#/notes"
  | "#/alerts"
  | "#/inbox"
  | "#/compliance"
  | "#/activity"
  | "#/notifications"
  | "#/signed-out";

export const ROUTES: readonly RouteHash[] = [
  "#/overview",
  "#/runbook",
  "#/stations",
  "#/data",
  "#/notes",
  "#/alerts",
  "#/inbox",
  "#/compliance",
  "#/activity",
  "#/notifications",
  "#/signed-out",
];

/** The route of the current hash. An empty or unknown hash gives the Overview. */
export function currentRoute(): RouteHash {
  if (typeof window === "undefined") return "#/overview";
  const hash = window.location.hash;
  return (ROUTES as readonly string[]).includes(hash) ? (hash as RouteHash) : "#/overview";
}

export function pageIdOf(route: RouteHash): PageId {
  return route.slice(2) as PageId;
}

export function navigate(route: RouteHash | string): void {
  window.location.hash = route;
}

function subscribe(listener: () => void): () => void {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export function useRoute(): RouteHash {
  return useSyncExternalStore(subscribe, currentRoute, () => "#/overview" as RouteHash);
}
