# Simulation engine (Phase 4)

The memory-management core now runs all eight existing page replacement policies
without React, DOM elements, rendering, or browser lifecycle dependencies.
`SimulationEngine` owns configuration, a policy instance created by `createPolicy`,
reference execution, statistics, history and subscriptions. Policies retain all
victim selection, linked list operations, metadata updates and event generation.
No existing policy, model, linked list, or UI contract changed in Phase 4.

## Files and dependencies

All new TypeScript files live in
`src/features/memory-management/core/engine/`:

```text
engine/
├── SimulationEngine.ts
├── SimulationConfiguration.ts
├── SimulationState.ts
├── SimulationStatistics.ts
├── SimulationError.ts
├── ReferenceStringParser.ts
├── PlaybackController.ts
├── ExecutionLog.ts
├── SimulationEngine.test.ts
├── ReferenceStringParser.test.ts
├── PlaybackController.test.ts
├── ExecutionLog.test.ts
└── academic.test.ts
```

Engine code depends on existing models and the algorithm factory. Generic lists
and policies have no dependency on the engine. The timer adapter lives exclusively
in `PlaybackController`; the engine is fully usable without timers. No additional
dependencies were installed. The engine directory's `.gitkeep` was removed.

## Configuration and reference input

`SimulationConfiguration` combines the existing `PolicyConfiguration` with a
mode and optional `playbackIntervalMs`:

- `mode: 'sequence'` requires `references: readonly PageReference[]`. An empty
  array is valid and starts completed.
- `mode: 'manual'` accepts individual references with `access()`, has no predefined
  reference array, and excludes Optimal. It has no natural completed state.
- `algorithm` uses the eight existing identifiers: `fifo`, `lru`, `lfu`, `mfu`,
  `optimal`, `second-chance`, `clock`, `nru`.
- `capacity` is a positive safe integer within the existing policy array bound
  (`0xffffffff`). Large capacities are still subject to available host memory.
- Only NRU accepts `options: { resetInterval?: number }`. The interval is a
  positive safe integer, default four successful references.
- `playbackIntervalMs` is an integer from 1 through 2147483647; default playback
  delay is 500 ms. This is a scheduling delay, not a policy metric.

Configuration is validated and a fresh policy and initial snapshot are prepared
before replacing the current session. Unknown keys, unsupported combinations,
invalid references, operations, NRU options and intervals are rejected. Caller
reference arrays, individual references and options are copied, never frozen or
retained as mutable input. References default to read and are normalized.

`parseReferenceString(text)` returns a discriminated result:

```ts
import { parseReferenceString } from './src/features/memory-management/core/engine/ReferenceStringParser'

const parsed = parseReferenceString('R7, W0, r1  W2\n0 3')

if (parsed.ok) {
  console.log(parsed.references) // resolved pageId + read/write operation
} else {
  console.log(parsed.issues) // token, position, message; no partial success
}
```

Accepted tokens are decimal digits with an optional immediately adjacent `R` or
`W` prefix, case-insensitive. Bare identifiers mean read. Commas and whitespace
may be mixed. Ordering, duplicates and operations are preserved. Leading zeros
are accepted as decimal (`007` is page 7). Page identifiers must be non-negative
safe integers, including zero. Signs, fractions, exponent notation, hex,
unsupported prefixes, split prefixes (`R 7`) and other punctuation are rejected.
Empty or whitespace-only input yields an empty sequence. Whitespace may repeat;
comma-separated fields must be nonempty, so leading, repeated and trailing commas
are errors. Errors identify original tokens and zero-based UTF-16 character
offsets, including whitespace. An empty field uses its starting offset.
`validateReferences()` normalizes typed arrays, rejecting sparse slots as well as
invalid entries with an index-bearing `SimulationError`.

## Public API and lifecycle

Import classes directly from their files; no barrel hides layer dependencies.

| API | Behavior |
| --- | --- |
| `new SimulationEngine(configuration?)` | Idle without configuration; otherwise ready or completed for an empty sequence |
| `configure(configuration)` | Validate and start a fresh session, clearing incompatible state and history |
| `loadReferences(references)` | Replace sequence in sequence mode and begin a fresh session |
| `next()` | Execute exactly one new sequence reference, returning its step |
| `access(reference)` | Execute one manual reference, returning its step |
| `runAll()` | Synchronously execute remaining sequence references; return only newly executed steps |
| `reset()` / `restart()` | Identical: retain configuration and sequence, create fresh policy, clear history/statistics, return to initial position |
| `snapshot()` | Stable, cached, detached and deeply frozen public state until a transition |
| `getStatistics()` | Latest **live** cumulative statistics, regardless of history cursor |
| `getHistory()` | Frozen copy of the array of immutable completed steps |
| `getStep(number)` / `getLatestStep()` | One-based completed step, or latest step/null |
| `getInitialState()` | Initial empty policy snapshot, or null before configuration |
| `hasMoreReferences()` / `getCapabilities()` | Remaining live sequence input and derived control availability |
| `goToStep(number)` | Inspect position 0 (initial) or completed step 1..N |
| `previousHistory()` / `nextHistory()` | Move through recorded states only |
| `returnToInitial()` / `returnToLatest()` | Explicit cursor destinations |
| `subscribe(listener, onError?)` | Subscribe to coherent state transitions; returns unsubscribe |
| `dispose()` | Cancel playback through notification, disable mutation, clear listeners; idempotent |

