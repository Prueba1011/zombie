"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { consumeComposerFocus, subscribeComposerFocus } from "@/lib/fieldchat/openChat";
import { trappedReply } from "@/lib/fieldchat/trapped";
import type { ChatMode } from "@/lib/fieldchat/types";
import { dispatch } from "@/lib/state/action-dispatcher";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import styles from "./chat.module.css";

/**
 * One text field and one button for the three modes. Enter and the button share one submit path.
 * It keeps its draft while lines arrive and the Page re-renders. In the trapped terminal the text
 * goes straight to the log and nothing is dispatched.
 */
export function ChatComposer({ mode }: { mode: ChatMode }) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const trapped = mode === "trapped";

  // Opening the panel (or pressing the Top_Bar button) moves the focus here.
  useEffect(() => {
    const take = () => {
      if (consumeComposerFocus()) inputRef.current?.focus();
    };
    take();
    return subscribeComposerFocus(take);
  }, []);

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = text.trim();
    if (trimmed === "") return;
    if (trapped) trappedReply(trimmed);
    else dispatch("chatSend", { text: trimmed });
    setText("");
    inputRef.current?.focus();
  }

  const label = trapped ? CHAT_COPY.composer.trappedLabel : CHAT_COPY.composer.label;
  const placeholder = trapped ? CHAT_COPY.composer.trappedPlaceholder : CHAT_COPY.composer.placeholder;
  const button = trapped ? CHAT_COPY.composer.trappedButton : CHAT_COPY.composer.button;

  return (
    <form className={styles.composer} onSubmit={submit} data-chat-composer="">
      <input
        ref={inputRef}
        type="text"
        className={styles.input}
        value={text}
        maxLength={CHAT_COPY.composer.maxLength}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" className={styles.send}>
        {button}
      </button>
    </form>
  );
}
