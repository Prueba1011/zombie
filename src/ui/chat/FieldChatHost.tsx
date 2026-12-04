"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { peekModel } from "@/lib/fieldchat/selectors";
import { useStoreState } from "@/lib/state/hooks";
import { CHAT_MOUNT_ID } from "../ChatMount";
import { ChatLauncher } from "./ChatLauncher";
import { ChatPanel } from "./ChatPanel";
import { ChatPeekCard } from "./ChatPeekCard";
import styles from "./chat.module.css";

/**
 * Always mounted by the Console. It renders into the Chat_Mount of the Shell, so a Page re-render
 * never touches it and the Composer keeps its draft. The mount sits below the Camera_Alert and the
 * Shared_Modal in the stacking order.
 */
export function FieldChatHost() {
  const state = useStoreState();
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setTarget(document.getElementById(CHAT_MOUNT_ID));
  }, []);

  if (!target) return null;

  const chat = state.fieldChat;
  const peek = peekModel(state);

  return createPortal(
    <div className={styles.stack}>
      {chat.open ? <ChatPanel state={state} /> : null}
      {peek ? <ChatPeekCard nameLine={peek.nameLine} text={peek.text} /> : null}
      <ChatLauncher open={chat.open} unread={chat.unread} />
    </div>,
    target,
  );
}
