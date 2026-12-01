# Page replacement algorithms

Phase 3 implements eight interchangeable, React-independent policies on the
Phase 2 linked lists. The simulation engine, playback, history, aggregate
statistics, controls, animations, and integrated educational UI remain pending.
This guide describes implemented behavior; none of these policies performs I/O.

## Organization and public API

```text
core/
├── data-structures/                # Unchanged Phase 2 implementations and tests
├── models/
│   ├── Page.ts                     # Identity, references, residents, frames, validation
│   ├── PageAccessResult.ts         # Results, decisions, ordered educational events
│   └── PolicySnapshot.ts           # Serializable state, node links, policy metadata
├── algorithms/
│   ├── PageReplacementPolicy.ts    # Common contract and Optimal execution context
│   ├── PolicyBase.ts               # Shared memory semantics and copied public views
│   ├── FIFO.ts
│   ├── LRU.ts
│   ├── LFU.ts
│   ├── MFU.ts
│   ├── frequencySelection.ts       # Shared min/max scan, with explicit mode
│   ├── Optimal.ts
│   ├── SecondChance.ts
│   ├── Clock.ts
│   ├── NRU.ts
│   ├── algorithmRegistry.ts
│   ├── test-helpers.ts
│   ├── policies.test.ts
│   ├── academic.test.ts
│   └── <policy>.test.ts            # Eight dedicated policy test files
└── engine/
    └── .gitkeep                    # Reserved for Phase 4
```

Import classes or types directly from their files. There is no barrel module.
The registry provides identifiers, names, structure requirements, configuration
and lookahead requirements, and independent default factories. `createPolicy`
accepts a discriminated configuration; only NRU accepts `options`.

```ts
import { createPolicy } from '../src/features/memory-management/core/algorithms/algorithmRegistry'

const policy = createPolicy({ algorithm: 'lru', capacity: 3 })
const loaded = policy.access({ pageId: 7 }) // Read is the default.
const hit = policy.access({ pageId: 7, operation: 'write' })
const state = policy.snapshot()

console.log(loaded.kind, hit.kind, state.frames)
policy.reset()
```

| API | Behavior |
| --- | --- |
| `id`, `displayName`, `capacity` | Policy identification and immutable configuration |
| Constructor / `createPolicy(configuration)` | Initialize an empty instance with valid capacity |
| `access(reference, context?)` | Process one reference and return a detached result with ordered events |
| `reset()` | Clear residents, frames, lookup, counters, identities, and hand; retain capacity and NRU interval |
| `getResidentPages()` | Copy residents in linked list order |
| `getFrames()` | Copy physical frames, including empty entries |
| `getOrdering()` | Copy node identities and relationships in linked order |
| `getMetadata()` | Copy policy-specific metadata |
| `snapshot()` | Copy all of the above with capacity and logical sequence |

There is no live list, node, frame, or resident-page handle in this public API.

## Domain and shared semantics

`PageId` names the numeric virtual-page identity throughout the core. It is a
TypeScript alias, not a branded number; runtime validation enforces non-negative
safe integers. A future process-aware identity can be introduced at this boundary;
there is no process management now. `PageReference` carries `pageId` and optional
`operation: 'read' | 'write'`. Results always include the resolved operation.

A `ResidentPage` records page ID, physical frame index, `loadedAt`,
`lastAccessAt`, `frequency`, `referenced` (R), and `modified` (M). Logical access
sequences start at 1 and advance only for successful accesses. Frequency starts
at 1 and counts accesses during the current residency, including in policies
that do not use it for victim selection. Reads never clear M; writes set it.
All accesses set R. Eviction followed by a later reload starts fresh metadata.

Each node holds a `PageSlot` containing the authoritative resident object. The
frame array references that same object rather than duplicating its metadata.
A page-to-node Map provides expected O(1) lookup for every policy. Only actual
linked nodes determine order and victim scans. Arrays hold frames, input
lookahead, copied output, and traces; they do not implement resident ordering.

