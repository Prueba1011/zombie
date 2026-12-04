"use client";

import { useLayoutEffect, useRef } from "react";
import type { ChatMessage } from "@/lib/fieldchat/types";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import styles from "./chat.module.css";

/**
 * The Intro_Line and every message, as plain text, then a typing row while someone types. It
 * exists only while the panel is open. It is a polite live region, so each new message is
 * announced; the typing row is hidden from it, as the header already says who is typing.
 */
export function ChatLog({ log, typingName }: { log: readonly ChatMessage[]; typingName: string | null }) {
  const ref = useRef<HTMLDivElement>(null);

  // On open, and whenever a message arrives, the log shows its last message.
  useLayoutEffect(() => {
    const element = ref.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [log.length, typingName]);

  return (
    <div
      ref={ref}
      className={styles.log}
      role="log"
      aria-live="polite"
      aria-label={CHAT_COPY.logLabel}
      data-chat-log=""
    >
      <div className={styles.intro} data-chat-intro="">
        {CHAT_COPY.introLine}
      </div>
      {log.map((message) => {
        const right = message.sender !== "luis";
        return (
          <div
            key={message.id}
            className={`${styles.message} ${right ? styles.message_right : styles.message_left}`}
            data-chat-message=""
            data-sender={message.sender}
          >
            <div className={styles.meta} data-chat-meta="">
              {message.name} · {message.time}
            </div>
            <div className={`${styles.bubble} ${right ? styles.bubble_right : styles.bubble_left}`} data-chat-text="">
              {message.text}
            </div>
          </div>
        );
      })}
      {typingName ? (
        <div className={`${styles.message} ${styles.message_left}`} data-chat-typing="" aria-hidden="true">
          <div className={styles.meta}>{typingName}</div>
          <div className={`${styles.bubble} ${styles.bubble_left}`}>{CHAT_COPY.typingText}</div>
        </div>
      ) : null}
    </div>
  );
}
