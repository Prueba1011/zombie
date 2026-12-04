/** Every duration and limit of the field chat, in milliseconds unless the name says otherwise. */
export const CHAT_TIMING = {
  /** "chat-hello", after the first visit to Stations. */
  helloMs: 1_500,
  /** "chat-dark", after the last line of the beat panic. */
  darkMs: 6_000,
  /** "chat-silence", after the last line of the beat dark. */
  silenceMs: 7_000,
  /** "chat-silence-typing". */
  silenceTypingMs: 6_000,
  /** "chat-takeover-second-line", after "I did it.". */
  takeoverSecondLineMs: 2_500,
  /** "chat-takeover-answer", after a message sent after the Takeover. */
  takeoverAnswerMs: 2_500,
  /** "chat-nudge", after a live reply of Luis that asks the visitor something. */
  nudgeMs: 14_000,
  /** "chat-reply-timeout", the Client_Timeout. */
  replyTimeoutMs: 20_000,
  /** Typing delay: base plus a time per character. */
  typingBaseMs: 1_100,
  typingPerCharMs: 40,
} as const;

/** The limits of the route. */
export const ROUTE_LIMITS = {
  providerTimeoutMs: 15_000,
  maxBodyBytes: 8_192,
  maxQuestionChars: 500,
  maxFactChars: 500,
  maxAlreadyTyped: 8,
  maxRecentChat: 6,
  rateLimitCount: 30,
  rateWindowMs: 600_000,
  maxCompletionTokens: 2_000,
} as const;

/** The names of the timers of the field chat. */
export const CHAT_TIMER = {
  hello: "chat-hello",
  lineTyping: "chat-line-typing",
  dark: "chat-dark",
  silence: "chat-silence",
  silenceTyping: "chat-silence-typing",
  takeoverSecondLine: "chat-takeover-second-line",
  takeoverAnswer: "chat-takeover-answer",
  replyTimeout: "chat-reply-timeout",
  nudge: "chat-nudge",
} as const;
