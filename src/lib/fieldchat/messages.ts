import { store } from "@/lib/state/store";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import { formatHHMM, nowMs } from "./clock";
import type { ChatSender } from "./types";

function append(sender: ChatSender, name: string, text: string, countsAsUnread: boolean): void {
  const time = formatHHMM(nowMs());
  store.update((draft) => {
    const chat = draft.fieldChat;
    chat.log.push({ id: chat.nextId, sender, name, time, text });
    chat.nextId += 1;
    // Only a line of Luis or of the terminal that appears while the panel is closed counts.
    if (countsAsUnread && !chat.open) chat.unread += 1;
  });
}

/** A line of Luis or of the terminal. Adds 1 to the unread count while the panel is closed. */
export function appendLuisMessage(text: string): void {
  append("luis", CHAT_COPY.luisName, text, true);
}

/** A message of the Visitor. Never counts as unread. */
export function appendVisitorMessage(text: string): void {
  append("visitor", CHAT_COPY.visitorName, text, false);
}

/** A text typed in the trapped terminal. Never counts as unread. */
export function appendTrappedMessage(text: string): void {
  append("trapped", CHAT_COPY.trappedName, text, false);
}
