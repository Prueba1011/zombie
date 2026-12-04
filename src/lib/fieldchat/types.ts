import type { BeatId } from "@/story/fieldchat/beats";
import type { Phase } from "@/story/fieldchat/facts";

export type { BeatId, Phase };
export { BEAT_ORDER } from "@/story/fieldchat/beats";

/** Where a queued line comes from. */
export type LineSource = "beat" | "live" | "fallback" | "terminal";

export type ChatMode = "normal" | "takeover" | "trapped";

/** One line that Luis or the terminal will type. The head of the queue is the line being typed. */
export interface QueuedLine {
  id: number;
  text: string;
  source: LineSource;
  /** Set when the source is "beat". */
  beat?: BeatId;
  /** The line whose appearance is the end of its beat. */
  lastOfBeat?: boolean;
}

export type ChatSender = "visitor" | "luis" | "trapped";

export interface ChatMessage {
  id: number;
  sender: ChatSender;
  /** "You", "Luis Ortega" or "Assistant (S-0013)". */
  name: string;
  /** "HH:MM", frozen when the message appears. */
  time: string;
  text: string;
}

export type SilenceStep = "idle" | "waiting" | "typing" | "done";

export interface PendingAnswer {
  /** 1 for the first text sent after the Takeover. */
  ordinal: number;
  dueAt: number;
}

export interface FieldChatState {
  open: boolean;
  unread: number;
  nextId: number;
  /** The Intro_Line is a constant of the view, not an entry. */
  log: ChatMessage[];
  queue: QueuedLine[];
  beats: {
    /** Time of release; presence means released. */
    released: Partial<Record<BeatId, number>>;
    /** Time at which the last line of the beat appeared. */
    ended: Partial<Record<BeatId, number>>;
    /** No further beat is released. */
    dialogueEnded: boolean;
  };
  silence: SilenceStep;
  /** The time at which Luis went silent; the Store's `luisGone` is a boolean. */
  luisGoneAt: number | null;
  takeover: {
    /** "I did it." is in the log. */
    introduced: boolean;
    /** "Check the sensors." is in the log. */
    secondLineAdded: boolean;
    /** Texts sent after the Takeover. */
    visitorMessages: number;
    pendingAnswers: PendingAnswer[];
  };
  /** The one-time flush at the Transfer has run. */
  trapped: { flushed: boolean };
}
