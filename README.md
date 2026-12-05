# OS Lab

OS Lab is an open-source educational frontend for learning operating system
concepts through interactive simulations, visualizations, and explanatory
content. The initial focus is memory management and page replacement.

## Current status

**Phase 7: Educational Content implemented.** The Dashboard and shared
responsive shell lead into a functional educational simulator for FIFO, LRU,
LFU, MFU, Optimal, Second Chance, Clock and NRU. The existing pure TypeScript
linked lists, policies and simulation engine remain unchanged.

The simulator supports sequence and manual read/write references, configurable
frames and NRU reset intervals, step execution, automatic playback, pause/resume,
reset, history inspection, statistics, and expandable execution logs. Physical
frames preserve their indexes while singly, doubly and circular linked list
views follow actual node identities and relationships. Ordered event animations
show candidates, decisions, metadata changes, Clock hand advances and simulated
dirty write-backs before settling to verified final snapshots.

## Using the memory simulator

Open **Memory Management** or choose **Open Simulator** from the Dashboard. Select
an algorithm, edit configuration, and choose **Apply & reset**. Reference syntax
accepts commas or whitespace: `7, R0, W1` reads pages 7 and 0 and writes page 1.
Bare identifiers mean read. Manual mode accepts one page and a read/write selector;
Optimal instead requires a complete future sequence.

**Next Step** executes one reference. **Run / Pause / Resume** controls playback;
speed sets per-event pacing. Pause lets the current event presentation finish.
**Previous Step**, log selection and **Next Recorded Step** inspect history without
changing live memory. **Return to Latest** restores live inspection. **Reset**
cancels playback and animations and clears progress while retaining configuration.

Frames, references, metadata, current operation, hit/fault ratios and simulated I/O
statistics follow the selected step. The engine commits a complete reference
before its event trace is presented; diagrams explicitly show the verified
before-state until settling to the after-state. Missing intermediate pointer
states are not fabricated. Reduced motion skips transitions while retaining
results and event logs. Large diagrams scroll locally on mobile.

Practical UI limits: 1–8 frames and 200 sequence references or manual accesses
per session; the underlying core supports broader inputs. Full details, lifecycle,
visualization limitations and test coverage are in the
[memory management guide](src/features/memory-management/README.md).

**Study Notes** explain the selected policy before configuration and can be
collapsed. **Algorithm Insights** follow the execution log with implementation
complexity, tradeoffs, characteristics and 11 verified interactive examples.
**Resources & References** provide two academic sources per algorithm from a
shared registry. **Load Example** safely resets configuration and progress, then
lets you start or step manually. See the [education guide and Phase 7 completion
record](docs/educational-content.md) for architecture, sources and verified results.
Deployment remains Phase 8 work.
CPU Scheduling and Disk Scheduling remain informational Coming Soon cards.

## Stack

- React and TypeScript with strict type checking.
- Vite for development and production builds.
- React Router (`react-router-dom`) for navigation.
- Lucide React (`lucide-react`) for icons.
- Motion (`motion`) for event-driven frame and linked node transitions.
- Plain CSS and CSS custom properties; no CSS framework.
- Vitest for tests and ESLint for linting.

The application has no backend, database, authentication, or external API
integration. No runtime font or image service is required.

## Installation

Use **Node.js 24 or newer** and npm. `.nvmrc` selects Node 24 for nvm users:

```sh
nvm use
npm ci
npm run dev
```

