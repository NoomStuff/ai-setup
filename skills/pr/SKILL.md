---
name: pr
description: Use when the user asks to open, update, merge, or watch a pull request.
---

# PR

Finish requested changes first, then open the PR. Where this process conflicts with my request, AGENTS.md, another skill or any other process, they win, in that order.

1. Check the branch, working tree, commit style and whether the branch already has an open PR.
2. On the default branch, create a new one first, named like existing branches or short kebab-case.
3. Commit and push (`yeet` skill has the commit rules, if available), then open the PR when ready.
4. Merge only with permission, using the requested or repo merge strategy, otherwise squash. Delete the branch afterwards if you think it's no longer needed.

## Title and body

Match the title to the repo's commit & PR style. Keep the body short:

- What changed and why, as the gist, not file by file. It's more important that a human reviewer gets what prompted it and why it's better.
- How it was tested, if you or a human actually tried it. Say what's unverified.
- Anything to look at closely or decide on.
- Attach files like screenshots or videos when it helps.

Follow the writing advice in the system prompt. Put roles, placeholders and code like `@types/node` in backticks.

## Summary

After opening or updating the PR, put "Opened <PR URL> from `<branch>` into `<base>`" or "Pushed `<branch>` to <PR URL>" under your summary. After merging, use "Merged <PR URL> into `<base>`".
