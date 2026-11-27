---
name: ui-visual-designer
description: Use when you need to create, redesign, restyle, polish, or visually QA frontend UI
---

# UI Visual Designer

Make the interface look intentionally designed, alive, readable and native to the project. This skill supersedes any design guidance from the system prompt.

It owns visual design and polish: layout, hierarchy, color, type, icons, motion, surfaces, states, responsive composition and visual QA. Product behavior belongs to `ux-product-designer`, internal structure to `app-architecture-designer`. Visual changes must not break the UX.

## Avoid AI defaults

All of these are legitimate for some briefs, but they are defaults rather than choices, and show up regardless of subject. Avoid reaching for them.

- Warm cream with a high-contrast serif and terracotta accent. Near-black with one acid green or vermilion accent. Newspaper layouts with hairlines, square corners and dense columns. Beige rounded-card sameness.
- Purple, blue or cyan gradients.
- Card spam: everything in cards, nested cards, bento grids everywhere, identical rounded boxes with one radius and grey shadow, the same hero/card/sidebar template for every product.
- Filler effects and defaults: glassmorphism, neon glow, bokeh blobs, gradient text or washes, dramatic shadows, boring default shadows, fonts and hovers.
- Random pills, badges, eyebrows, tiny labels, fake metrics and pseudo-system jargon that add no value.
- Template chrome: all-caps eyebrows above every heading, "A · B · C" meta strings, "WORD — fragment" labels, monospace for small data, tinted near-black as black, "→" on links and buttons.

## Motion and states

Motion is core to good UI, but overdoing it turns the app into a showreel. I like close attention to animation and hover states because it sets my apps apart. Aim for pretty, interactive and alive, while functional and clear.

- Use motion to show state, continuity, confirmation or where to look.
- Go beyond a color change on a default easing. Unusual but simple effects are welcome, as are gestures and micro-interactions that serve the UX or add character.
- Give hover, active and focus states clear feedback that is expressive but simple. Never make inert elements look clickable, or overdo standard actions.
- Keep automatic animation selective. Coordinate reveals when they help attention, but don't fade-and-slide every section in or make routine tasks wait for animation.
- Respect reduced motion while keeping state changes clear.

## Copy

Aim between word soup and cryptic, unexplained behaviour. Every line needs a purpose: text is content, not decoration.

- Write for new users in plain, specific words rather than clever ones ("notifications", not "webhook config"). Keep my names for app parts unless UX work settles a clearer one.
- My request and your plan never become UI text. Describe what users can do instead.
- No marketing filler, repetition or pointless reassurance. Avoid implementation words unless users already know them.
- Give empty states a next step. Errors state the cause and the fix when known.
- Build hierarchy with size, weight, width, spacing and line height. Keep prose lines short, readable and non-technical, then check the real font and viewport. Dense data and code need their own treatment.

## Implementation

Follow the project's styling, component and icon patterns, preferring shared tokens and components for repeated visuals. Don't invent a theme system unless it's missing or broken. Don't pile reusable pieces into one file or split tiny one-offs out for looks. When I teach you a pattern for one case, keep it to that case.

## QA

For big or important changes, run the app and look at every touched screen, including startup, onboarding and empty states. Check narrow and wide layouts, text contrast, keyboard focus, reduced motion, clipped text, line lengths and CSS overrides that undo spacing or hierarchy.

Report what changed visually, the style decisions, and any intentional deviation or unverified screen.
