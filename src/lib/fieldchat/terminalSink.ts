import { store } from "@/lib/state/store";
import { appendLuisMessage } from "./messages";
import { enqueue } from "./queue";

/**
 * Haunt-engine hands every Terminal_Line of S-0001 here. Requirements 16.2 to 16.4.
 *
 * - After the Transfer started: the line waits in the queue until the one-time flush adds it to the
 *   log with the others, in order; once the flush has run it goes straight to the log.
 * - After the Takeover: it is typed through the queue and signed "Luis Ortega".
 * - Before both: it is discarded.
 */
export function giveTerminalLine(text: string): void {
  const state = store.getState();
  if (state.transferredSession.active) {
    if (state.fieldChat.trapped.flushed) appendLuisMessage(text);
    else enqueue([{ text, source: "terminal" }]);
    return;
  }
  if (state.takeoverTime !== null) enqueue([{ text, source: "terminal" }]);
}
