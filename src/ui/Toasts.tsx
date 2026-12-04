"use client";

import { useEffect, useRef, useState } from "react";
import { dispatch } from "@/lib/state/action-dispatcher";
import { navigate } from "@/lib/state/router";
import type { AppNotification, NotificationAction, StoreState } from "@/lib/state/store";
import { TOASTS } from "@/story/copy";
import { AlertIcon, ChatIcon, CheckIcon } from "./icons";
import { Button } from "./primitives";
import styles from "./toasts.module.css";

const MAX_VISIBLE = 3;
const LIFETIME_MS = 9000;

function CategoryIcon({ category }: { category: AppNotification["category"] }) {
  if (category === "ok") return <CheckIcon className={styles.icon_ok} />;
  if (category === "msg") return <ChatIcon className={styles.icon_msg} />;
  return <AlertIcon className={category === "bad" ? styles.icon_bad : styles.icon_warn} />;
}

function runAction(action: NotificationAction): void {
  if (action.kind === "route") navigate(action.path);
  else dispatch(action.actionName, {});
}

/**
 * Shows each new Notification as a Toast. At most three show at once, each hides after 9 s, and
 * Notifications that existed before this mount (a reload) show no Toast. At 820 px or less a
 * Toast stays until it is dismissed.
 */
export function Toasts({ state }: { state: StoreState }) {
  const [visible, setVisible] = useState<string[]>([]);
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(state.notifications.map((n) => n.id));
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const known = seen.current!;
    const fresh = state.notifications.filter((n) => !known.has(n.id));
    if (fresh.length === 0) return;
    for (const n of fresh) known.add(n.id);
    setVisible((current) => [...current, ...fresh.map((n) => n.id)].slice(-MAX_VISIBLE));
  }, [state.notifications]);

  useEffect(() => {
    const active = timers.current;
    for (const id of visible) {
      if (active.has(id)) continue;
      active.set(
        id,
        setTimeout(() => {
          active.delete(id);
          if (window.matchMedia("(max-width: 820px)").matches) return;
          setVisible((current) => current.filter((v) => v !== id));
        }, LIFETIME_MS),
      );
    }
    for (const [id, timer] of [...active]) {
      if (!visible.includes(id)) {
        clearTimeout(timer);
        active.delete(id);
      }
    }
  }, [visible]);

  useEffect(() => {
    const active = timers.current;
    return () => {
      for (const timer of active.values()) clearTimeout(timer);
      active.clear();
    };
  }, []);

  const shown = visible
    .map((id) => state.notifications.find((n) => n.id === id))
    .filter((n): n is AppNotification => n !== undefined);

  const dismiss = (id: string) => setVisible((current) => current.filter((v) => v !== id));

  return (
    <div className={styles.region} role="status" aria-live="polite" aria-label={TOASTS.region}>
      {shown.map((n) => {
        const action = n.action && (n.action.kind !== "command" || state.purgeExists) ? n.action : null;
        return (
          <div key={n.id} className={styles.toast} data-category={n.category} data-toast="">
            <CategoryIcon category={n.category} />
            <div>
              <div className={styles.title}>{n.title}</div>
              <div className={styles.text}>{n.text}</div>
              <div className={styles.buttons}>
                {action ? (
                  <Button
                    variant={action.kind === "command" ? "primary" : undefined}
                    small
                    onClick={() => {
                      runAction(action);
                      dismiss(n.id);
                    }}
                  >
                    {action.label}
                  </Button>
                ) : null}
                <Button small onClick={() => dismiss(n.id)}>
                  {TOASTS.dismiss}
                </Button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
