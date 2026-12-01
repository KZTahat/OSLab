# OS Lab

OS Lab is an open-source educational frontend for learning operating system
concepts through interactive simulations, visualizations, and explanatory
content. The initial focus is memory management and page replacement.

## Current status

**Phase 1: project foundation.** Implemented: a responsive application shell,
Dashboard and Memory Management pages, working navigation, shared page headers,
CSS design tokens, OS Lab metadata, and a Vitest setup.

The simulator is **not implemented**. There are no page replacement algorithms,
linked lists, execution controls, statistics, or simulated results yet.

## Planned memory management functionality

- FIFO, LRU, LFU, Optimal, Clock, and Second Chance page replacement.
- Actual linked list data structures implemented in pure TypeScript.
- Memory frame and linked list visualizations.
- Step-by-step and automatic execution with an execution log.
- Page hit/fault statistics and educational explanations.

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

Vitest uses the Node environment, ready for future pure TypeScript domain tests.
Current route smoke tests render with React's server renderer, so no DOM test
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
│       ├── data-structures/
│       ├── algorithms/
│       ├── engine/
│       └── models/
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
└── architecture.md
tests/
└── routes.test.tsx
```

The core directories contain only `.gitkeep` files. Feature-specific UI, hooks,
types, utilities, and application assets will be added as needed, without empty
component implementations. Shared components stay separate from feature code.
The core must remain independent of React and the DOM; future linked lists must
use actual node links, not arrays pretending to be lists.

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

Detailed page interfaces, linked lists, replacement policies, simulation
orchestration, and their tests require further implementation instructions.
Phase 1 stops at the project foundation.
