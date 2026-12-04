"use client";

import { useEffect } from "react";
import { unreadCount, usePageState } from "@/lib/state/hooks";
import { store, type AppNotification } from "@/lib/state/store";
import { NOTIFICATIONS_PAGE, PAGE_HEADS } from "@/story/copy";
import { AlertIcon, ChatIcon, CheckIcon } from "@/ui/icons";
import { Card, PageHead } from "@/ui/primitives";
import styles from "./pages.module.css";

function Icon({ category }: { category: AppNotification["category"] }) {
  if (category === "ok") return <CheckIcon color="#059669" />;
  if (category === "msg") return <ChatIcon color="#2563eb" />;
  return <AlertIcon color={category === "bad" ? "#dc2626" : "#d97706"} />;
}

export default function NotificationsPage() {
  const state = usePageState();
  const head = PAGE_HEADS.notifications;
  // Newest first: notifications are stored oldest first.
  const items = [...state.notifications].reverse();
  const unread = unreadCount(state);

  // Opening the page, and any notification that arrives while it is open, counts as read.
  useEffect(() => {
    if (store.getState().notifications.some((n) => !n.read)) {
      store.update((draft) => {
        for (const n of draft.notifications) n.read = true;
      });
    }
  }, [unread]);

  return (
    <>
      <PageHead title={head.title} subtitle={head.subtitle} />
      <Card>
        {items.length === 0 ? <p className={styles.emptyState}>{NOTIFICATIONS_PAGE.empty}</p> : null}
        {items.map((n) => (
          <article key={n.id} className={styles.notifItem} data-notification={n.id}>
            <Icon category={n.category} />
            <div>
              <div className={styles.notifTop}>
                <span className={styles.notifTitle}>{n.title}</span>
                <span className={styles.notifTime}>{n.stamp ?? n.time}</span>
              </div>
              <div className={styles.notifText}>{n.text}</div>
            </div>
          </article>
        ))}
      </Card>
    </>
  );
}
