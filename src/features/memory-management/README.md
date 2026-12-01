# Memory management feature

This directory contains the memory management feature boundary and its generic
linked list foundation. No replacement policies or simulation are implemented yet.

Core implementations use pure TypeScript with no React, DOM, animation, or UI imports:

- `data-structures/`: implemented generic singly, doubly, and circular linked lists,
  shared interfaces, and colocated Vitest tests. See the
  [linked list guide](../../../docs/linked-lists.md).
- `algorithms/`: future page replacement policies using the appropriate data structures.
- `engine/`: future execution orchestration, independent of rendering.
- `models/`: future domain models shared by the core layers.

The `.gitkeep` files preserve only the still-unimplemented core directories.
Do not substitute arrays for linked list implementations. Arrays may later be
used for input sequences or display snapshots where appropriate, but not as the
underlying linked list.

Add feature-local `components/`, `hooks/`, `types/`, and `utils/` when their first
implementation is needed. Feature UI may depend on the core; the core must never
depend on feature UI. Route-level composition belongs in
`src/pages/memory-management/`.

Keep domain tests near implementations as `*.test.ts`, or in `tests/` when they
span module boundaries. The existing Node-based Vitest configuration runs the
linked list tests and is ready for future pure TypeScript algorithm tests.