On a hit, update access metadata, set R, set M on writes, and preserve the frame.
On a fault, fill the lowest empty frame or reuse the victim's frame. Since the
API has no unload operation, empty frames form a contiguous suffix and the next
empty index is the resident count. This avoids scanning all frames on insertion.
LRU movement and Second Chance queue rotation never change physical placement.

`PageAccessResult` distinguishes three states:

- `kind: 'hit', replacement: false`, with the updated `page`.
- `kind: 'fault', replacement: false`, with the `loaded` page.
- `kind: 'fault', replacement: true`, with `loaded`, `evicted`, a structured
  `decision`, and `writeBackRequired` equal to the victim's M bit.

All states include reference, sequence, frame index, and events. Write-back is
reported only; no simulated storage or real disk operation is performed.

### Validation and failure behavior

Capacity must be a positive safe integer no greater than the JavaScript array
length limit (2^32 - 1); real allocation still depends on available host memory.
Page IDs must be non-negative safe integers, and operations must be read/write.
Only an omitted or `undefined` operation defaults to read; `null` is invalid.
NRU intervals must be positive safe integers. Invalid numeric values raise
`RangeError`; malformed objects, operations, unknown algorithm identifiers,
unknown configuration keys, and unsupported options raise `TypeError`.

Optimal additionally validates every reference in the supplied future suffix,
even on a hit or when a frame is empty. All input checks finish before resetting
bits, advancing the sequence, or changing any policy state. The sequence cannot
advance beyond `Number.MAX_SAFE_INTEGER`; reset before exhausting that range.
Non-Optimal policies ignore execution context because they are online policies.
Inputs are ordinary data objects, not untrusted proxies or effectful getters.

## FIFO — First In, First Out

FIFO evicts the resident loaded earliest. It uses a `SinglyLinkedList` in load
order: head is oldest and tail is newest. Hits update metadata without movement.
Faults append a new tail, first removing the head when full. Unique logical load
sequences determine the victim; no secondary tie-break is needed.

```text
hit(page): update metadata; preserve order
fault(page):
    if full: victim = head; remove head
    append new resident in the free or victim frame
```

Decision reason: `oldest-loaded`, including the victim's load sequence. Node
removal/insertion events and snapshot head/tail describe the queue. For capacity
3 and `1,2,3,1,4`, the last access evicts 1 despite the recent hit.

Advantages: simple, predictable, constant work per access. Disadvantages: ignores
locality and can evict frequently used pages. Academic limitation: FIFO is not a
stack algorithm and can exhibit Belady's anomaly (more frames, more faults).
Lookup, updates, victim choice, unlinking, insertion, and trace production are
expected O(1); policy storage is O(C), as detailed in the complexity table.

## LRU — Least Recently Used

LRU evicts the oldest last-access sequence. A `DoublyLinkedList` stores least to
most recently used, with LRU at head and MRU at tail. The lookup Map retains the
actual node handle. Hits call the existing `moveToTail()` on that same node;
new loads append; full faults remove the head. Unique access sequences eliminate
recency ties. Frame positions and load sequences are unaffected by movement.

```text
hit(page): update metadata; move existing node to tail
fault(page):
    if full: victim = head; remove head
    append new resident as MRU
```

Decision reason: `least-recent`, including last-access sequence. Movement events
contain before/after node relationships, preserving the node ID. Positions are
expressed by neighbor IDs, not numeric ranks; this keeps hits O(1). In capacity
3, `1,2,3,1,4` evicts 2 and leaves physical frames `[1,4,3]`.

Advantages: exploits temporal locality and has the stack property in the classic
equal-size page model. Disadvantages: updates order on every hit and requires
backward links and a lookup Map. Academic limitation: exact per-access LRU may
be costly in a real OS; this is a logical simulator, not a hardware design.
All access operations and their traces are expected O(1); storage is O(C).

## LFU — Least Frequently Used

