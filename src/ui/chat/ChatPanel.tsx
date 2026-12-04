"use client";

import { closeChat } from "@/lib/fieldchat/openChat";
import { chatMode, statusLine, typingActive } from "@/lib/fieldchat/selectors";
import type { StoreState } from "@/lib/state/store";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import { ChatComposer } from "./ChatComposer";
import { ChatHeader } from "./ChatHeader";
import { CHAT_PANEL_ID } from "./ChatLauncher";
import { ChatLog } from "./ChatLog";
import styles from "./chat.module.css";

/** The dialog (not modal) with the 3 px bar, the header, the log and the Composer. */
export function ChatPanel({ state }: { state: StoreState }) {
  const status = statusLine(state);
  return (
    <section
      id={CHAT_PANEL_ID}
      className={styles.panel}
      role="dialog"
      aria-modal="false"
      aria-label={CHAT_COPY.panelLabel}
      data-chat-panel=""
      data-chat-mode={chatMode(state)}
    >
      <div className={styles.bar} aria-hidden="true" />
      <ChatHeader statusText={status.text} dot={status.dot} onClose={closeChat} />
      <ChatLog
        log={state.fieldChat.log}
        typingName={typingActive(state) ? (chatMode(state) === "normal" ? CHAT_COPY.luisName : CHAT_COPY.terminalName) : null}
      />
      <ChatComposer mode={chatMode(state)} />
    </section>
  );
}
