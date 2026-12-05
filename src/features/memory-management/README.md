# Memory management feature

Phases 6 and 7 provide the interactive simulator and integrated educational content on `/memory-management`.
The Dashboard and shared responsive navigation remain unchanged. All eight
policies execute through the framework-independent simulation engine: FIFO,
LRU, LFU, MFU, Optimal, Second Chance, Clock and NRU.

## Using the simulator

Select an algorithm, edit configuration drafts, then choose **Apply & reset**.
Switching algorithms immediately starts a fresh compatible session using the
applied capacity and sequence. Draft configuration edits are not applied until
submitted. Switching from manual mode to Optimal creates an empty sequence;
enter the future reference string before executing.

The sequence parser accepts non-negative safe integer page identifiers separated
by commas or whitespace. `7, R0, W1` reads pages 7 and 0, then writes page 1.
Prefixes are case-insensitive; bare identifiers are reads. Empty sequences are
valid and complete without executing. Invalid tokens produce inline errors.
Manual mode accepts one bare page identifier and a separate read/write selector;
Enter submits the form. Optimal requires the predefined future sequence.
NRU exposes its positive safe integer reset interval (default 4). Resets clear R
before accesses 5, 9, etc., preserving modified bits M.

**Next Step** executes one reference at the live position. **Run / Pause / Resume**
controls automatic execution. Speed sets the delay for each ordered policy event
and the pause between references: slow 1000 ms, normal 500 ms, fast 150 ms.
After the event trace, a 300 ms settling phase lets the final Motion transitions
finish before another reference is accepted. Pause stops future references and
allows the current presentation to finish. Reset cancels presentation/playback,
clears history/statistics, and retains the applied configuration.

**Previous Step**, **Next Recorded Step**, **Initial State**, selectable log entries,
and **Return to Latest** inspect immutable history without replaying the policy.
Selecting a log entry during playback pauses it and settles the visualization.
Reference highlighting, memory, and statistics follow the inspected step;
the log retains the full recorded history. Historical inspection cannot branch
execution. Return to the latest state to continue.

## Visualization and statistics

Physical frames use fixed indexes and show empty/resident, clean/dirty, hit,
candidate, arrival, eviction and simulated write-back facts. Linked nodes use
session-scoped node IDs, with SVG arrows derived from actual next/previous IDs.
LRU movement preserves its node identity and frame. Clock has a circular layout,
closed next connections, stable node reuse, and a labeled hand. Second Chance
rotation preserves pages/frames but allocates new nodes, matching the core.

LFU/MFU show residency frequency counters. Optimal candidate events expose
future use (one-based distance from the current reference, or never again).
Clock and Second Chance show R; NRU shows R, M, class and next reset boundary.
Candidate, victim, bit-clear, hand, metadata and write-back events appear in their
actual order. LFU/MFU/Optimal/NRU decisions include FIFO tie-breaking when recorded.

The diagram holds the verified before-snapshot during the event trace. Event
highlights and explicit event facts do not claim to be a full intermediate memory
snapshot. The engine has already committed the reference, so progress and
statistics describe the completed reference while its trace is playing; the UI
labels this distinction. Both diagrams then settle to the verified after-snapshot.

Statistics use the engine's inspected totals: references, hits, faults,
replacements, hit/fault ratios, reads/writes, clean/dirty evictions, and simulated
disk reads/write-backs. Ratios use two decimal places, including initial 0.00%.
The log derives concise outcomes using the existing execution-log utilities and
expands to the full structured event trace. Playback follows the log locally
unless the user scrolls away from the bottom.

## Frontend organization

