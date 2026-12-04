"use client";

import { openChat } from "@/lib/fieldchat/openChat";
import styles from "./chat.module.css";

/**
 * The card above the Launcher while the panel is closed and a line is unread or Luis is typing.
 * The wrapper is a polite live region, so its appearance is announced.
 */
export function ChatPeekCard({ nameLine, text }: { nameLine: string; text: string }) {
  return (
    <div className={styles.peekWrap} role="status" data-chat-peek-wrap="">
      <button
        type="button"
        className={styles.peek}
        data-chat-peek=""
        aria-label={`Open field chat. ${nameLine}. ${text}`}
        onClick={openChat}
      >
        <span className={styles.peekName} data-chat-peek-name="">
          {nameLine}
        </span>
        <span className={styles.peekText} data-chat-peek-text="">
          {text}
        </span>
      </button>
    </div>
  );
}
