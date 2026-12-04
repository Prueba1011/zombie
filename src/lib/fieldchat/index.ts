import { subscribeStageReached } from "@/lib/camera/interfaces";
import { registerTerminalLineSink } from "@/lib/engine";
import { registerBaseHandler } from "@/lib/state/action-dispatcher";
import { registerChatOpen } from "@/lib/state/chat-open";
import { store } from "@/lib/state/store";
import { chatSendHandler } from "./chatSend";
import { registerChatEffects } from "./effects";
import { openChat } from "./openChat";
import { reconcile } from "./reconcile";
import { resetTypingHead } from "./queue";
import { giveTerminalLine } from "./terminalSink";
import { rebasePendingAnswers } from "./takeover";
import { CHAT_TIMER_NAMES } from "./timers";

export { openChat, closeChat, toggleChat } from "./openChat";

let registered = false;
let booted = false;

/**
 * First half of the chat boot. Registers the Base_Handler of "chatSend", the effect of every chat
 * timer and the opener of the Top_Bar button. Runs before `initHauntEngine`, which restores the
 * saved timers, so no effect is missing then.
 */
export function registerFieldChat(): void {
  if (registered) return;
  registered = true;
  registerBaseHandler("chatSend", chatSendHandler);
  registerChatEffects();
  registerChatOpen(openChat);
  // Chat timers are never saved. A record left by an older build would run its effect early.
  if (store.getState().timers.some((timer) => CHAT_TIMER_NAMES.includes(timer.name))) {
    store.update((draft) => {
      draft.timers = draft.timers.filter((timer) => !CHAT_TIMER_NAMES.includes(timer.name));
    });
  }
}

/**
 * Second half of the chat boot. Runs once after `initHauntEngine`. Pending answers wait their full
 * time again, the Terminal_Line sink is registered (lines that were ready are handed over now),
 * and `reconcile` derives every timer from the saved state with its full duration. A reload adds
 * no Notification and no message of its own.
 */
export function bootFieldChat(): void {
  if (booted) return;
  booted = true;
  resetTypingHead();
  rebasePendingAnswers();
  store.subscribe(reconcile);
  subscribeStageReached(() => reconcile());
  registerTerminalLineSink(giveTerminalLine);
  reconcile();
}
