import { FALLBACK_RULES } from "@/story/fieldchat/fallbacks";
import type { Phase } from "./types";

const WORD_CHAR = "[\\p{L}\\p{N}_]";

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A keyword matches as a case-insensitive whole word: letters, digits and underscore are word characters. */
function holdsWord(text: string, keyword: string): boolean {
  const pattern = new RegExp(`(?<!${WORD_CHAR})${escapeRegExp(keyword)}(?!${WORD_CHAR})`, "iu");
  return pattern.test(text);
}

/** The reply of the first rule that matches the text and the Phase. Requirement 19. */
export function chooseFallback(text: string, phase: Phase): string {
  for (const rule of FALLBACK_RULES) {
    if (rule.phases && !rule.phases.includes(phase)) continue;
    if (rule.keywords && !rule.keywords.some((keyword) => holdsWord(text, keyword))) continue;
    return rule.reply;
  }
  // Every Phase is covered by the last two rules, so this line is not reached.
  return FALLBACK_RULES[FALLBACK_RULES.length - 1].reply;
}
