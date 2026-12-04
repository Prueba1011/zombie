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