If Node 24 is not installed, run `nvm install` first, or install a compatible
runtime using your preferred Node manager. Open the local URL printed by Vite.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server with hot reload |
| `npm run typecheck` | Check application, tests, and configuration TypeScript |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run build` | Type-check and build production files into `dist/` |
| `npm run preview` | Serve the production build locally |

Vitest uses the Node environment for linked list, policy and engine unit tests and route smoke
tests. Route tests use React's server renderer. Simulator interaction tests use
jsdom and React Testing Library, with fake timers for deterministic scheduling.
Tests live in `tests/` or alongside code as `*.test.ts` or `*.test.tsx`. The optional
`tests/browser-memory-management.mjs` runner checks actual Chromium layout and
interaction; screenshots and results live in `docs/screenshots/phase-6/`.

Phase 7 verification on Node 24.21.0 passes TypeScript, ESLint, all **681 tests**
(634 existing + 47 new), and the production build (with an advisory bundle-size
warning). Chromium checks cover all eight algorithms, compatible manual modes,
academic examples, playback/history, and widths from 320 to 1440 px
with no console errors. See the feature guide for detailed verification results.

## Project structure

```text
src/
├── app/router/AppRoutes.tsx
├── components/
│   ├── common/PageHeader.tsx
│   └── layout/
│       ├── AppLayout.tsx
│       ├── Sidebar.tsx
│       └── layout.css
├── features/memory-management/
│   ├── README.md
│   ├── animation/                  # Presentation lifecycle, gated scheduling, tests
│   ├── components/                 # Configuration, controls, diagrams, logs, statistics
│   ├── education/                  # Typed content, examples, academic sources and tests
│   ├── hooks/useMemorySimulator.ts # React external-store integration
│   ├── utils/presentation.ts       # Structured event explanations
│   └── core/
│       ├── data-structures/        # Generic nodes, three lists, and unit tests
│       ├── algorithms/             # Eight policies, contract, factory, and tests
│       ├── engine/                 # Simulation, parser, history, playback, logs, and tests
│       └── models/                 # Memory domain, results, events, snapshots
├── pages/
│   ├── dashboard/
│   │   ├── DashboardPage.tsx
│   │   ├── components/ComingSoonCard.tsx
│   │   └── dashboard.css
│   └── memory-management/
│       ├── MemoryManagementPage.tsx
│       └── memory-management.css
├── styles/
│   ├── tokens.css
│   └── global.css
├── App.tsx
└── main.tsx
public/
├── favicon.svg
└── pages/                         # Approved design references
docs/
├── architecture.md
├── linked-lists.md
├── page-replacement-algorithms.md
├── educational-content.md
├── screenshots/phase-6/
├── screenshots/phase-7/
└── simulation-engine.md
tests/
├── dashboard.test.tsx
├── routes.test.tsx
├── memory-management.test.tsx
├── browser-memory-management.mjs
├── memory-education.test.tsx
└── browser-memory-education.mjs
```

The `data-structures/` directory contains generic node interfaces, a small shared
list interface, three linked list classes, and their tests. Policies and their
tests live in `algorithms/`; shared memory types live in `models/`. Simulation
orchestration and its tests live in `engine/`.
Feature UI, presentation coordination, hooks and utilities live beside core.
Shared components stay separate from feature code. Core implementations remain
independent of React and the DOM; list order is maintained with actual node links.

See the [linked list guide](docs/linked-lists.md) for the full directory layout,
public APIs, examples, complexity tables, invariants, and edge-case contracts.

See the [page replacement guide](docs/page-replacement-algorithms.md) for the
policy API, algorithm definitions, pseudocode, deterministic variants, complexity,
snapshot and event contracts, and academic regression cases.

See the [simulation engine guide](docs/simulation-engine.md) for configuration,
execution, parsing, playback, statistics, history, events, and UI integration APIs.

See [architecture and coding conventions](docs/architecture.md) for boundaries,
formatting rules, and future extensibility.

## Routing and static hosting

| Logical route | Browser URL | Page |
| --- | --- | --- |
| `/` | `/#/` | Dashboard |
| `/memory-management` | `/#/memory-management` | Memory Management Simulator |

Unknown hash routes redirect to the Dashboard. Hash routing supports direct links
and refreshes on ordinary static hosts without rewrite rules. Vite's relative
asset base also supports deployment beneath a directory such as
`/os-lab/#/memory-management`. Upload the contents of `dist/` to a static host and
use its directory URL with a trailing slash. Clean path routing is not enabled.

The desktop sidebar stays fixed while the main area scrolls. On smaller screens,
both navigation links remain visible above the content. Page changes update the
document title and move keyboard focus to the page heading.

## Design references

- `public/pages/os_lab_dashboard_page.png`
- `public/pages/os_lab_memory_managment.png` (original filename preserved)

The completed Dashboard follows the reference's indigo feature card, simple
header, pill labels, sidebar, and secondary card layout using React, Lucide icons,
and plain CSS. Labels come from the existing registry without creating policies;
OPT is presented as Optimal for readability. All eight implemented algorithms
are shown: FIFO, LRU, LFU, MFU, Optimal, Second Chance, Clock, and NRU.

CPU Scheduling and Disk Scheduling replace the reference's older future-module
and study-notes placeholders. They are informational, with no links or routes.
Future cards stack at 1024px and below; the existing navigation moves above the
content at 768px and below. Algorithm labels wrap and the feature card stacks on
small screens. Semantic headings, decorative icons, visible focus indicators,
the skip link, and reduced-motion support preserve keyboard accessibility.

The reference images are unchanged and are not rendered as application assets.
The simulator follows their visual foundation with real engine results, spacious
frame/list panels, and a full-width educational section. Reference sample states
and statistics are not copied. Verification screenshots are in
[docs/screenshots/phase-6](docs/screenshots/phase-6/).

## Next phase

Phase 7 is complete. Deployment remains Phase 8 work; CPU Scheduling and Disk
Scheduling remain outside this phase. No new routes or production dependencies
were introduced. Phase 7 screenshots and browser results are in
[docs/screenshots/phase-7](docs/screenshots/phase-7/).
