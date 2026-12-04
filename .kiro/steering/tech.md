# Tech

## Running

- `npm run dev` serves the console and the field chat route together on localhost, so browser agents can test it there with Luis answering live.
- On this development machine, PowerShell blocks `npm.ps1`, so npm runs as `npm.cmd` (for example `npm.cmd run dev` and `npm.cmd test`).
- On this development machine, npm and npx fail TLS verification (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`) unless Node trusts the Windows certificate store. Set `$env:NODE_OPTIONS = "--use-system-ca"` in the same shell before every `npm.cmd`, `npx.cmd`, `next` and `playwright` command (for example `$env:NODE_OPTIONS = "--use-system-ca"; npm.cmd install`).
- On this development machine, shell commands often return before they finish, and their output is lost. Write command output to a file under `.tmp/` (git-ignored), then wait and read the file. Do not rerun a command just because no output came back.
- Deployment target: Vercel.

## Stack

- Next.js 16.5 (App Router) with TypeScript.
- Leaflet 1.9.4 for the map, loaded on the client only.
- CSS Modules plus one shared `tokens.css` of custom properties.
- A small hand-written store with persistence in `localStorage` under `dataops:v1`; `?fresh` clears it before the first render.

## Field chat route

- `src/app/api/field-chat/route.ts`, Node.js runtime, reads `MODEL_URL`, `MODEL_API_KEY` and `MODEL_NAME` from the environment and calls Azure OpenAI.
- `.env.local` holds the real values and stays out of git. `.env.example` lists every variable the code reads.
- The model's limits come from the role prompt. The client falls back to scripted lines when the call fails or times out.

## Dependencies

- The dependencies named in the approved designs are approved: Next.js, React, TypeScript, Leaflet, Playwright, fast-check, the MCP SDK and sharp. Ask the user before adding anything else.
- Prefer browser APIs, Node built-ins and what Next.js already provides.

## Code rules

- Code, names, comments, docs and commits are in English.
- Story copy, numbers and timings come from BRIEF.md, kept in `src/story/`.

## Commits

- Local git repository on `main`, with no remote for now.
- Cindel Vega is the only author of this project and of every commit.
- Commit messages carry no co-author lines (no `Co-authored-by:` trailers) and no AI or tool attribution.

## Testing

- Tests check behavior through public interfaces only: the console in a real browser, the field chat route over HTTP, and the camera MCP server through its tools. Do not test private internals.
- Browser tests use Playwright with the `msedge` channel, falling back to `chrome`, because the bundled Chromium cannot play the H.264 clips.
- Property-based tests use fast-check to drive the browser with random visitor actions and clock advances.
- `npm test` runs the suite. Automated tests run silently: no sound, and no noisy output beyond the test report.
