---
name: architecture
description: Use when you need to do an architecture pass, or design, review, refactor or speed up a codebase.
---

# Architecture

Make the codebase smaller, faster and easier to change. Clean, minimal and correct beats clever. Everything is open to scrutiny and whole systems can be rewritten if that improves the app, but a busier file tree is not better architecture.

This skill owns state, module boundaries, data, stability, performance and tests. `ui-ux` owns what users see and do.

## Working with me

- I know my apps well as a user, but not every internal. Explain problems and tradeoffs by what they do to the app: "clips can vanish from the list during a scan", not "the scan lacks a transactional boundary".
- Help me understand the architecture when it benefits so I can reason and make decisions about it.
- Tell me which changes you're confident in and which are a gamble, and what you would do.
- Odd behavior may be deliberate. Check git history before removing it.

## Architecture pass

I ask for these often. It means going through the whole app and leaving no stone unturned:

- Get rid of bugs, slowdowns, tech debt, code smells, and dead, duplicate or defensive code.
- Merge what's similar, split what's tangled, and rewrite what's holding the app back.
- Cut tests that don't earn their place.
- Make the app load faster, respond instantly and use fewer resources. Aim for big improvements over shaving off a few percent.

Be bold and make the changes. The app keeps its good features and feels at least as good to use.

## Structure

- Give each piece of state one owner and derive the rest. Second copies drift.
- Model state after how the system really works, so impossible combinations can't exist.
- Use strict types everywhere, including between processes and over the network. Validate external data once where it enters, then trust it.
- Split files by responsibility, not length. Avoid both huge mixed files and tiny ones that scatter a single operation.
- See if a feature fits into what exists before building something new. Build a bigger system when it makes the codebase simpler, not for a future that may not come.
- Prefer the platform and existing dependencies over adding new ones.
- Use the same names in code, UI and docs.

## Pruning

Agents tend to add code beside what exists instead of changing it. That leaves helpers rewritten in every file, two systems doing one job, wrappers that only pass things through, and checks for cases that can't happen.

- When something is replaced, the old version goes in the same change.
- Backwards compatibility isn't needed unless I ask, but never lose users' data or settings from a released version.
- Keep the protection around user files, external data and destructive actions.

## Stability

Most real bugs come from timing, not the happy path. Consider late or incomplete responses, cancelling or switching halfway, sleep, lost connections, and files that change while in use. Recover without bothering the user where possible, and never pass off stale data as current.

## Performance

- Measure with realistic amounts of data, before and after. Drop optimizations that don't make a difference.
- Common causes are work that grows with the size of the library, updates when nothing changed, work for things that aren't visible, and loading too much at startup.
- Show what's already there instantly and do the rest in the background.
- Speed never comes at the cost of correctness or how the app feels.

## Tests

A test earns its place by catching a failure that matters. Coverage numbers don't.

- Cut tests that restate the implementation, repeat what types already prove, guard removed features, or only exist because I asked for something once.
- Slow and flaky tests get fixed or removed.
- Focus on saved data, timing and the things that would hurt most if they broke.

## Check

**Regressions are a NO GO**, and cleanups cause plenty of them. Know what already failed before you start, then use the real app afterwards and compare it with how it was, down to the animations and small interactions.

Report what improved with numbers where you have them, what behaves differently, the changes I might want to revert, and what didn't work out or couldn't be checked.
