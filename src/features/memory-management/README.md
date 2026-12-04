# Memory management feature

Phases 2–4 provide generic linked lists, eight page replacement policies and a
framework-independent simulation engine. The interactive simulator UI remains
unimplemented.

Core implementations use pure TypeScript with no React, DOM, animation, or UI imports:

- `data-structures/`: unchanged generic singly, doubly, and circular linked lists,
  shared interfaces, and colocated Vitest tests. See the
  [linked list guide](../../../docs/linked-lists.md).
- `models/`: page references, resident metadata, physical frames, discriminated
  access results and decisions, structured events, and copied policy snapshots.
- `algorithms/`: FIFO, LRU, LFU, MFU, Optimal, Second Chance, Clock, and NRU;
  a shared policy contract, memory bookkeeping, registry/factory, and tests.
- `engine/`: validated configuration and reference parsing, sequence/manual execution,
  incremental statistics, immutable history inspection, derived capabilities,
  subscriptions, execution logs, and an injectable playback controller.

See the [policy implementation guide](../../../docs/page-replacement-algorithms.md)
for complete APIs, pseudocode, complexity accounting, and regression cases.
Instantiate a class with capacity or use `createPolicy({ algorithm, capacity })`.
Process one request with `access({ pageId, operation })`; operation defaults to
read. Every Optimal access requires `{ futureReferences }` containing the complete
suffix after the current reference, including an explicit empty final suffix.
NRU accepts `options: { resetInterval }` through the factory; its default is four
successful accesses, clearing R before accesses 5, 9, etc., without clearing M.

All policies expose copied residents, frames, node order, metadata, and complete
snapshots. Results distinguish hits, faults using free frames, and replacements,
and expose ordered educational events. No live nodes escape. Linked nodes are
authoritative for ordering; auxiliary Maps provide lookup, and arrays represent
frames, lookahead, or detached output. Clock uses mutable page holders to retain
its circular nodes; generic list APIs and ownership contracts are unchanged.

Add feature-local `components/`, `hooks/`, `types/`, and `utils/` when their first
implementation is needed. Feature UI may depend on core; core must never depend
on UI. Route-level composition belongs in `src/pages/memory-management/`.
Dashboard and Memory Management page layouts are unchanged.

Colocated Vitest tests cover policy behavior and input validation, immutable
historical snapshots, frame/link consistency, dirty bits, reference resets,
complete hand-worked FIFO/LRU/OPT traces, Belady's anomaly, independently worked
variant examples, exhaustive Optimal comparisons, and Second Chance/Clock
equivalence. Application and generic list tests remain part of the same suite.

See the [simulation engine guide](../../../docs/simulation-engine.md) for its public
API, usage examples, lifecycle, input syntax, timing and memory costs. The engine
creates policies through the existing factory, supplies Optimal's complete suffix,
and preserves NRU configuration and all policy event semantics. Histories use
one-based steps and position zero for initial state; inspection never rolls back
the live policy. Public engine views are detached and deeply frozen.

Phase 5 may add React integration, controls, charts, frame/list rendering,
animations and educational content when requested. No UI changes were made in
Phase 4, and no existing policy or generic list contracts changed.