LFU chooses the smallest residency frequency. A `SinglyLinkedList` retains load
order. Loads start at frequency 1; hits increment it without moving nodes. On a
full fault, scan links, select the minimum, complete traversal, remove that node,
and append the requested page. Equal minima use the earliest load sequence.

```text
hit(page): increment frequency and update access metadata
fault(page):
    if full:
        scan residents for minimum (frequency, loadedAt)
        remove selected node after the scan
    append new resident with frequency = 1
```

The `lowest-frequency` decision includes frequency and whether FIFO tie-breaking
was needed. Events expose every candidate's frequency; hit metadata exposes old
and new counters. Metadata reports the current minimum. For capacity 3 and
`1,2,3,1,4,2,5`, victims are `2,3,4`.

Advantages: protects pages repeatedly used within their residency. Disadvantages:
old counts can protect pages whose active period ended; victim scans are linear.
Academic limitation: no aging and no historical counters across eviction. Reloads
start at 1, unlike variants that preserve lifetime frequency. Hit O(1), full
fault and trace O(n), storage O(C); arbitrary singly linked removal is O(n).

## MFU — Most Frequently Used

MFU chooses the largest residency frequency, using the same singly linked load
order and counter semantics as LFU. Hits increment counters; loads start at 1.
Equal maxima select the earliest load. Full faults scan first, then remove and
append. The explicit maximum mode of `frequencySelection` distinguishes this
policy from LFU while sharing the traversal and FIFO tie handling.

```text
hit(page): increment frequency and update access metadata
fault(page):
    if full:
        scan for maximum frequency; break ties by earliest loadedAt
        remove selected node after the scan
    append new resident with frequency = 1
```

The `highest-frequency` decision and candidate events expose the maximum and
ties; metadata reports the current maximum. Capacity 3 with `1,2,3,1,4,2,5`
evicts `1,2`, unlike LFU's `2,3,4`.

Advantage: gives recently loaded, low-frequency pages time to establish usage.
Disadvantage: can evict the hottest page. Academic limitation: its rationale
assumes a high-count page may have completed its active period; this is not a
general guarantee about workloads. No aging or historical counts are retained.
Hit O(1), full fault and trace O(n), storage O(C).

## Optimal — OPT

Optimal evicts the page whose next use is farthest in the future, treating no
future use as farther than every finite distance. Its `SinglyLinkedList` stores
load order. Hits update metadata without changing order. Full faults evaluate
every resident's next use, select a victim, remove it, and append the new page.
Multiple never-again pages use FIFO. Finite next-use positions cannot tie for
distinct page IDs in a single reference stream.

The context is mandatory on **every access**:

```ts
const policy = createPolicy({ algorithm: 'optimal', capacity: 3 })
const references = [7, 0, 1, 2, 0]

for (const [index, pageId] of references.entries()) {
  policy.access({ pageId }, {
    futureReferences: references.slice(index + 1).map((future) => ({ pageId: future })),
  })
}
```

The suffix starts strictly after the current access. Position 0 means the next
reference; `[]` explicitly declares the final access. Missing context never
means an empty future. The caller must supply a complete, truthful suffix; the
policy cannot verify knowledge of the real future. It neither stores nor mutates
the context. Phase 4 will provide it.

```text
validate all future references before mutating state
hit(page): update metadata
fault(page):
    if full:
        for each resident: find first matching page in future suffix
        choose largest next-use distance (missing = infinity), then FIFO
        remove victim after traversal
    append requested page
```

`future-evaluated` events expose each next use; `null` represents never again,
so output stays JSON-compatible. The `farthest-future` decision explains the
selection and tie. With residents `[1,2,3]`, a fault on 4 and future `[1,3,2]`
evicts 2. With future `[1,3]`, it also evicts 2, now because it never returns.

