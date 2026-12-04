import type { BaseHandler } from "@/lib/state/action-dispatcher";
import { markStep5Done } from "@/lib/state/runbook";
import { store } from "@/lib/state/store";
import { CHAT_COPY } from "@/story/fieldchat/copy";
import { hurryForVisitor } from "@/lib/camera/interfaces";
import { startLiveReply } from "./liveClient";
import { appendVisitorMessage } from "./messages";
import { cancelNudge } from "./nudge";
import { silentWindowOpen } from "./selectors";
import { registerTakeoverMessage } from "./takeover";

/**
 * The Base_Handler of "chatSend". The dispatcher has already written the AST Event (station
 * WV-03) through the Record_Door, so Tension, the Self_Act and Advance are done. A pending beat
 * timer of the camera is shortened, so a visitor who talks to Luis is still there when it ends. Requirements 6.6 to 6.8, 6.11, 18.1 and 20.
 */
export const chatSendHandler: BaseHandler = ({ payload }) => {
  const text = String(payload.text ?? "")
    .trim()
    .slice(0, CHAT_COPY.composer.maxLength);
  if (text === "") return;
  store.batch(() => {
    // The request carries the chat as it was before this message.
    const before = store.getState().fieldChat.log;
    appendVisitorMessage(text);
    markStep5Done();
    // Talking to Luis keeps the visitor close to him: the story comes sooner, and he stops waiting.
    cancelNudge();
    hurryForVisitor();
    const state = store.getState();
    if (state.transferredSession.active) return;
    if (state.takeoverTime !== null) registerTakeoverMessage();
    else if (!silentWindowOpen(state)) startLiveReply(text, before);
  });
};
