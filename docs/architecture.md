# Architecture and implementation conventions

## Responsibilities

- `src/app/router/`: application route composition and unknown-route fallback.
- `src/components/layout/`: shared navigation, desktop scrolling, and responsive shell.
- `src/components/common/`: components shared across pages, currently `PageHeader`.
- `src/pages/`: route-level composition. Pages do not own simulation algorithms.
- `src/features/memory-management/`: the independent memory management module.
- `src/features/memory-management/core/`: React-independent TypeScript. Generic
  linked lists, memory domain models, eight policies and the simulation engine
  are implemented.
  See the feature README for the layer boundaries.
- `src/styles/`: design tokens, reset, typography, and shared visual primitives.
- `public/pages/`: approved, unchanged design references, not application assets.
- `tests/`: application integration checks. Linked list unit tests are colocated
  with their implementations in `core/data-structures/`. Policy tests are
  colocated in `core/algorithms/`; engine, playback and integration tests are
  colocated in `core/engine/`.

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
The Dashboard is implemented in Phase 5; simulator controls, statistics, and
execution visualizations remain pending for Phase 6. All interface elements are
React, CSS, and Lucide icons.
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
- Keep core logic pure TypeScript. The generic linked lists use actual node
  references; do not disguise arrays as lists.
- Run type checking, lint, relevant tests, and a production build before handoff.

## Phase boundary

Phase 1 provides the shell, routing, design system, documentation, and testing
setup. Phase 2 adds generic singly, doubly, and circular linked lists, readonly
node interfaces, a small shared operation interface, comprehensive tests, and
[API documentation](linked-lists.md). Lists use private fields and linked nodes;
there is no class hierarchy or array-backed ordering. Ownership lookups in the
doubly linked and circular lists validate incoming node handles.

Phase 3 adds shared memory models, eight replacement policies, a registry/factory,
structured access decisions and events, and detached policy snapshots. See the
[algorithm guide](page-replacement-algorithms.md) for the public contract and
implementation-specific complexity. Generic list implementations remain unchanged.

`models/` depends on no list, policy, or UI code. `algorithms/` depends on models
and generic lists. A single shared `PolicyBase` handles validation, logical
sequences, frame bookkeeping, lookup, and copying; each policy owns its selection
and movement logic. LFU/MFU share an explicit min/max traversal helper. Each
policy's page-to-node Map accelerates lookup; linked nodes determine ordering.

A resident object is shared internally by its frame and its node's page holder.
Physical indexes are independent of list position. Clock replaces a holder's
page in place without rewriting readonly node values or links. List scans finish
before structural mutation; Second Chance uses endpoint operations outside live
traversals. Snapshots copy domain metadata and serialize links to node IDs.

The engine provides Optimal's explicit suffix after each current reference. NRU uses deterministic reference-count resets and FIFO class ties.
Neither policy requires browser timers or a UI dependency.

Phase 4 adds `core/engine/`: `SimulationEngine`, typed state/configuration,
reference parsing, incremental statistics, immutable history, execution logs,
subscriptions and `PlaybackController`. See the [engine guide](simulation-engine.md).
The engine uses the policy factory and owns one policy per session; algorithms and
models do not depend on the engine. Execution input modes (sequence/manual) are
separate from playback. Only the playback adapter uses timers; scheduling is
injectable and pending callbacks are invalidated on session changes or disposal.

The live policy always represents the latest execution. A separate cursor selects
recorded policy/statistics for inspection; continuing requires returning to the
latest position. Owned detached snapshots are deeply frozen and cached, allowing
adjacent history steps to share immutable boundaries. Configuration is prepared
before committing a new session. Subscribers observe coherent transitions; their
failures cannot invalidate committed state. Unexpected policy failures disable
execution until reset/reconfiguration without claiming transactional rollback.

Phase 5 completes the Dashboard, reusing `PageHeader` and the shared shell.
`pages/dashboard/components/ComingSoonCard.tsx` provides the repeated placeholder
structure with a Lucide icon, title, description, and explicit availability label.
It has no memory-specific dependencies or interaction. Single-use feature and
algorithm section markup stays in the Dashboard instead of speculative abstractions.
The Dashboard reads registry identifiers and short names without creating policies;
the presentation-only Optimal label expands the registry's OPT abbreviation.
No simulation engine is instantiated or integrated with React.

Future cards use two columns on wide desktops and stack at 64rem and below.
The existing 48rem navigation breakpoint and independent desktop scrolling remain.
Final simulator controls, visualizations, animations and integrated educational
content remain Phase 6 work. No React hook or UI component was added in Phase 4.