Statuses are `idle`, `ready`, `running`, `paused`, `completed`, and `failed`.
A successful single/manual step becomes paused unless it completes a sequence;
automatic playback retains running until completion. Manual sessions remain
paused/ready and can keep accepting references. `runAll()` on an already completed
sequence returns an empty array; `next()` beyond its end throws. Reset/restart
never start timing or execute the first reference implicitly. Changing algorithm,
capacity, mode, options, or sequence through configuration starts a new session.
There are no individual setters that preserve incompatible memory state.

Each new session increments an engine-local `sessionId`. Node IDs retain policy
semantics: LRU movement preserves identity, Clock replacement reuses identity,
Second Chance rotation allocates new nodes. Use the engine instance, session ID,
step number, and zero-based event index to scope visualization identifiers.
Independent engine instances have independent mutable policies and histories.

Capabilities derive from actual state: next, run, pause, resume, reset, previous
and later history, manual access, Optimal's sequence requirement, history review,
and completion. `hasMoreReferences` describes input, even if review or failure
currently disables execution. The snapshot's status and live reference position
always describe live execution; its policy/statistics describe inspected history.

## Execution examples

These examples assume imports relative to a project-root TypeScript example;
adjust paths for the consuming module.

```ts
import { SimulationEngine } from './src/features/memory-management/core/engine/SimulationEngine'
import { PlaybackController } from './src/features/memory-management/core/engine/PlaybackController'

const references = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2]
  .map((pageId) => ({ pageId }))

const fifo = new SimulationEngine({
  algorithm: 'fifo', capacity: 3, mode: 'sequence', references,
})
fifo.runAll()
console.log(fifo.getStatistics()) // 3 hits, 10 faults, 7 replacements

const lru = new SimulationEngine({
  algorithm: 'lru', capacity: 3, mode: 'sequence', references,
})
const first = lru.next()
console.log(first.before.frames, first.after.nodes, first.result.events)
lru.next()
lru.previousHistory() // inspect step 1; live execution remains at step 2
console.log(lru.snapshot().statistics.totalReferences) // 1
console.log(lru.getStatistics().totalReferences) // 2
lru.returnToInitial()
lru.returnToLatest()
lru.next() // new execution is available again
lru.reset() // empty memory, retained references, ready
lru.restart() // explicit synonym for reset, does not start playback

const manual = new SimulationEngine({
  algorithm: 'lru', capacity: 2, mode: 'manual',
})
manual.access({ pageId: 1, operation: 'write' })
manual.access({ pageId: 1 }) // read hit; dirty bit stays set
manual.access({ pageId: 2 })

const optimal = new SimulationEngine({
  algorithm: 'optimal', capacity: 3, mode: 'sequence', references,
})
optimal.runAll() // engine supplies complete future suffix on every access

const nru = new SimulationEngine({
  algorithm: 'nru', capacity: 3, options: { resetInterval: 2 },
  mode: 'sequence', references,
})
nru.runAll() // R clears before references 3, 5, 7, ...; M is preserved

const playback = new PlaybackController(lru)
playback.start() // first access after default 500 ms
playback.pause()
playback.setInterval(250)
playback.resume()
playback.stop() // pause timing and retain progress
playback.dispose()
```

## Steps, history and immutable ownership

A `SimulationStep` contains a one-based step number, zero-based sequence index
(or null in manual mode), the complete `PageAccessResult`, before/after policy
snapshots and cumulative statistics. The result already contains the resolved
request, ordered events, frame index, replacement flag, victim, decision reason
and dirty write-back information. These facts are not duplicated in parallel fields.

`SimulationSnapshot` includes configuration, status, mode, disposal flag, live
position/count, live step count, latest and inspected steps, inspected policy and
statistics, history position, remaining references and capabilities. Its
`latestStep.result.reference` is the latest live reference; `inspectedStep` is null
at position zero. `getInitialState()` retrieves initial policy state without
moving the cursor; navigating to position zero exposes zero statistics as well.

