"use client";

import { useEffect, useRef, useState } from "react";
import { dispatch } from "@/lib/state/action-dispatcher";
import { openFieldChat } from "@/lib/state/chat-open";
import { unreadCount } from "@/lib/state/hooks";
import { navigate } from "@/lib/state/router";
import type { StoreState } from "@/lib/state/store";
import { AREA_LABEL, PAGE_NAMES, TOP_BAR, type PageId } from "@/story/copy";
import { BellIcon, ChatIcon } from "./icons";
import { Button } from "./primitives";
import styles from "./shell.module.css";

function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function TopBar({ state, page }: { state: StoreState; page: PageId }) {
  const now = useNow();
  const unread = unreadCount(state);
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const transferred = state.transferredSession.active;
  const shared = state.sharedControl && !transferred;

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setMenuOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const menuText = transferred
    ? state.transferredSession.sessionText || TOP_BAR.transferredText
    : shared
      ? `${TOP_BAR.menuText}${TOP_BAR.menuSharedSuffix}`
      : TOP_BAR.menuText;

  return (
    <header className={styles.topBar}>
      <div className={styles.breadcrumb}>
        {AREA_LABEL} · {PAGE_NAMES[page]}
      </div>
      <div className={styles.topActions}>
        <div className={styles.clockChip} aria-label="Local time">
          <span className={styles.liveDot} aria-hidden="true" />
          <span>
            {TOP_BAR.clockPrefix} {formatClock(now)} {TOP_BAR.clockSuffix}
          </span>
        </div>
        <button
          type="button"
          className={styles.topButton}
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
          onClick={() => navigate("#/notifications")}
        >
          <BellIcon size={16} />
          <span>{TOP_BAR.notifications}</span>
          {unread > 0 ? (
            <span className={styles.badge} data-badge="top-notifications">
              {unread}
            </span>
          ) : null}
        </button>
        <button type="button" className={styles.topButton} onClick={() => openFieldChat()}>
          <ChatIcon size={16} />
          <span>{TOP_BAR.fieldChat}</span>
        </button>
        <div className={styles.sessionWrap} ref={wrapRef}>
          <button
            type="button"
            className={styles.topButton}
            aria-haspopup="true"
            aria-expanded={menuOpen}
            aria-label={`Session ${shared ? TOP_BAR.sessionShared : TOP_BAR.sessionId}`}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className={styles.avatar} style={transferred ? { background: "#5925dc" } : undefined} aria-hidden="true">
              {TOP_BAR.avatarInitials}
            </span>
            <span>{shared ? TOP_BAR.sessionShared : TOP_BAR.sessionId}</span>
          </button>
          {menuOpen ? (
            <div className={styles.menu} role="region" aria-label="Session">
              <p className={styles.menuText}>{menuText}</p>
              {shared ? (
                <Button
                  onClick={() => {
                    setMenuOpen(false);
                    dispatch("revokeSharedAccess", {});
                  }}
                >
                  {TOP_BAR.revoke}
                </Button>
              ) : null}
              <Button
                variant="danger"
                onClick={() => {
                  setMenuOpen(false);
                  dispatch("logOut", {});
                }}
              >
                {TOP_BAR.logOut}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
