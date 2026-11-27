---
name: app-architecture-designer
description: Design new app architecture, review existing apps, or refactor substantial structural and code-quality problems. Use for important architecture decisions and full app reviews.
---

# App architecture

Make the codebase easier to understand, change and trust. Replace large parts when that solves a real problem. A busier file tree is not better architecture.

This skill owns state, module boundaries, data contracts, persistence, reliability, performance and code quality. `ux-product-designer` owns behavior and wording, `ui-visual-designer` owns appearance. A full review can use all three. Internal cleanup keeps the agreed behavior.

## Understand first

Read the implementation and primary flow. Be direct about weak design and propose substantial changes when justified. Note what works and must stay, including small interactions that make the app feel good. Surprising behavior may be intentional, so investigate before calling it a bug.

Respect whether I asked for findings, a plan or implementation, and any areas I excluded along the way. In reviews, rank problems by effect on correctness, usability, performance and future work. Explain the concrete problem, the responsible code and what the fix improves. Separate verified failures from concerns and preferences.

## New apps

Start from the workflow and the app's objects, actions and saved state. Ask only about ambiguity that changes what gets built. Study reference projects I give you and decide what to reuse, adapt or rebuild. Keep to the chosen stack and scope. When asked to implement, finish a usable app, not a shell or mockup.

## Structure

- Use strict types when available, including at boundaries, and check the tooling enforces them.
- Give state and behavior clear owners. Keep it local until sharing has a purpose, and avoid duplicate representations that can drift.
- Split by responsibility and reuse where repetition is meaningful. Avoid both huge mixed files and tiny files that scatter one operation. An abstraction should make the next change easier.
- Remove dead code, redundant wrappers, obsolete settings and replaced paths. Backwards compatibility isn't a default requirement unless requested.
- Cut defensive code you can't justify. Keep protection at external boundaries and around consequential operations.

Fewer lines only help if the result stays clear and keeps the required behavior. Never quietly drop guarantees or user data to simplify, and explain changes that aren't obvious improvements.

## Tests

- Protect meaningful behavior and real failure modes, not trivia. We don't need coverage numbers, just confidence the critical parts don't regress.
- Remove temporary and duplicate tests and ones that restate the implementation. Rewrite or remove stale ones.
- Use whatever verifies best, which may mean running and driving the app. Add ways for agents to check app state when useful.

## Verify

**Regressions are a NO GO.** Run the project's checks and compare the real app before and after. For performance, measure realistic workloads, check that responsiveness and resource use actually improve, and confirm results stay correct. Report what changed, why it helps, what you verified, intentional behavior changes, non-obvious tradeoffs, remaining concerns, and what you couldn't check.
