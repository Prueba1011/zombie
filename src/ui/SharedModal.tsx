"use client";

import { useEffect, useId, useRef, type ComponentType } from "react";
import { useStoreState } from "@/lib/state/hooks";
import { closeSharedModal, openSharedModal, type SharedModalRequest } from "@/lib/state/shared-modal";
import { store } from "@/lib/state/store";
import { Button } from "./primitives";
import styles from "./modal.module.css";

const bodyRegistry = new Map<string, ComponentType<Record<string, unknown>>>();

/** Later specs register body components that a request names by key. */
export function registerSharedModalBody(key: string, component: ComponentType<Record<string, unknown>>): void {
  bodyRegistry.set(key, component);
}

/** The request that is open, and the two plain functions that open and close it. */
export function useSharedModal(): {
  request: SharedModalRequest | null;
  open: typeof openSharedModal;
  close: typeof closeSharedModal;
} {
  const request = useStoreState().sharedModalRequest;
  return { request, open: openSharedModal, close: closeSharedModal };
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Renders the dialog while the Store holds a request. Escape and backdrop presses do nothing. */
export function SharedModalHost() {
  const { request } = useSharedModal();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const requestId = request?.id ?? null;

  useEffect(() => {
    if (requestId === null) return;
    const current = store.getState().sharedModalRequest;
    if (!current) return;
    if (!returnFocus.current) returnFocus.current = document.activeElement as HTMLElement | null;
    const index = current.focusTarget ?? current.buttons.length - 1;
    dialogRef.current?.querySelector<HTMLElement>(`[data-modal-button="${index}"]`)?.focus();
    return undefined;
  }, [requestId]);

  useEffect(() => {
    if (requestId !== null) return;
    const target = returnFocus.current;
    returnFocus.current = null;
    if (target && document.contains(target)) target.focus();
  }, [requestId]);

  if (!request) return null;

  const Body = typeof request.body === "string" ? null : bodyRegistry.get(request.body.renderKey);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key !== "Tab") return;
    const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className={styles.backdrop} data-shared-modal="">
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <h2 id={titleId} className={styles.title}>
          {request.title}
        </h2>
        <div className={styles.body}>
          {typeof request.body === "string" ? request.body : Body ? <Body {...(request.body.props ?? {})} /> : null}
        </div>
        <div className={styles.buttons}>
          {request.buttons.map((button, index) => (
            <Button
              key={`${request.id}-${index}`}
              variant={button.variant === "danger" ? "danger" : button.variant === "neutral" ? "neutral" : "primary"}
              onClick={() => {
                const id = request.id;
                button.onPress();
                if (store.getState().sharedModalRequest?.id === id) closeSharedModal();
              }}
              data-modal-button={index}
            >
              {button.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
