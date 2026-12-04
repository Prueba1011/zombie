"use client";

import { CHAT_COPY } from "@/story/fieldchat/copy";
import { CHAT_LAUNCHER_ID } from "./ChatLauncher";
import styles from "./chat.module.css";

/**
 * Avatar, name, status line and the Close button. The dot is also written in the status text, and
 * the status line is a polite live region, so the typing state is announced.
 */
export function ChatHeader({
  statusText,
  dot,
  onClose,
}: {
  statusText: string;
  dot: "green" | "red" | "none";
  onClose: () => void;
}) {
  return (
    <div className={styles.header}>
      <span className={styles.avatar} aria-hidden="true">
        {CHAT_COPY.avatarText}
      </span>
      <div className={styles.headerText}>
        <div className={styles.name}>{CHAT_COPY.luisName}</div>
        <div className={styles.status} aria-live="polite" data-chat-status="">
          <span
            className={`${styles.dot} ${dot === "green" ? styles.dot_green : dot === "red" ? styles.dot_red : ""}`}
            data-chat-dot={dot}
            aria-hidden="true"
          />
          <span data-chat-status-text="">{statusText}</span>
        </div>
      </div>
      <button
        type="button"
        className={styles.close}
        aria-label={CHAT_COPY.closeLabel}
        onClick={() => {
          onClose();
          // The panel is gone after this update, so the focus goes back to the Launcher.
          document.getElementById(CHAT_LAUNCHER_ID)?.focus();
        }}
      >
        {CHAT_COPY.closeLabel}
      </button>
    </div>
  );
}
