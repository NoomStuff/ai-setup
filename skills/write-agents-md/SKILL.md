---
name: write-agents-md
description: Use when you need to write or improve the project's AGENTS.md file.
---

# Write AGENTS.md

Write a compact file that changes how future agents make decisions. The best ones read like short product manuals, not repo summaries or coding-style dumps. My AGENTS.md files explain **WHY** and **HOW** we build, not **WHAT** or **WHERE**.

Key reference files:
- [AcroClip](https://github.com/noomstuff/acroclip/blob/main/AGENTS.md)
- [AttaCut](https://github.com/noomstuff/attacut/blob/main/AGENTS.md)
- [Better Osiris](https://github.com/noomstuff/better-osiris/blob/main/AGENTS.md)

## Understand the project

Read existing instruction files and enough of the repo to know the app. Check AGENTS.md history or past threads when available. Ask when that would make the result more correct.

## What goes in

One short description of the product and intended experience, then only the sections it needs, such as ordered priorities, scope boundaries, safety or correctness rules, a glossary of important terms, non-obvious architecture and ownership.

- Write observable rules. "Don't scopecreep" says little. "Growth needs a reason tied to making clipping, managing clips, or sharing them better" constrains implementation.
- Keep my wording and personality. Better Osiris saying the official client "annoys me" explains more than corporate prose.
- Leave out generic advice, directory trees, dependency lists and other facts easy to rediscover, long command lists, temporary tasks, bug lists and speculative rules.

## What stays out

Don't force a template. AcroClip needs solid recording capabilities, AttaCut needs export guarantees, Better Osiris needs view boundaries and timetable terms. Structures differ because risks differ.

- Command lists, directory trees, dependency lists, and other facts easy to rediscover.
- Temporary tasks, bug lists, and speculative rules.
- Generic advice, like "use the right tool for the job" or "keep your code clean."

## Revising

Keep deliberate choices, fix stale details and sharpen vague lines. Prefer rewriting a section over appending exceptions, and add a rule only after a real concept or recurring failure justifies it. Delete any line that won't change an agent's choice, won't hold across many tasks, isn't supported by the product or user history, or belongs at another scope. Report the meaningful changes.