Advantage: minimizes faults for the known sequence in the classic fixed-capacity,
equal-size demand-paging model, so it is a theoretical comparison baseline.
Disadvantage and academic limitation: arbitrary online requests cannot provide
future knowledge. It optimizes fault count, not dirty-write cost. This simple
implementation scans the suffix separately for each resident: O(n(F+1)) victim
selection, plus O(F) validation on every access and O(n) singly linked removal.
Space is O(C) policy state and O(n) decision output; caller-owned suffix is O(F).

## Second Chance

Second Chance approximates recency using a FIFO queue and reference bits in a
`SinglyLinkedList`. Hits set R without movement. New loads append with R=1.
When full, repeatedly inspect the head: R=0 is the victim; otherwise clear R,
remove that head, and append the **same resident holder** at the tail.

```text
hit(page): set R = 1 and update access metadata
full fault:
    while head.R == 1:
        clear head.R
        remove head and append its existing holder
    remove head (R == 0)
    append new resident with R = 1 in victim frame
```

Queue order supplies deterministic selection, including after rotation; it is
no longer necessarily original load order. Each rotation creates a new generic
node, updates the lookup Map, and preserves the resident object, frequency, load
sequence, dirty bit, and physical frame. It never emits a page-load event for a
rotation. At most n bits are cleared and n+1 candidates inspected, so replacement
terminates even with all bits initially set. An all-zero queue evicts immediately.

Events record each inspection and its original bit, clearing, removed/inserted
node IDs, second chance, and final `reference-bit-zero` decision. For capacity 3
and `1,2,3,1,4,2,5`, the replacements evict 1, then 3; the second search inspects
2 (R=1), then 3 (R=0).

Advantages: approximates recency using one bit and simple operations.
Disadvantages: a replacement may rotate the entire queue and allocate several
nodes. Academic limitation: R is a coarse indicator, not an exact access order.
Hit O(1); replacement and trace O(n); policy storage O(C), temporary rotation
allocations O(n). No active traversal is structurally mutated.

## Clock

Clock represents the same second-chance rule with a `CircularLinkedList` and a
hand pointing at the next candidate. New loads and hits set R. During partial
filling, the hand remains at the first loaded page; hits do not move it. Full
faults clear R=1 candidates and advance via `getNext()`. The first R=0 candidate
is replaced in place; the hand then advances once.

```text
hit(page): set R = 1 and update access metadata
full fault:
    while hand.page.R == 1:
        clear hand.page.R
        hand = next(hand)
    hand.holder.page = new resident in that frame, R = 1
    hand = next(hand)
```

The node's readonly `value` is never reassigned. Its mutable `PageSlot.page`
payload is replaced instead. This preserves circular node identity, position,
and frame association without adding a generic list API or casting away readonly.
Frames and the page-to-node Map are updated to reference the new resident.

The hand is null when empty. Singleton rings point back to themselves and handle
replacement with the same bounded n+1 inspection rule. Events expose inspections,
bit clearing, every hand transition, node reuse, and the victim; snapshots expose
ring links and current hand ID. Hand IDs before/after an access can be obtained
from snapshots and its transition events. The example and victims match Second
Chance above. Circular order differs from the queue's rotated order; physical
frame states and victim choices agree under these initial-state conventions.

Advantages: avoids queue-node churn and approximates recency compactly.
Disadvantages: may scan a full lap. Academic limitation: one R bit does not encode
precise recency; no enhanced dirty-aware Clock variant is implemented.
Hit O(1), replacement/trace O(n), each hand step and in-place install O(1),
policy storage O(C). No live traversal spans structural changes.

## NRU — Not Recently Used

NRU groups residents by R and M using `class = 2R + M`:

| Class | R | M | Meaning |
| --- | --- | --- | --- |
| 0 | 0 | 0 | Not recently referenced, clean |
| 1 | 0 | 1 | Not recently referenced, dirty |
| 2 | 1 | 0 | Recently referenced, clean |
| 3 | 1 | 1 | Recently referenced, dirty |

The `SinglyLinkedList` remains in load order. All accesses set R; writes set M;
reads preserve M. Full faults scan for the lowest non-empty class, breaking ties
by earliest load, then remove the victim and append the requested page.
**This is a deterministic educational NRU variant.** Traditional NRU commonly
selects randomly within the lowest class; no random selection is implemented.

