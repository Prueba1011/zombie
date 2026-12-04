import type { Parameters } from "fast-check";

/**
 * Shared settings for fast-check properties that drive the browser.
 * Each run opens pages and clicks, so the run count stays small.
 */
export const BROWSER_PROPERTY_PARAMS: Parameters<unknown> = {
  numRuns: 12,
  interruptAfterTimeLimit: 50_000,
  verbose: 0,
};

/** Timeout, in ms, that a test hosting a browser property should set for itself. */
export const BROWSER_PROPERTY_TEST_TIMEOUT = 120_000;

// ---------------------------------------------------------------- haunt engine properties

/**
 * Run counts of the haunt engine's property scenarios.
 *
 * `FINAL_NUM_RUNS` holds the intended value of every scenario. `USE_FINAL_NUM_RUNS` is the one
 * switch: while it is false every scenario runs `CURRENT_NUM_RUNS` times, to keep the suite short.
 * Set it to true for the full pass. Nothing else needs to change.
 *
 * Property 1  one effect per ladder step         final 30
 * Property 2  one event per recorded action      final 30
 * Property 3  the three self-acts                final 30
 * Property 4  the four mini-scares               final 30
 * Property 5  ledger integrity                   final 30
 * Property 6  other series are never purged      final 30
 * Property 7  publish gating                     final 40
 * Property 8  nothing changes after the Transfer final 20
 * Property 9  resident values never decrease     final 30
 * Property 10 relaxed release at the Endgame     final 20
 * Property 11 note rewrite threshold             final 40
 * Property 12 undo purge counts missing hours    final 20
 *
 * Site camera:
 * cameraMonotonic  what the camera showed never goes back   final 20
 *
 * Field chat:
 * fieldChatBeatOrder     Property 1  beat lines in order, once        final 20
 * fieldChatBadge         Property 9  badge and peek card              final 30
 * fieldChatReload        Properties 3 and 4  reload mid story         final 20
 * fieldChatTrapped       Property 8  the trapped terminal             final 20
 * fieldChatTakeover      Property 7  answers after the Takeover       final 20
 * fieldChatFallback      Property 5  the first matching rule          final 40
 * fieldChatCameraFollow  Property 10 the camera follows the beats     final 20
 * fieldChatRoute         Properties 11 to 14 (HTTP, no browser)       final 50
 */
export const FINAL_NUM_RUNS = {
  property1: 30,
  property2: 30,
  property3: 30,
  property4: 30,
  property5: 30,
  property6: 30,
  property7: 40,
  property8: 20,
  property9: 30,
  property10: 20,
  property11: 40,
  property12: 20,
  cameraMonotonic: 20,
  fieldChatBeatOrder: 20,
  fieldChatBadge: 30,
  fieldChatReload: 20,
  fieldChatTrapped: 20,
  fieldChatTakeover: 20,
  fieldChatFallback: 40,
  fieldChatCameraFollow: 20,
  fieldChatRoute: 50,
} as const;

export const CURRENT_NUM_RUNS = 10;
export const USE_FINAL_NUM_RUNS = false;

/** Parameters of a property over HTTP, which opens no browser. */
export function httpParams(scenario: keyof typeof FINAL_NUM_RUNS): Parameters<unknown> {
  return { numRuns: USE_FINAL_NUM_RUNS ? FINAL_NUM_RUNS[scenario] : CURRENT_NUM_RUNS, verbose: 0 };
}

/** Parameters of one property scenario (engine or camera), with the run count taken from the switch above. */
export function engineParams(scenario: keyof typeof FINAL_NUM_RUNS): Parameters<unknown> {
  return {
    ...BROWSER_PROPERTY_PARAMS,
    numRuns: USE_FINAL_NUM_RUNS ? FINAL_NUM_RUNS[scenario] : CURRENT_NUM_RUNS,
    interruptAfterTimeLimit: 100_000,
  };
}
