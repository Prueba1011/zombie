import { memo } from "react";
import styles from "./shell.module.css";

export const CHAT_MOUNT_ID = "chat-mount";

/**
 * An empty container at the bottom right of every Page and size. Field_Chat mounts its widget
 * here. It has no React children, so a re-render never clears what Field_Chat places in it.
 */
export const ChatMount = memo(function ChatMount() {
  return <div id={CHAT_MOUNT_ID} className={styles.chatMount} suppressHydrationWarning />;
});
