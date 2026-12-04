import { scheduler } from "@/lib/engine/timerScheduler";
import { store } from "@/lib/state/store";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import { CHAT_TIMER, CHAT_TIMING } from "@/story/fieldchat/timings";
import { enqueue } from "./queue";
import { startChatTimer } from "./timers";

// Luis asks the visitor something and waits. When no answer comes, he writes once more, so a
// visitor who already stepped back to its report has a reason to look at the chat again.
let nudged = false;

function storyStillQuiet(): boolean {
  const state = store.getState();
  return (
    state.fieldChat.beats.released.panic === undefined &&
    state.takeoverTime === null &&
    !state.transferredSession.active
  );
}

/** A live reply of Luis arrived. A question arms the Nudge, once per page. */
export function armNudgeAfter(reply: string): void {
  if (nudged || !reply.trim().endsWith("?") || !storyStillQuiet()) return;
  startChatTimer(CHAT_TIMER.nudge, CHAT_TIMING.nudgeMs);
}

/** The visitor answered: Luis has no reason to insist. */
export function cancelNudge(): void {
  if (scheduler.isPending(CHAT_TIMER.nudge)) scheduler.cancel(CHAT_TIMER.nudge);
}

/** The effect of "chat-nudge". */
export function sendNudge(): void {
  if (nudged || !storyStillQuiet()) return;
  nudged = true;
  enqueue([{ text: CHAT_COPY.nudge, source: "fallback" }]);
}