```text
features/memory-management/
├── animation/
│   ├── SimulatorSession.ts
│   └── SimulatorSession.test.ts
├── components/
│   ├── Configuration.tsx
│   ├── Controls.tsx
│   ├── Education.tsx
│   ├── education.css
│   ├── SessionResults.tsx
│   └── Visualizations.tsx
├── education/            # Typed content, examples, academic references and engine checks
├── hooks/
│   └── useMemorySimulator.ts
├── utils/
│   └── presentation.ts
├── core/
│   ├── algorithms/       # Unchanged policies, registry and tests
│   ├── data-structures/  # Unchanged linked lists and tests
│   ├── engine/           # Unchanged simulation/playback API and tests
│   └── models/           # Unchanged domain snapshots/events
└── README.md

pages/memory-management/
├── MemoryManagementPage.tsx
└── memory-management.css
```

`useMemorySimulator` owns a stable `SimulatorSession` and consumes its cached view
with `useSyncExternalStore`. The view holds the actual cached engine snapshot,
a presentation cursor referencing an immutable step, and a user-facing error.
History arrays are read only on engine transitions, never per animation event.
The session connects the engine observer before the playback controller, so the
presentation lock is visible when the controller requests its next callback.
An injected scheduler defers that callback until presentation/settling completes.
Only `PlaybackController` advances the engine automatically; event timers only
advance the presentation cursor. No policy decisions or statistics are duplicated.

Effects attach observers/controller and clean them up on route unmount. Cleanup
pauses and disposes the controller, unsubscribes, invalidates timers and settles
presentation. The engine is inert and unreachable after the hook is discarded;
it is not irreversibly disposed during effect cleanup, allowing Strict Mode to
reconnect the same session. Construction has no timers or subscriptions. Session
changes and animation cancellation invalidate callback generations; the existing
controller separately guards playback generation/session identity.

See [architecture](../../../docs/architecture.md),
[engine API](../../../docs/simulation-engine.md),
[policies](../../../docs/page-replacement-algorithms.md), and
[linked lists](../../../docs/linked-lists.md).

## Accessibility, responsive behavior and limits

The page uses semantic headings, labeled inputs, inline validation, native
keyboard buttons with pressed state, disabled controls, visible focus, and a
single outcome live announcement. Text descriptions of frames and pointer
relationships complement graphical nodes. Color is paired with status text.
Reduced motion settles references immediately, keeps highlights and detailed
logs, and retains the selected delay between automatic accesses.

Desktop keeps the fixed sidebar and independently scrolling content. Controls,
statistics and frames wrap/stack at narrower widths. Wide lists and large Clock
rings scroll inside their own keyboard-focusable region; arrows and nodes share
one coordinate system. There is no global horizontal scrolling by design.

UI limits are **1–8 frames, 200 sequence references, 200 manual accesses per
session**. They keep full immutable history and diagrams practical; core policy
capacity/input contracts remain broader and unchanged. Reset starts a fresh
manual session. No history is silently pruned.

Events do not include complete neighbor snapshots for every mutation. Therefore
this UI does not reconstruct arbitrary intermediate lists or memory states.
Second Chance rotations are described/highlighted, with actual node/order changes
shown at the final boundary; transient inserted-and-removed nodes are not invented.
Hand advances and bit updates are explicit trace facts over the before-diagram.
Clock scanning is animated with a labeled hand marker rather than a physical
sweeping clock arm. The simulator represents educational memory and simulated
I/O, not hardware measurements. No comparison dashboard or additional pages exist.

Study Notes now appear before configuration, expanded by default. Algorithm
Insights follow the log; Resources & References finish the page. All three update
with algorithm selection. Eleven Load Example actions apply complete verified
configurations through the existing session lifecycle without starting playback.
The old visualization guidance is retained in Insights.

See the [Phase 7 education guide](../../../docs/educational-content.md) for the
typed content/reference registries, academic source verification, per-algorithm
coverage, all example results, extension instructions, and completion record.
Deployment remains outside this phase.

## Verification

`npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` use Node 24.
The original core regression suite is retained. Route assertions formerly
expecting the scaffold now expect the implemented simulator. New fake-timer tests
cover event order, playback gating, cancellation, history, reduced motion and
subscription cleanup. React interaction tests run in jsdom via Testing Library,
including Strict Mode, form validation, all algorithms, frame/node identities,
metadata and academic results. These are development-only dependencies.

