import { logEvent, store, type ConsoleEvent, type EventCode } from "@/lib/state/store";
import { ensureHeartbeatStarted } from "./heartbeat";
import { advance } from "./ladder";
import { noteRecordedAction } from "./s0001Voice";
import { armSelfAct, bumpTension } from "./tensionAndSelfActs";

export interface RecordOptions {
  value?: string;
  via?: string;
}

/**
 * The Record_Door. Every recorded Visitor action writes its Event through here: the Event under
 * S-0013, then the Heartbeat start, one more Tension, the Self_Act arming and Advance. An LGO
 * skips Advance only.
 */
export function record(code: EventCode, station: string, ref: string, options?: RecordOptions): ConsoleEvent {
  let event!: ConsoleEvent;
  store.batch(() => {
    event = logEvent(store, {
      code,
      session: "S-0013",
      station,
      value: options?.value ?? "",
      ref,
      via: options?.via,
    });
    ensureHeartbeatStarted();
    bumpTension(1);
    armSelfAct();
    if (code !== "LGO") {
      // A message to Luis never gets an S-0001 line.
      if (code !== "AST") noteRecordedAction();
      advance();
    }
  });
  return event;
}
