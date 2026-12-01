# Architecture and implementation conventions

## Responsibilities

- `src/app/router/`: application route composition and unknown-route fallback.
- `src/components/layout/`: shared navigation, desktop scrolling, and responsive shell.
- `src/components/common/`: components shared across pages, currently `PageHeader`.
- `src/pages/`: route-level composition. Pages do not own simulation algorithms.
- `src/features/memory-management/`: the independent memory management module.
- `src/features/memory-management/core/`: React-independent TypeScript domain logic,
  reserved for future phases. See the feature README for the layer boundaries.
- `src/styles/`: design tokens, reset, typography, and shared visual primitives.
- `public/pages/`: approved, unchanged design references, not application assets.
- `tests/`: application integration checks; future domain unit tests can also be colocated.

Add another OS module under `features/`, its page under `pages/`, and its route and
navigation item when it is implemented. Shared `hooks/`, `types/`, `utils/`, and
`assets/` directories should be created when they have real content. Avoid empty
components, general-purpose factories, speculative interfaces, and barrel files
that obscure dependency direction.

## Routing and hosting

The logical routes are `/` and `/memory-management`. `HashRouter` expresses them
as `/#/` and `/#/memory-management`; unknown hash routes redirect to the dashboard
with history replacement. Hash routing works on static hosts without server
rewrite support. Vite uses relative asset URLs (`base: './'`), so the build can be
served from a subdirectory as well as a domain root. Use the host's directory URL
with a trailing slash. Clean path URLs would require a future switch to
`BrowserRouter` and an index fallback on the host.

The desktop sidebar is fixed. The main landmark has its own viewport-height
scroll container. At 48rem and below, navigation becomes a simple wrapping row
above normal document flow. No menu toggle or hidden navigation is needed for two
links. Navigation resets scroll and moves focus to the destination heading;
the skip link moves focus to the main landmark without changing the hash route.

## Visual foundation

The dashboard and memory management references establish an indigo accent, cool
white surfaces, pale borders, rounded cards, and a restrained academic layout.
Their example controls, statistics, execution states, and future modules are not
implemented in Phase 1. All interface elements are React, CSS, and Lucide icons.
Typography uses a local system font stack; no external font service is required.

Tokens in `tokens.css` cover color, semantic states, type, spacing, corners,
shadows, and transitions. Components use visible keyboard focus, semantic
headings, navigation landmarks, and reduced-motion support. Motion is installed
for future use and is not imported into the current UI.

## Formatting for this and subsequent phases

- Use functional React components and strict TypeScript; avoid `any`.
- Use two-space indentation and descriptive names; retain the project's
  single-quote and no-semicolon TypeScript style.
- Leave a blank line after imports, between declarations and logical blocks,
  and before return statements.
- Separate state, hooks, handlers, and rendering logic.
- Leave a blank line between all CSS rule blocks.
- Keep simulation logic pure TypeScript. Implement actual linked lists with node
  references when that work is authorized; do not disguise arrays as lists.
- Run type checking, lint, relevant tests, and a production build before handoff.

## Phase boundary

Phase 1 provides the shell, routing, design system, documentation, and testing
setup. Linked lists, algorithms, simulation state, controls, visualizations,
statistics, execution logs, and detailed educational content remain future work.
Do not begin these implementations without an explicit instruction.
