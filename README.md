# OS Lab

OS Lab is an open-source educational frontend for learning operating system
concepts through interactive simulations, visualizations, and explanatory
content. The initial focus is memory management and page replacement.

## Current status

**Phase 4: simulation engine complete.** The Phase 1 application shell,
Dashboard and Memory Management pages, navigation, shared page headers, CSS
design tokens, and OS Lab metadata are preserved. Generic singly, doubly, and
circular linked lists are implemented in pure TypeScript with comprehensive
unit tests and documented APIs. Eight policies now reuse those lists: FIFO, LRU,
LFU, MFU, Optimal, Second Chance, Clock, and NRU. Shared domain models, validated
access semantics, stable physical frames, structured decisions, detached
snapshots, and a policy registry are implemented and tested. A framework-independent
simulation engine now adds validated reference parsing, sequence/manual execution,
statistics, history inspection, execution logs, subscriptions and isolated playback.

The interactive simulator UI is **not implemented**. React controls, animations,
and visualizations remain pending; the existing Dashboard and Memory Management
layouts are preserved. Core execution and playback APIs are ready for integration.

## Planned memory management functionality

- React integration of the completed simulation engine.
- Memory frame and linked list visualizations.
- UI controls for the implemented step-by-step, playback and log APIs.
- Statistics presentation and integrated educational explanations.

These items are a roadmap, not currently available functionality. Later OS
modules can be introduced as independent features without replacing the shell.

## Stack

- React and TypeScript with strict type checking.
- Vite for development and production builds.
- React Router (`react-router-dom`) for navigation.
- Lucide React (`lucide-react`) for icons.
- Motion (`motion`), installed for future visualization/transition work.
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
tests. Route tests render with React's server renderer, so no DOM test
library is needed. Tests can live in `tests/` or alongside code as `*.test.ts`
or `*.test.tsx`. Browser interactions and CSS layout require browser verification;
the server-rendered smoke tests do not cover them.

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
│   └── core/
│       ├── data-structures/        # Generic nodes, three lists, and unit tests
│       ├── algorithms/             # Eight policies, contract, factory, and tests
│       ├── engine/                 # Simulation, parser, history, playback, logs, and tests
│       └── models/                 # Memory domain, results, events, snapshots
├── pages/
│   ├── dashboard/
│   │   ├── DashboardPage.tsx
│   │   └── dashboard.css
│   └── memory-management/MemoryManagementPage.tsx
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
└── simulation-engine.md
tests/
└── routes.test.tsx
```

The `data-structures/` directory contains generic node interfaces, a small shared
list interface, three linked list classes, and their tests. Policies and their
tests live in `algorithms/`; shared memory types live in `models/`. Simulation
orchestration and its tests live in `engine/`.
Feature-specific UI, hooks, types, utilities, and assets will be added as needed.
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

The references guide color, typography, navigation, spacing, borders, and cards.
They are unchanged and are not rendered as application backgrounds. Their sample
results and advanced controls are intentionally outside Phase 1.

## Next phase

Phase 5 can add React simulator controls, memory/frame and linked list rendering,
statistics presentation, execution log views and animations when explicitly
authorized. Phase 4 completes the core and leaves all existing UI layouts unchanged.
