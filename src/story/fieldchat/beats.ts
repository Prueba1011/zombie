export type BeatId = "hello" | "walk" | "who" | "panic" | "dark";

/** The order in which the beats play, once each. Requirement 10. */
export const BEAT_ORDER: readonly BeatId[] = ["hello", "walk", "who", "panic", "dark"];

/** The lines of each beat, exactly as Luis types them. Requirement 11. */
export const BEAT_LINES: Record<BeatId, readonly string[]> = {
  hello: ["hey, luis here. field tech", "just parked on central ave for the s6 inlet check", "u got the cam up on ur end?"],
  walk: ["ok grabbing my kit", "walking over to the pole now"],
  who: ["wait", "im still at the van", "i havent even crossed the lot yet", "who is that on the cam??"],
  panic: [
    "theres a guy by the pole",
    "hes holding something long",
    "oh god its a machete",
    "im back in the van. doors locked",
    "no bars out here, only this terminal works",
    "what do i do",
    "r u a real person?? pls answer",
  ],
  dark: ["hes walking to the van", "the lot lights just went out", "i cant see him"],
};
