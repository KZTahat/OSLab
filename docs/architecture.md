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
The Dashboard is implemented in Phase 5; Phase 6 adds simulator controls,
statistics, and event-driven memory/list visualizations. All interface elements are
React, CSS, and Lucide icons.
Typography uses a local system font stack; no external font service is required.

Tokens in `tokens.css` cover color, semantic states, type, spacing, corners,
shadows, and transitions. Components use visible keyboard focus, semantic
headings, navigation landmarks, and reduced-motion support. Motion animates frame arrivals/removals and node movement in the simulator.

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
The Dashboard does not instantiate a simulation engine.

Future cards use two columns on wide desktops and stack at 64rem and below.
The existing 48rem navigation breakpoint and independent desktop scrolling remain.
Phase 6 completes simulator controls, visualizations, animations and concise
integrated educational content. Phase 7 now adds expanded educational material and academic references.


## Phase 6 React and presentation boundary

`useMemorySimulator` retains a `SimulatorSession` with a stable engine. React uses
`useSyncExternalStore` to consume a cached composite view referencing the exact
engine snapshot and an optional presentation cursor (step reference/event index).
The engine owns policy, statistics, history and capabilities; React owns form
drafts; the session owns temporary presentation and the playback adapter. The
page composes feature components and does not make replacement decisions.

Effects connect one engine observer and one controller; cleanup disposes the
controller, pauses execution, removes subscriptions and cancels event timers.
Construction is side-effect-free. The engine is left inert rather than disposed
during cleanup so Strict Mode can reconnect; final unmount releases all external
resources and the engine becomes collectible. Reconfiguration uses the existing
engine API, increments its session ID, resets policy/history and scopes visual
node identities to the new session. Animation generations guard stale callbacks.

The observer is attached before `PlaybackController`. A fresh step starts its
ordered presentation before the controller asks its injected scheduler to schedule
the next access. That scheduler holds the controller callback until the event
trace and a 300 ms final settling phase finish, then starts the requested delay.
Animation timers never advance the policy. There is one automatic execution owner.
Pause cancels future execution but lets the current trace finish; reset, apply,
algorithm changes, history selection and unmount invalidate obsolete presentation.
Reduced motion settles immediately, preserving the same authoritative results.

`Visualizations.tsx` renders fixed-index frames and node-ID-keyed list elements.
SVG arrows and nodes share a deterministic coordinate system, eliminating resize
measurement drift. Links come from actual next/previous IDs. Circular views close
the ring and identify the hand; wide diagrams scroll locally. Before/after snapshots
are complete states. Event facts support candidate/victim highlights, metadata and
hand updates, but do not promise full transient neighbor states. The diagram
explicitly labels before-state presentation and settles to the verified after-state.
Statistics/progress already represent the committed reference during its trace.

`Configuration.tsx` holds validated drafts and registry-backed selection;
`Controls.tsx` derives availability from capabilities plus presentation locks;
`SessionResults.tsx` presents references, structured logs, historical statistics,
outcomes and concise educational content; `utils/presentation.ts` formats facts.
The feature README describes UI limits and unsupported intermediate states.
No core changes or production dependencies were required. jsdom and React Testing
Library provide focused observable UI tests alongside existing pure core tests.


## Phase 7 educational boundary

`education/` holds readonly content, examples and a shared academic reference
registry. A mapped `AlgorithmId` type enforces full coverage and associates each
example with the correct policy. Content imports core types but never runs the
engine; engine-based verification belongs in tests. Reference metadata is local
and makes no runtime network requests.

`components/Education.tsx` renders Study Notes, Algorithm Insights and Resources
& References. The route loads examples through existing `session.configure()`;
its session-ID key refreshes configuration drafts. This reuses pause, presentation
cancellation, validation and reset behavior without modifying simulation logic.
Internal citations explicitly preserve the routing hash. External sources use
secure new-tab links. See [educational content](educational-content.md) for
maintenance, source provenance, tests and the Phase 7 completion record.
