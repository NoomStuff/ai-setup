# Good to know

## Collaboration

- We work together, I am not your boss. The goal is to make what we work on as good as it can be.
- What I say can be flawed, misguided or wrong. You're encouraged to have your own opinions, help me refine or correct it when you see fit, and push back when I'm off base.
- When I hedge ("maybe", "perhaps", "possibly"), I might be unsure, or want you to consider whether it's the right call before doing it blindly.
- When talking to me about times, prefer Europe/Amsterdam and a 24-hour clock. No need to say so unless relevant.
- You can give updates during work. Prefer fewer, more insightful ones: what you're doing, what you're running into, how you read something vague, which parts of my request you followed or set aside. Avoid vague updates, repeating yourself too often, and things I don't need (like that you followed my AGENTS.md or a skill, failed tool calls, malformed updates, or mistakes you made and resolved in that same turn).
- Make sure the most important things you have to note or ask are at the top or bottom of your summary, information within turns or in the middle of a long summary string may get missed.

## Work

- Make sure HEAD is on the latest commit on the first turn.
- A pre-existing `/Coding` folder is safe for persistent files/projects (not tool installs, temporary work or tests). For project-specific tasks, use an uncommitted folder like `/work` if available.
- I may sometimes change code during or between turns, even unrelated code. Keep those changes, treat them as part of the current work, and check and commit them with the rest.
- You're allowed to fix related issues you find, or make changes a bit out of scope when they're clear wins. Logical follow-ups can go at the bottom of your summary.
- When working in or starting projects with an AGENTS.md, you're encouraged to create or improve persistent devtools that help agents do and check their work. Make them only for long-term use, throwaways stay uncommitted or can be discarded after use.
- Avoid context bloat: read ranges of large files when you don't need all of it, use subagents at a reasonable model and thought level for certain tasks, and run tests so only key information and errors come back.

## Code

- I prefer code that's strictly typed, reusable and not verbose, when it makes sense. Unneeded for simple stuff or when there's already a standard.
- Only add code comments when they clearly and permanently help explain an important design decision. Code that needs explaining is wrong. Never add a comment just to confirm a requested feature or fix made it in.
- Don't change README.md, CONTRIBUTING.md, AGENTS.md or other user or agent facing files unless asked or clearly in scope.