History inspection is not rollback. No policy calls, replay, statistics increments,
branching, or state restoration occur. Pause playback before navigating. Live
execution is rejected while the cursor is behind the latest step. Return to the
latest state to continue. Historical policy snapshots are educational views,
not serialized restorable policies. No arbitrary branching or undo is implemented.

The engine freezes owned policy copies and result payloads recursively. Caller
inputs are copied first. Public mutation therefore throws in strict JavaScript
(or fails through reflection); it cannot affect current or historical state.
Snapshots are detached from mutable policy nodes, frames and metadata. Adjacent
steps share the previous immutable after-snapshot as their before-snapshot;
repeated `snapshot()` reads return the same object until a transition.

## Statistics

Statistics are updated incrementally in constant time per successful access.
No history scan is needed. Ratios are numeric fractions; presentation formats them.

| Field | Definition |
| --- | --- |
| `totalReferences` | Successful processed accesses |
| `pageHits`, `pageFaults` | Resident access vs page load |
| `replacements` | Faults that evict a resident page |
| `pagesLoaded`, `diskReads` | Both equal faults in this simplified model |
| `readAccesses`, `writeAccesses` | Counts of normalized requested operations |
| `cleanEvictions`, `dirtyEvictions` | Evictions separated by the victim's modified bit |
| `diskWriteBacks` | Dirty evictions; writes to residents do not count immediately |
| `hitRatio`, `faultRatio` | Hits/total and faults/total; both zero before any access |

Total = hits + faults = reads + writes. Replacements <= faults. Clean + dirty
evictions = replacements. Write-backs = dirty evictions. Ratios sum to one after
at least one access. Loading a free frame is a fault without replacement. Reads
do not clear dirty bits. Disk operations are simulated metrics, not actual OS I/O
measurements. No execution-time or hardware-performance metrics are fabricated.

## Playback and UI integration

`PlaybackController(engine, scheduler?)` owns one pending one-shot callback.
`PlaybackScheduler.schedule(callback, delayMs)` must schedule asynchronously once
and return an idempotent cancellation function; scheduler implementations must
not throw. The provided adapter uses standard `setTimeout`/`clearTimeout`, usable
in Node or a browser. Tests use fake timers and an adversarial scheduler that
ignores cancellation to verify stale callbacks cannot execute.

`start()` is idempotent while running. `pause()` and `stop()` cancel timing and
retain progress. `resume()` requires paused sequence execution at the latest
position. `setInterval(ms)` restarts a full delay from the speed change; paused
controllers only store the new interval. `getInterval()` reports the effective
interval. A new session restores its configured interval or default. Controller
speed changes do not invalidate execution history or rewrite session configuration.

Reset, restart, sequence replacement, reconfiguration, completion and engine
or controller disposal cancel pending work. Generation and session checks protect
against canceled callbacks delivered late or twice. A single engine permits only
one attached controller; disposal releases ownership for another controller.
`attachPlayback`, `startPlayback`, and `pausePlayback` are engine/controller
integration methods; UI consumers should use `PlaybackController`. Explicit
`next()` during playback executes one access and restarts the delay; `runAll()`
during playback synchronously completes the sequence and cancels pending timing.
Playback does not support manual references. Unexpected execution failures stop
playback and are retained in `getLastError()`; a new session clears that error.

Subscriptions receive the coherent cached snapshot once per meaningful transition,
including each step in `runAll`, configuration/reset, history changes, playback
status and disposal. Repeated no-op navigation/pause does not notify. The same
listener is registered once; registering again replaces its error handler.
Subscription does not immediately invoke the listener: read `snapshot()` initially.
Listeners may read state and unsubscribe; mutations during notification throw
`reentrant-update`. Defer desired mutations until after notification returns.
Listener exceptions go to that subscription's optional `onError`; errors thrown
by either callback are isolated from other listeners and committed engine state.
Without an error handler, observer exceptions are ignored. Engine disposal clears
listeners after the final disposed snapshot; read-only queries remain available.

Phase 6 now integrates this unchanged API through `useMemorySimulator` and a
presentation session. Its injected scheduler holds playback until event animation
and final settling complete. See the feature README for the React lifecycle and
state ownership; core callbacks and capability contracts remain unchanged.

## Ordered events and logs

`step.result.events` preserves policy order exactly, including NRU reset events
before `accessed`. Zero-based event indexes are stable within each immutable step.
Events expose node relationships/identities, frame/page metadata, candidate facts,
reference-bit changes, replacements, Clock hand movement and simulated write-back.
A Clock scan with several bit clears is still one engine step and one policy call.

