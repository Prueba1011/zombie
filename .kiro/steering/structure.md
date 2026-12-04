# Structure

```
src/
  app/              Next.js App Router: page.tsx (server, metadata) and api/field-chat/route.ts
  lib/              app logic by area: data, state, engine, camera, fieldchat
  pages-console/    one component per console page
  ui/               the console shell and shared UI: toasts, modal, chat widget, charts, map, tokens.css
  story/            typed story content: every line of copy, IDs, timings and amounts
public/cam/         generated camera clips, ref_day.gif and manifest.json
assets/
  data/             readings.json
  prompts/          luis-role.md and camera-frames.md
  cam-src/          generated camera frames
  fonts/            bundled fonts with their licence
tools/camera-mcp/   the camera MCP server and the clip builder (.work/ is its git-ignored scratch folder)
tests/              behavior tests: browser scenarios, the field chat route, the camera MCP tools
```

## Rules

- `src/app/page.tsx` renders `ConsoleRoot`, which loads the console on the client only. Nothing from the console renders on the server.
- Story text lives in `src/story/`. Pages, engine and chat read their copy from there and never hard-code story lines.
- `src/lib/` holds the logic for each area. Each area exposes the interfaces the other specs plug into; other areas use those interfaces rather than reaching inside.
- `src/pages-console/` is named this way so Next.js does not treat it as the Pages Router.
- The field chat route is the only server code in the app. It reads the role prompt from `assets/prompts/luis-role.md`.
- Generated media is committed: frames in `assets/cam-src/`, clips and the manifest in `public/cam/`. They are produced by the camera MCP server, not edited by hand.
- `tools/` holds development tools. The app never imports from `tools/`.
- `tests/` holds every test. Tests use the app the way a visitor or a client does.
