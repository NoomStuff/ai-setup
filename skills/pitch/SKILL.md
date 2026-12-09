---
name: pitch
description: Use when the user asks to pitch ("pitch me ...") a set of designs or improvements.
---

# Pitch

Pitch improvements by building each one in the real project and showing them all on one page: an after screenshot, plus a before and slider when it changes something that exists. Pitches can range from large overhauls to small wins or fresh mockups.

They are visual proposals only, so don't commit anything unapproved

## Making pitches

- Give each pitch a number and a short name, like `3 Clearer labels`, and use both whenever you refer to it. Numbers are permanent, and later rounds continue them.
- Build pitches one at a time from a clean tree and make them work for real. Save each as `pitches/<number>-<slug>.patch` with `git diff --binary` (`git add -N` new files first), then reset, so every patch applies on its own.
- Shoot befores and afters with the same window size, data and app state, so the slider shows only the change.
- Keep `pitches/` in a gitignored working folder when available. Never commit the pitches folder.

## The page

Copy `template.html` from this skill's folder and fill in its JSON block. Change the page wherever your harness or the pitches call for it. Make the file self-contained so users over remote connections can view it, with every shot inlined as a base64 data URI.

Keep the page text brief. Why the pitch exists, optional `note` covers extra info, a real drawback or what the shots can't show. Don't describe what is  already clearly visible. Tag each pitch with its size and kind, and mark your favorites `recommended` and out-of-the-box ideas `wild`.

Render the page inline when the harness can (T3 Code: `html_preview`, then `html_render`; Codex desktop: the `visualize` skill; Claude: `Artifact`), and link the file by absolute path. Anything about a single pitch belongs on the page. Keep the reply for what spans pitches, like which ones work well together, then wait for picks.

## Landing picks

Apply only the picked patches, with `git apply --3way`, resolve conflicts by hand. Rebuild a lost patch from its description and shots. Add requested tweaks and finish rough edges. Keep unpicked patches and the page until the user says to discard them.
