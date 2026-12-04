"use client";

import { toggleChat } from "@/lib/fieldchat/openChat";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import styles from "./chat.module.css";

export const CHAT_LAUNCHER_ID = "chat-launcher";
export const CHAT_PANEL_ID = "chat-panel";

/** The pill at the bottom right. It toggles the panel and writes no Event. */
export function ChatLauncher({ open, unread }: { open: boolean; unread: number }) {
  return (
    <div className={styles.launcherWrap}>
      <button
        type="button"
        id={CHAT_LAUNCHER_ID}
        data-chat-launcher=""
        className={styles.launcher}
        aria-label={CHAT_COPY.launcherName}
        aria-expanded={open}
        aria-controls={CHAT_PANEL_ID}
        onClick={toggleChat}
      >
        <span className={styles.avatar} aria-hidden="true">
          {CHAT_COPY.avatarText}
        </span>
        <span className={styles.launcherText} aria-hidden="true">
          {CHAT_COPY.launcherName}
        </span>
      </button>
      {unread > 0 ? (
        <span
          className={styles.badge}
          data-chat-badge=""
          role="img"
          aria-label={CHAT_COPY.unreadLabel(unread)}
        >
          {unread}
        </span>
      ) : null}
    </div>
  );
}