`new NRU(capacity, { resetInterval: 4 })` uses the default interval of four
successful references. Immediately **before** accesses 5, 9, 13, etc., clear all
resident R bits, preserving M. Then process the current reference, setting its
R bit. Interval 1 clears before every access after the first. Invalid accesses
never count toward the interval or trigger a reset. Resetting the policy restarts
this schedule but retains the configured interval. No timers are used.

```text
validate input
if processed > 0 and processed % interval == 0:
    clear every resident R bit (preserve M)
process hit by setting R and, on write, M
on full fault:
    scan for minimum (class, loadedAt)
    remove victim after traversal
load new page with R = 1 and M determined by operation
```

Metadata exposes classes, configured interval, and `nextResetBefore`. Events
expose reset boundaries, changed bits, candidate classes, and the
`lowest-nru-class` decision with FIFO tie information. With capacity 4, load
`1R,2W,3R,4W`, then access `3R,4R`. The classes of pages 1–4 are respectively
0,1,2,3. Faults on 5 and 6 select pages 1 and 2 in that order, the second dirty.

Advantages: low-cost metadata and explicit dirty-page distinction.
Disadvantages: reset intervals coarsely approximate recency; class 1 is preferred
over class 2 even though it needs write-back. Academic limitations: interval is
measured in references rather than clock ticks, and FIFO replaces randomized
class selection. Ordinary hits O(1), reset hits O(n), full faults/traces O(n),
policy storage O(C). Retrieving class metadata is O(n).

## Decision information and snapshots

Events are discriminated data unions in significant-operation order: access,
hit/fault, metadata change, free frame, candidate evaluations, bit changes,
queue/node/hand changes, victim selection, eviction, optional write-back, and
loading. NRU reset events precede the current `accessed` event. Only relevant
policy events are emitted. A metadata update includes full before/after page
copies, exposing frequency and dirty-bit transitions without a second counter
state. Replacement reasons are typed facts, not UI text or styling instructions.

Snapshots include capacity, sequence, copied frames and residents, head/tail,
ordered node IDs, next IDs, previous IDs for LRU, and policy-specific metadata.
Residents provide counters and R/M bits; metadata adds frequency extrema, NRU
classes/scheduling, or the Clock hand. Optimal's next-use evaluations belong to
the access result because they require that access's future context, not persistent
state. A result's selected victim supplies the pre-eviction details.

Node IDs are allocated from actual node handles in a WeakMap. They are local to
an instance and a run; reset restarts IDs for deterministic replay. LRU preserves
IDs when moving; Clock preserves them when replacing a page; Second Chance
allocates new IDs on rotation and explicitly associates old/new IDs in events.
Cross-run or cross-policy identity requires a future engine run identifier.

All memory metadata is explicitly copied rather than relying on shallow generic
list snapshots. Public views are readonly in TypeScript and detached at runtime,
not deeply frozen. Even an untyped consumer changing a returned copy cannot
change the policy. Subsequent accesses, resets, rotations, and replacement cannot
change previously returned output. Node links use scalar IDs, not circular object
references. The policy retains no history, results, UI state, or playback system.

## Complexity accounting

Let C be frame capacity, n the current resident count (n <= C), and F the supplied
future suffix length. Map and ownership lookups are expected O(1), not guaranteed
language-level worst-case bounds. References and resident fields have fixed size.

