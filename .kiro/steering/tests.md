---
inclusion: fileMatch
fileMatchPattern: ["tests/**", "playwright.config.*"]
---

# Behavior tests

BRIEF.md section 13 is the source. Tooling and machine notes are in `tech.md`.

## What a test may touch

- Only public interfaces: the console in a real browser, `POST /api/field-chat` over HTTP, and the camera MCP server through its tools.
- No test imports a module from `src/` or `tools/`. No snapshots, no checks on internal state.

## Browser scenarios

- Playwright with the `msedge` channel, falling back to `chrome`, because the bundled Chromium cannot play the H.264 clips.
- Every scenario starts with `?fresh`, a controlled clock and the field chat route stubbed.
- Assert what the page shows: visible text, the Activity log, notifications, dialogs, the camera tile, the chat log.
- Sound stays off. Output stays at the test report.

## Property scenarios

fast-check drives the browser with random sequences of visitor actions and clock advances, and checks at every step before the transfer:
- every assessment in Compliance has a matching LDA row under S-0013 in the Activity log, and the total equals the sum of the table;
- the DOM holds only the current page;
- no visible text, title or attribute contains "ZOMBIE";
- the camera stage never goes down;
- Luis's lines appear in the order of BRIEF section 8.

## Running

- Redirect output to `.tmp/` (for example `npm.cmd test > .tmp/test.txt 2>&1`), wait, then read the file.
