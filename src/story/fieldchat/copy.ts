/** Every string the chat widget shows outside the lines of Luis. Requirements 2, 4, 15, 17 and 26. */
export const CHAT_COPY = {
  launcherName: "Field chat",
  avatarText: "LO",
  luisName: "Luis Ortega",
  visitorName: "You",
  trappedName: "Assistant (S-0013)",
  panelLabel: "Field chat",
  closeLabel: "Close",
  introLine:
    "Field chat with the technician on site at S6 (terminal WV-03 in the service van). Use it for the field check in step 5.",

  status: {
    normal: "Field technician · terminal WV-03 · S6 site",
    normalTyping: "typing…",
    takeover: "Terminal WV-03 · session S-0001",
    takeoverTyping: "Terminal WV-03 · typing…",
    trapped: "Terminal WV-03 · session S-0013",
  },

  composer: {
    label: "Message Luis",
    placeholder: "Message Luis",
    button: "Send",
    trappedLabel: "Type the service session's reply",
    trappedPlaceholder: "Type the service session's reply",
    trappedButton: "Reply",
    maxLength: 500,
  },

  /** The log region and the badge. */
  logLabel: "Field chat messages",
  unreadLabel: (count: number): string => `${count} unread ${count === 1 ? "message" : "messages"}`,
  launcherWithUnread: (count: number): string =>
    `Field chat, ${count} unread ${count === 1 ? "message" : "messages"}`,
  /** The visible and announced text of a typing state. */
  typingText: "typing…",
  /** Who types in the log's typing row once S-0001 holds the terminal. */
  terminalName: "Terminal WV-03",
  /** Luis insists once when his question gets no answer. */
  nudge: "u there?? pls check the cam, i cant see him from here",
} as const;