| Policy | Page lookup | Hit metadata/order update | Victim selection when full | Remove/install | Overall hit | Overall full fault, including trace |
| --- | --- | --- | --- | --- | --- | --- |
| FIFO | O(1) | O(1) | O(1) | O(1) endpoints | O(1) | O(1) |
| LRU | O(1) | O(1) moveToTail | O(1) | O(1) endpoints | O(1) | O(1) |
| LFU | O(1) | O(1) | O(n) | O(n) removal, O(1) append | O(1) | O(n) |
| MFU | O(1) | O(1) | O(n) | O(n) removal, O(1) append | O(1) | O(n) |
| Optimal | O(1) | O(1) | O(n(F+1)) | O(n) removal, O(1) append | O(F+1) validation | O(F + n(F+1)) |
| Second Chance | O(1) | O(1) | O(n), <= n+1 inspections | O(1) per rotation/removal/append | O(1) | O(n) |
| Clock | O(1) | O(1) | O(n), <= n+1 inspections | O(1) in-place replacement | O(1) | O(n) |
| NRU | O(1) | O(1), plus O(n) on reset | O(n) | O(n) removal, O(1) append | O(1), O(n) at reset | O(n) |

Empty-frame faults are O(1), except Optimal's O(F+1) validation and NRU's O(n)
periodic reset. Optional context construction (such as caller `slice`/`map`) is
additional caller work. Optimal's scan implementation deliberately favors
readability over a precomputed future-position index.

Each policy uses O(C) persistent space: O(C) frame slots and O(n) nodes, resident
objects, lookup entries, and live node identities. Doubly and circular lists also
keep their existing O(n) ownership structures. No historical frequency or trace
storage grows with the number of accesses. WeakMap keys do not keep removed nodes
alive. Second Chance may allocate O(n) temporary replacement nodes per full fault.

Trace production costs O(1) time/output space for FIFO/LRU and ordinary hits;
O(n) for frequency scans, Optimal candidate results, Second Chance/Clock scans,
and NRU scans/resets. Optimal's lookahead scanning cost is separate from its
O(n) trace output; caller-owned references occupy O(F). An access does not
implicitly generate a complete snapshot.

`getResidentPages()` and `getOrdering()` cost O(n) time and output space;
`getFrames()` costs O(C). `getMetadata()` costs O(n) for LFU/MFU extrema and NRU
classes, otherwise O(1). Complete snapshots cost O(C+n) time and output space
for every policy. Constructor costs O(C); reset costs O(C+n), including generic
node detachment. These costs must be included when a future UI requests a
snapshot after every access; a constant-time FIFO/LRU access alone does not make
snapshot-driven rendering constant time.

## Verification

Colocated Vitest tests cover shared semantics, invalid input atomicity, dirty
write-back, snapshot/result isolation, deterministic reset/replay, separate
instances, stable frames, map lookup behavior, node links, policy events, all
four NRU classes, boundaries, and single-frame behavior. Existing generic list
and application tests remain part of the same suite.

For `7,0,1,2,0,3,0,4,2,3,0,3,2` with three frames, tests check **every** victim
and physical frame state against hand-worked literals, as well as these totals:

| Algorithm | Hits | Faults | Replacements |
| --- | --- | --- | --- |
| FIFO | 3 | 10 | 7 |
| LRU | 4 | 9 | 6 |
| Optimal | 6 | 7 | 4 |

Belady's string `1,2,3,4,1,2,5,1,2,3,4,5` gives FIFO 9 faults with three frames
and 10 with four. All policies produce 1 fault/4 hits/0 replacements for five
repeated accesses and 6 faults/0 hits/3 replacements for six unique pages with
capacity three. The other policies have hand-worked variant examples described
above, independent of implementation-generated expectations.

For every reference string of length 0–5 over pages `{0,1,2}` (364 strings), at
capacities 1, 2, and 3, tests compare Optimal to an independent brute-force
oracle enumerating all eviction choices. They also verify Optimal has no more
faults than every other policy and that Clock and Second Chance have identical
victim traces and final physical frames. Invariant checks run after each access
in the shared deterministic workloads and hand-worked reference tests.

Run with Node 24 or newer:

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

No dependency additions or Phase 2 data-structure changes were needed. Phase 4
can integrate these policies into a simulation engine responsible for reference
sequences, Optimal context, aggregate statistics, execution state, and history.
Rendering, animations, and educational interfaces remain later work.
