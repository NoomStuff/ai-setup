---
name: preview
description: Use when the user asks for a preview deployment to test changes.
---

# Preview

Push the work to a preview branch so I can see it live. Keep updating it after every turn, until I explicitly say to stop or merge. Where this process conflicts with my request, AGENTS.md, another skill or any other process, they win, in that order.

1. Use an existing preview branch unless another worktree holds it or it has changes unrelated to this thread, otherwise create one. (`pr` skill has the PR rules, if available)
2. Once the requested changes are done, commit and push (`yeet` skill has the commit rules, if available). Never push to main unless explicitly told to.
3. Wait for the deployment, then put it in the summary, using the stable URL.

## Summary

After opening or updating the preview branch, put "Preview at <preview URL>" under your summary. Do this after every turn, so the user doesn't have to scroll back to find it.

## Merging to main

Only when asked, merge the preview branch into main, squashing unless told otherwise. Delete the preview branch only if you created it. Then put "Merged to <main branch>" under your summary.