An optional real-browser runner is `tests/browser-memory-management.mjs`; run the
Vite server first and supply a Playwright installation through
`OSLAB_PLAYWRIGHT_MODULE` if it is not on the module path. Playwright/Chromium are
verification tools, not project dependencies. Screenshots and machine-readable
results are saved in `docs/screenshots/phase-6/` without touching approved references.

### Phase 6 verification results

Node 24.21.0: TypeScript, ESLint, all **634 tests in 23 files**, and the production
build pass. The 570 existing tests remain represented, with scaffold-specific
route assertions updated; 64 new tests cover the frontend integration and
presentation layer.

The standard 13-reference sequence at three frames produces:

| Algorithm | Hits | Faults | Replacements |
| --- | ---: | ---: | ---: |
| FIFO | 3 | 10 | 7 |
| LRU | 4 | 9 | 6 |
| Optimal | 6 | 7 | 4 |

Both React interaction tests and Chromium confirm these displayed totals. FIFO
Belady produces 9 faults with three frames and 10 with four. LRU `1 2 3 1` keeps
page 1 in frame 0, preserves its node and ends in order `2 → 3 → 1`. At two frames,
`1 2 1 3` evicts page 2 under LFU and page 1 under MFU. FIFO `W1 R1 R2` with one
frame gives 1 hit, 2 faults, 1 replacement and 1 dirty eviction/write-back. NRU
checks cover R resets with M preservation; Clock checks cover hand advancement,
closed links and node reuse. Second Chance events and final snapshots use the
existing regression-tested policy.

Chromium 159 exercised all eight sequence policies and all seven compatible
manual modes, history, playback pause/resume, reset, algorithm switching, route
cleanup, keyboard algorithm selection and reduced motion. Widths 1440, 1024, 768,
375 and 320 px passed page-overflow checks, including an eight-frame Clock at
320 px. The non-reduced-motion run observed candidate inspection and cancellation
of an active trace. No browser console errors were recorded. Representative
screenshots were visually inspected for the header/configuration, LRU pointers,
Clock ring, NRU metadata and mobile frame layout. This is Chromium verification,
not a claim of exhaustive cross-browser or screen-reader testing.

See the [machine-readable browser results](../../../docs/screenshots/phase-6/verification.json)
and screenshots: [overview](../../../docs/screenshots/phase-6/overview.png),
[LRU](../../../docs/screenshots/phase-6/lru-desktop.png),
[LFU](../../../docs/screenshots/phase-6/lfu.png),
[Clock](../../../docs/screenshots/phase-6/clock.png),
[NRU](../../../docs/screenshots/phase-6/nru.png),
[mobile](../../../docs/screenshots/phase-6/mobile-full.png), and
[statistics/history/education](../../../docs/screenshots/phase-6/statistics-history-education.png).

## Phase 7 verification

Node 24.21.0: **681 tests across 25 files** pass, including the unchanged 634-test
suite and 47 new education tests. TypeScript, ESLint and production build pass;
Vite advises that the main JS chunk exceeds 500 kB. Content tests check all eight
algorithms, source metadata, reference associations, all 11 deterministic results
and intermediate policy facts. React tests cover disclosure, switching, example
configuration, session cancellation, focus, references and restrictions.

`tests/browser-memory-education.mjs` adds keyboard and responsive checks for all
eight algorithms at 1440, 1024, 768, 375 and 320px, example execution and playback
cancellation. The existing Phase 6 browser checks are retained. Phase 7 screenshots
and results are in [docs/screenshots/phase-7](../../../docs/screenshots/phase-7/).
See the [completion record](../../../docs/educational-content.md#verification-and-completion-record)
for source access limitations, screenshot paths and reproducible browser commands.
