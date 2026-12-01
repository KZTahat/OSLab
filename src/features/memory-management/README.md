# Memory management feature

This directory reserves the feature boundary; no simulation is implemented yet.

`core/` is reserved for pure TypeScript with no React, DOM, animation, or UI imports:

- `data-structures/`: real linked nodes and lists, with explicit links between nodes.
- `algorithms/`: future page replacement policies using the appropriate data structures.
- `engine/`: future execution orchestration, independent of rendering.
- `models/`: future domain models shared by the core layers.

The `.gitkeep` files preserve these directories without adding placeholder code.
Do not substitute arrays for linked list implementations. Arrays may later be
used for input sequences or display snapshots where appropriate, but not as the
underlying linked list.

Add feature-local `components/`, `hooks/`, `types/`, and `utils/` when their first
implementation is needed. Feature UI may depend on the core; the core must never
depend on feature UI. Route-level composition belongs in
`src/pages/memory-management/`.

Keep domain tests near implementations as `*.test.ts`, or in `tests/` when they
span module boundaries. The existing Node-based Vitest configuration is ready
for pure TypeScript tests.
