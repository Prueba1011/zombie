"use client";

import { useSyncExternalStore } from "react";

/** True while a text field of the current Page has focus. */
let typing = false;
const listeners = new Set<() => void>();
let installed = false;

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) {
    return !["checkbox", "radio", "button", "submit", "reset", "range", "file", "color", "image"].includes(target.type);
  }
  return target.isContentEditable;
}

function inPage(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest("[data-page-root]") !== null;
}

function setTyping(next: boolean): void {
  if (typing === next) return;
  typing = next;
  for (const listener of [...listeners]) listener();
}

function install(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("focusin", (event) => {
    setTyping(isTextField(event.target) && inPage(event.target));
  });
  document.addEventListener("focusout", (event) => {
    if (isTextField(event.target) && inPage(event.target)) setTyping(false);
  });
}

function subscribe(listener: () => void): () => void {
  install();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** `isTyping` is true while the visitor has focus in a text field of the current Page. */
export function useTypingGuard(): { isTyping: boolean } {
  const isTyping = useSyncExternalStore(subscribe, () => typing, () => false);
  return { isTyping };
}
