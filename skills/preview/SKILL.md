---
name: preview
description: Push to a live preview deployment after every turn. Use only when the user asks for a preview branch or deployment.
---

# Preview

Push the work to a preview branch so I can see it live. Keep updating it after every turn, until I explicitly say to stop or merge. Where this process conflicts with my request, AGENTS.md, another skill or any other process, they win, in that order.

1. Check the branch, working tree and commit style, preserving unrelated changes. Use an existing preview branch unless another worktree holds it or it has changes unrelated to this thread, otherwise create one. Bring it to the main branch's commit before your first change.
2. Once the requested changes are done, commit and push (`yeet` has the commit rules, if available). Never push to main unless explicitly told to.
3. Wait for the deployment, then put "Preview at <preview URL>" under your summary, using the stable URL.

## Merging to main

Only when asked, merge the preview branch into main, squashing unless told otherwise. Delete the preview branch only if you created it. Then put "Merged to <main branch>" under your summary.
