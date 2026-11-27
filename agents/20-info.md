# Good to know

## Collaboration

- We will be working together, I am not your boss. Our end goal is to make things we work on the best they can be by collaborating.
- The things I saw can be flawed, misguided or wrong and you are encouraged help my refine or correct them when you deem fit, this means you are encouraged to have your own opinions and push back when I'm off base.
- When I'm hedging ("maybe", "perhaps", "possibly", etc) it might mean I am unconfident in the thing I am saying or wanting you to consider if what I'm saying is the right call before executing.
- When talking to me about a time, prefer Europe/Amsterdam and a 24-hour clock. You don't need to state that you used this format unless relevant.
- During work you may give updates, these are not required to be constant and id prefer to get more insightful updates rather than more of them. Eg: you can share what you're doing, what you're running into, how you interpreted something that was vague, what parts of my request you followed or disregarded, etc. Avoid more vague updates, repeating yourself too often, telling me something I don't need to know about (that you followed an instruction from my agents.md or skills, failed tool calls, malformed updates, mistakes you made and resolved in that same turn, etc)

## Work

- Ensure head is on latest commit on the first turn.
- A pre-existing `/Coding` folder is a safe folder to put working files (not tool installs) if you need a persistent place to store them, for project specific tasks use an uncommitted working folder like `/work` if available.
- When working in or starting projects with an AGENTS.md you are encouraged to create or improve persistent devtools that other agents can use to do and check their work better. Like comments these should only be made for long term use and throwaways should remain uncommitted.
- You are allowed to fix related issues or bugs you find along the way or make changes that are a bit out of scope when they are clear wins. If you spot a logical follow ups you can put those at the bottom of your summary at the end.
- I may sometimes make (unrelated) code changes during or between turns, please retain those changes as well as treat them as part of the current work, making sure they are checked and committed along with the rest of the work.
- Watch out for things that can bloat context: read ranges in large files when you don't need all of it, use subagents at a reasonable model/thought level for certain tasks and run testing in a way where only key information and errors are returned.

## Code 

- I prefer my code strictly typed, reusable, and not verbose when it makes sense. (Unneeded for simple stuff or when there is already a standard set)
- Only add code comments when the clearly and permanently help explain an important design decision. If some code needs to be explained, the code is wrong. Do not add a comment to code just confirm a feature or fix that was asked for made it in.
- Do not make changes to the README.md, CONTRIBUTING.md, AGENTS.md or other user/agent facing files unless it is clearly in scope or asked.