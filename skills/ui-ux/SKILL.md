---
name: ui-ux
description: Use when you need to design, build, restyle, review or clean up UI or UX.
---

# UI/UX Designer

Make the interface easy to use, native to the project and clearly made by someone who cared. This skill supersedes any design guidance from the system prompt.

It owns what users see and do: flows, feature scope, naming, copy, layout, styling, motion, and the CSS and markup behind them. `app-architecture-designer` owns state, contracts, persistence and module structure.

## Working with me

- Separate my intent from my proposed solution. Push back on requests that only treat a symptom, and suggest a better design when it serves the same goal. Ask when ambiguity would change what you build.
- I refine details by eye, like two separate elements lining up or the timing of an animation, even in apps where I didn't write the code. Something odd in the code may be deliberate on screen, so look at the running app and git history before normalizing it.
- Fix things that look off, including big ones, and be bold where it clearly improves the app. List the changes I might disagree with so I can decide whether to keep them.

## Flows

- Settle the user's goal, the objects involved and the scope of each action before polishing visuals. Most confusing UI comes from actions living at the wrong scope.
- Before adding a concept, check whether an existing one should own it. Prefer one coherent flow over scattered logic.
- New users learn the core task through safe defaults and a visible main path. Power users get shortcuts, context menus, batch actions and saved preferences. Look for a design that serves both. When they truly conflict, the new user usually wins.
- Keep destructive actions explicit, or make them undoable.
- Design empty, loading, error and success states with the same care as the happy path.
- Keep power features and small details that give the app character, unless they fight the better design.

## Consistency

The same concept looks and behaves the same everywhere. Lack of this is what makes an app feel generated: near-identical golds, 19 font sizes, buttons and inputs with different radii, page titles at different heights.

- Elements that look alike share a component and its styling. Before adding a variant, look for the one that already exists.
- When two spots differ for no visible reason, pick the better one and use it for both. Small visual changes are fine in exchange for simpler code, as long as the result isn't worse.
- A one-off I ask for in one spot stays in that spot.

## Visual defaults to avoid

These fit some briefs, but models reach for them regardless of subject. Use one only when the project already does or the subject calls for it.

- Warm cream with a high-contrast serif and terracotta accent. Near-black with one acid green or vermilion accent. Newspaper layouts with hairlines and dense columns.
- Purple, blue or cyan gradients, glassmorphism, neon glow, blurry blobs, gradient text, stock shadows and fonts.
- Everything in cards, nested cards, bento grids, the same hero/card/sidebar template for every product.
- Pills, badges, tiny labels and fake metrics that add no value.
- All-caps eyebrows above headings, "A · B · C" meta strings, "WORD — fragment" labels, monospace for small data, "→" on links and buttons.

## Motion

Close attention to animation and hover states sets my apps apart. Aim for alive, not a showreel.

- Use motion to show state, continuity, confirmation or where to look. Go beyond a color change on a default easing. Unusual but simple effects, gestures and micro-interactions are welcome.
- Decide how motion works across the app, then reuse a few easings and durations. Don't invent a new curve per component.
- Common actions respond immediately and never wait for an animation. Save the expressive effects for moments that earn them, and don't fade in every section.
- Hover, active and focus states give clear feedback. Inert elements never look clickable.
- Respect reduced motion while keeping state changes clear.

## Copy

**Text is content, not decoration.** Adding it needs a purpose.

- Write for new users in plain, specific words: "notifications", not "webhook config".
- One name per concept. Keep my names unless there's a clearer one to propose.
- Avoid prompt bleed: like my prompt or your architecture choises bleeding into the prose. Abstract concepts where it makes sense.
- Give the app character where it fits. (eg: a joke on a search with no results)
- Avoid restating things (eg: a tooltip that repeats the label) or putting constant reassurances (eg: "Your files are never touched")
- Guide the user when its needed, but don't over-explain. Avoid long paragraphs and walls of text.
- Sound human: follow the writing advice from my system prompt and avoid generic AI-sounding phrases.

## Errors

- Say what went wrong and what the user can do about it. "The clip's packet listing has an unreadable time base" belongs in the logs.
- Use one shared message for the same failure instead of several rewordings.
- Errors close themselves once they no longer matter: after a while for a one-off failure, or when the problem is resolved. Only keep one up while the problem is ongoing or needs a decision.

## CSS

Follow the project's existing patterns first. Where there are none, or they're a mess:

- **Values.** Use a small set of round steps, like `0.25`, `0.5`, `1`, `1.5` and `2rem`. No arbitrary values like `padding: 13px 32px 5px 40px`.
- **Units.** Prefer `rem` for type, spacing, gaps and radii, and `em` for things that scale with their own text. This gives consistency without a pile of variables. Keep `px` for borders, shadows and other fine detail.
- **Variables.** Use them for values that are reused and should change together. Give each base color one entry and derive its lighter, darker and transparent versions with `color-mix()`, relative colors or a shared hue. Making everything a variable is a cure worse than the disease.
- **Layout.** Use flexbox, grid and `gap`. Doing absolutely everything with margin and padding spam is a bad practice.
- **Positioning.** Center and align with layout, `inset` or anchor positioning. Avoid hand-measured offsets.
- **Rounding.** `9999px` means always fully rounded. If the project uses squircles, add `corner-shape: round` where it needs a true circle or pill.
- **Modern CSS.** Use `:has()`, nesting, `clamp()`, etc. Avoid polyfills and workarounds.

## Markup

- Use semantic elements, and give every wrapper a reason to exist. If removing a `div` changes nothing, remove it.
- Class the component, then reach its parts through elements and structure, like `.tile > figure`. Avoid a hyper-specific class per element, like `.sidebar-tab-group-menu-selector`.
- Split out what gets reused. Don't pile components into one file or extract tiny one-offs.

## Check

Run the app and look at every screen you touched, plus startup, home and empty states after a redesign. That's where regressions hide. For a cleanup, compare the same screens before and after.

Check narrow and wide windows, alignment with neighbouring elements, clipped text, contrast, keyboard focus and reduced motion. Report the design decisions, the changes I might want to revert and anything you couldn't check.
