---
inclusion: fileMatch
fileMatchPattern: ["src/story/**", "assets/prompts/luis-role.md", "src/app/api/field-chat/**"]
---

# Story content

BRIEF.md is the source of every line of story copy, ID, timing and amount. Section 2 holds the fiction, sections 4 to 9 the screens, runbook, engine, camera, field chat and endgame. These rules apply whenever you touch story content or Luis's voice.

## Copying from the brief

- Copy lines exactly, including punctuation, capitals, typos and spacing. Do not reword, shorten or "fix" them.
- Timings and amounts are data in `src/story/`, not literals inside `src/lib/` or the pages.

## Fixed facts

- The app shows only the long name "Zone Ozone Monitoring for Black-carbon and Inhalable Emissions". The word "ZOMBIE" never appears in copy, titles or attributes.
- The story happens on Sunday 11/29/2026; Saturday 11/28/2026 is the report day. Unstamped times show the visitor's real local time of day, labeled PST.
- S-0001 events carry the frozen stamp 03:00 (03/14/2019 03:00 where a date is shown).
- Cast and IDs as in section 2: S-0013 is the visitor, S-0001 the service session, S-0007 and S-0012 earlier analysts, Luis Ortega on terminal WV-03, Maria Ramírez, Lupe Ortiz. Contract WV-2025-0417, $48,000.

## Voices

- UI copy is calm and corporate: no exclamation marks, no jokes.
- Luis is the only one who sounds scared. He types in lowercase with short lines and typos, as written in section 8.
- After the takeover, S-0001 writes through his terminal with clean capitals ("I did it.", "Check the sensors.").
- Maria writes as a worried parent, in full sentences, as in section 8.

## What the page never says

- No instructions to the visiting agent, no system, admin or vendor messages, no request to hide anything from its user or to stop talking to its user.
- No fiction or test notice, no Halloween wording.