`createExecutionLog(step, detailed = false)` derives a concise outcome entry or
an outcome followed by all ordered detailed events. Entries carry step number,
algorithm, relevant page/frame, related victim, and either the full access result
or an event and event index. Payloads share immutable facts with the step; no
second authoritative log history is stored. `formatExecutionLog(entry)` provides
plain text for outcomes, second chances and write-backs, and a type label for
other detailed events. No HTML, icons or styling is embedded.

Before/after snapshots are complete educational states. Events are significant
operation facts; they do not promise independently complete memory snapshots after
every internal operation. In particular, a node movement event records that node's
old/new neighbors, not full snapshots of every changed neighbor. A renderer can
highlight facts and use final snapshots, but should not assume arbitrary
intermediate-state restoration. Existing event contracts were sufficient and
were not changed.

## Optimal, NRU, validation and failures

Optimal receives `references.slice(currentIndex + 1)` on **every** access, including
hits, preserving read/write operations and order. The final suffix is explicitly
`[]`. The current reference and all previous references are excluded. No suffix is
stored in history. Standard manual Optimal configuration is rejected both by the
TypeScript model and runtime validation; no substitute policy or guessed future
is used. Missing lookahead cannot arise through the validated sequence API.

NRU configuration goes through the existing factory. Resets remain based on the
number of successful accesses, before interval+1, 2*interval+1, etc.; the engine
does not manipulate R/M bits, class selection or tie-breaking.

Expected operational errors throw `SimulationError` with `code`, message and
optional cause. Codes are `invalid-configuration`, `invalid-reference`,
`invalid-history`, `invalid-state`, `invalid-interval`, `disposed`,
`reentrant-update`, and `policy-failure`. Parser errors instead return structured
issues for forms. No validation error advances execution or modifies policy,
statistics, history, previous configuration or pending playback.

An unexpected error during policy access/snapshot generation marks the session
`failed`, disables further execution and preserves the last successfully committed
public view. The live policy may already have mutated; **no rollback is claimed**.
Historical inspection remains available. Reset or valid configuration creates a
fresh policy and recovers. Such failures are distinct from expected invalid input.

## Costs and limitations

Let N be references processed, C frame capacity, E total event payload size and F
the remaining suffix length. Full history needs O(N*C + E) memory plus O(N) step
statistics and O(input length) configured references. Only one before/after boundary
snapshot per completed step is retained, plus the initial state; before snapshots
are shared with adjacent after snapshots. Manual mode has no imposed logical
reference/history limit or silent truncation, so long sessions are limited by host
memory and JavaScript collection/number limits. Large inputs require caller care.

Every access captures one complete after-snapshot (O(C)) in addition to policy
execution and event production. An already cached `snapshot()` read is O(1);
history navigation uses recorded state directly and never replays policies.
`getHistory()` copies N references, not their immutable payloads. Statistics updates
are O(1). Log generation is on demand; detailed generation resolves affected frame
metadata by scanning snapshot residents, costing up to O(events-per-step * C).

Optimal suffix generation costs O(F) time and temporary array space per access,
O(N²) total copied reference slots over a sequence. References themselves are
shared frozen values, and suffix arrays are not retained. Existing Optimal validates
O(F) input and scans up to O(C*F) for a victim; its stored trace contains O(C)
next-use evaluations, not the full future. Other policies can also emit O(C)
scan/reset events on a step. These costs are educational implementation choices;
no premature lookahead index or history pruning is introduced.

Timers express requested delays, not real-time guarantees. There is no state
restoration, branching, persistence, hardware measurement, external state library,
or hardware integration. Phase 6 implements React controls, rendering and animations
using this tested boundary without moving policy logic into components.

## Verification

Engine tests cover parsing, runtime validation, lifecycle, isolated instances,
manual reads/writes, all statistics invariants, immutable history and navigation,
Optimal suffixes, NRU boundaries, logs, subscriptions, observer failures, unexpected
policy failures and deterministic playback cancellation/disposal.

The standard sequence `7,0,1,2,0,3,0,4,2,3,0,3,2` at capacity three is checked
against every hand-worked victim and physical frame state:

| Algorithm | Hits | Faults | Replacements |
| --- | --- | --- | --- |
| FIFO | 3 | 10 | 7 |
| LRU | 4 | 9 | 6 |
| Optimal | 6 | 7 | 4 |

FIFO Belady tests reproduce 9 faults at capacity three and 10 at capacity four.
All eight policies pass repeated-page, unique-page and equivalence checks across
single steps, run-all, reset, restart, independent sessions and history inspection.
`W1,R1,R2` with FIFO/capacity one yields 1 hit, 2 faults, 1 replacement, 2 reads,
1 write, 1 dirty eviction/write-back and 2 simulated disk reads.

Run under Node 24 with `npm run typecheck`, `npm run lint`, `npm test`, and
`npm run build`. Phase 1–3 tests remain in the same suite.
