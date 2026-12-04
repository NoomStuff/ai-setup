---
name: pitch
description: Use when the user asks to pitch ("pitch me ...") a set of designs or improvements.
---

# Pitch

Pitch improvements by building each one in the real project and showing them all on one page: an after screenshot, plus a before and slider when it changes something that exists. Pitches range from overhauls to small wins and fresh mockups. They are visual proposals only, so don't commit anything unapproved.

1. Look around and/or use the project to find things worth improving.
2. Build one pitch at a time in the real code, editing in place instead of appending overrides. Shoot every screen it touches, after and, if it existed, before. Save it with `git add -N <files it added> && git diff > pitches/03-name.patch`, then revert, remove added files and rebuild before the next, so every pair shows exactly one change.
3. Take every shot with the same window size, data and scroll position. Pairs need identical pixel dimensions.
4. Copy `template.html` from this skill's folder to `pitches/pitches.html` and edit only its JSON data block. Prefer putting `pitches/` inside an existing gitignored working folder, and never commit it. Embed every image as a `data:image/png;base64,...` URI so the file works on a phone or over a remote connection.
5. Check the final page before showing it.

## Showing the page

Render it inline when the harness can. Check your skills and tools for a way, load it, and follow its rules over the template's where they conflict, adapting the page to fit.

- T3 Code: `html_preview`, then `html_render`. Point images at absolute file paths, including in the JSON block, and T3 inlines them.
- Codex in the ChatGPT desktop app: the `visualize` skill. It takes an HTML fragment under 1 MB in the thread's visualization folder, referenced with `visualize{"path":"...","mode":"wide"}` on its own line of the final answer.
- Claude with artifacts: load `artifact-design`, publish with `Artifact` and pass the shots as supporting files.
- Otherwise use a similar flow if your harness supports one.

Always link the self-contained `pitches.html` by absolute path too. Without an inline renderer, that link is the delivery. Report one line per pitch with its patch, say what the shots couldn't show, then wait for picks.

## Landing picks

Apply only the picked patches, in order, with `git apply --3way pitches/NN-name.patch`, resolving conflicts by hand. If a patch is lost, rebuild it from its description and shots. Add requested tweaks and finish anything rough. Never apply pitch files or unpicked pitches. Leave the unpicked patches and page so they can be picked later, and delete them only when the user says to discard them.
