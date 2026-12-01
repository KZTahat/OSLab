# Linked list data structures

Phase 2 implements three generic lists in pure TypeScript. They have no React,
DOM, animation, page replacement, or memory-domain dependencies. No algorithm or
simulator is implemented in this phase.

## Files

```text
src/features/memory-management/core/data-structures/
├── nodes.ts
├── LinkedList.ts
├── SinglyLinkedList.ts
├── DoublyLinkedList.ts
├── CircularLinkedList.ts
├── linked-lists.test.ts
├── SinglyLinkedList.test.ts
├── DoublyLinkedList.test.ts
├── CircularLinkedList.test.ts
└── test-helpers.ts
```

Import each class directly from its file. `LinkedList<T, Node>` describes the
operations shared by all lists. It does not impose inheritance or include
doubly linked movement or circular cursor operations.

## Nodes and ownership

`SinglyLinkedNode<T>` exposes `readonly value: T` and
`readonly next: SinglyLinkedNode<T> | null`. `DoublyLinkedNode<T>` exposes the same
properties with doubly linked node types, plus
`readonly prev: DoublyLinkedNode<T> | null`. Circular lists reuse the singly
linked node interface. A circular node can have a null link when detached.

Every insertion allocates a fresh node and returns its actual object reference.
The list owns link changes through module-private mutable node types; public
methods expose the readonly interfaces. `head`, `tail`, and `size` are getter-only
properties backed by private fields. Nodes contain no indexes, IDs, frame data,
timestamps, counters, reference bits, or other memory-specific fields.

Readonly is a **TypeScript contract**, not runtime freezing. JavaScript callers
or callers bypassing types must not rewrite node links or replace values.
Object payloads remain mutable and are not cloned or deeply frozen. This keeps
the structures generic; domain-specific immutability belongs to their callers.

Duplicate values are supported. Membership and removal compare node identity,
never payload equality. A fabricated object with equal fields is not a member.
Nodes cannot be transferred or reinserted: append/prepend accept a value and
create a new node. Removing a node nulls its links and returns the same object.

## Common public API

Here, `Node` is the appropriate node interface for the selected list.

| API | Result and behavior |
| --- | --- |
| `new List<T>()` | Creates an empty list |
| `head: Node \| null` | First node, or null when empty |
| `tail: Node \| null` | Last node, or null when empty |
| `size: number` | Number of member nodes |
| `isEmpty(): boolean` | Whether size is zero |
| `append(value: T): Node` | Allocates and links a new tail |
| `prepend(value: T): Node` | Allocates and links a new head |
| `removeHead(): Node \| null` | Detaches and returns the head; null when empty |
| `removeTail(): Node \| null` | Detaches and returns the tail; null when empty |
| `remove(node: Node): Node \| null` | Removes that exact member, or returns null without changes |
| `find(predicate: (value: T, node: Node) => boolean): Node \| null` | First matching node from the head, or null |
| `traverse(): IterableIterator<Node>` | Forward traversal of live node references |
| `clear(): void` | Detaches every node and restores the empty state |
| `toArray(): T[]` | Fresh shallow snapshot of values in forward order |

Finding a value is distinct from removing an already-known node. Retain the node
returned by insertion when later operations need identity or constant-time
doubly linked removal/movement. `null` and `undefined` can themselves be payloads;
an absent result is represented by a null **node**, not an ambiguous payload.

Foreign, fabricated, previously removed, and cleared nodes cannot change the
list through its APIs. Empty removals return null. Clearing an empty list is a
no-op, and a cleared list can be reused. Search predicates are called only for
existing nodes; exceptions thrown by a predicate propagate to the caller.

## Singly linked list

A singly linked list is a linear chain with one forward link per node:

```text
head -> A -> B -> C -> null
                 tail
```

The list maintains private head, tail, and size fields. A nonempty singleton has
`head === tail` and `head.next === null`. For all nonempty lists,
`tail.next === null`; exactly `size` distinct nodes are reachable from head.
The empty state is `size === 0`, `head === null`, and `tail === null`.

Append uses the stored tail, prepend updates head, and removing head advances
head. Removing any other node must find its predecessor by following links.
Removing the tail consequently takes linear time even when the tail is known.
Removing the final node resets both endpoints. All removed nodes have null next
links, so external handles do not retain the remaining chain.

The implementation is small and needs only one link per node. Its limitations
are one-way traversal and linear predecessor searches. It can support future
FIFO, LFU, MFU, Optimal, Second Chance, and NRU policies; policy-specific scans,
metadata, tie breaking, and eviction rules are not part of this generic list.

```ts
import { SinglyLinkedList } from '../src/features/memory-management/core/data-structures/SinglyLinkedList'

const list = new SinglyLinkedList<string>()
const first = list.append('A')
const second = list.append('B')
list.prepend('start')

for (const node of list.traverse()) {
  console.log(node.value, node.next)
}

list.remove(first) // Returns the same first node, now detached.
list.removeTail() // Returns second.
console.log(second.next) // null
console.log(list.toArray()) // ['start']
```

## Doubly linked list

A doubly linked list stores both forward and backward links:

```text
null <- A <-> B <-> C -> null
       head        tail
```

Its endpoint invariants are `head.prev === null` and `tail.next === null`.
For adjacent nodes, `node.next.prev === node` and `node.prev.next === node`
whenever the corresponding link exists. Forward and backward traversal visit
the same `size` distinct nodes in opposite orders. A singleton has both links
null; empty state has null head/tail and size zero.

A private `WeakMap` maps each public node handle to its internal mutable node.
This permits membership checking without traversal or unsafe casts. It is an
ownership lookup, not ordered storage: insertion, unlinking, movement, and
traversal all use actual next/prev references.

| Additional API | Result and behavior |
| --- | --- |
| `moveToHead(node): boolean` | Relinks the same member at head; false for a nonmember |
| `moveToTail(node): boolean` | Relinks the same member at tail; false for a nonmember |
| `traverseBackward(): IterableIterator<DoublyLinkedNode<T>>` | Visits tail to head |

Moving a member preserves its identity, value, membership, and list size.
Moving an endpoint to its existing position, including a singleton, returns
true without mutation. Removal detaches both links and deletes membership.
Clearing detaches every link and replaces the ownership map.

This list supports efficient future LRU recency updates when a node handle is
already known. Its tradeoffs are two references per node and the extra ownership
lookup storage. Finding a node by value still requires a linear search.

```ts
import { DoublyLinkedList } from '../src/features/memory-management/core/data-structures/DoublyLinkedList'

const list = new DoublyLinkedList<string>()
const first = list.append('A')
const middle = list.append('B')
list.append('C')

list.moveToHead(middle)
console.log(list.head === middle) // true: identity is preserved.
console.log(list.toArray()) // ['B', 'A', 'C']
list.moveToTail(first)

for (const node of list.traverseBackward()) {
  console.log(node.value) // A, C, B
}

list.remove(middle)
console.log(middle.next, middle.prev) // null, null
console.log(list.moveToHead(middle)) // false: no longer a member.
```

## Circular linked list

A circular list is a singly linked ring. Its private head and tail establish a
consistent starting point and order even though links have no null endpoint:

```text
head -> A -> B -> C (tail)
        ^        |
        +--------+
```

For every nonempty list, **`tail.next === head`**. A singleton points to itself.
Exactly `size` distinct nodes form the ring; following `size` links from head
returns to head. The empty state has null head/tail and size zero.

Prepend reconnects the old tail to the new head. Removing head also reconnects
tail to the new head; removing tail links its predecessor back to head. Removing
the last node resets both endpoints and breaks its self-reference.

`getNext(node: SinglyLinkedNode<T>): SinglyLinkedNode<T> | null` returns the next
member in O(1), wrapping tail to head. A private `WeakSet` validates ownership.
Foreign, fabricated, removed, or cleared handles return null. The list never
maintains a policy cursor itself; callers own and update their cursor.

Traversal captures size when iteration begins and yields at most that many
nodes. Search and snapshot conversion use this bounded traversal. Removal
search and clearing also have explicit size bounds, so none rely on reaching a
null link to terminate.

The ring is useful for a future Clock policy and repeated cycling. Limitations
include forward-only links and linear predecessor searches. The caller must
repair its cursor if it removes the referenced node or clears the list. No
reference bits, Clock hand policy, or replacement decisions are implemented.

```ts
import { CircularLinkedList } from '../src/features/memory-management/core/data-structures/CircularLinkedList'

const list = new CircularLinkedList<string>()
const first = list.append('A')
const second = list.append('B')

console.log(list.getNext(second) === first) // true: wraps around.

for (const node of list.traverse()) {
  console.log(node.value) // A, B exactly once.
}

const nextCursor = list.getNext(first) // Save before removing the cursor node.
list.remove(first)
console.log(nextCursor === second, second.next === second) // true, true
list.clear()
console.log(list.getNext(second)) // null: the saved node is no longer a member.
```

## Time and space complexity

Let `n` be the number of nodes. WeakMap/WeakSet operations use the conventional
expected O(1) lookup model; these are not language-level worst-case guarantees.
Predicate execution is assumed O(1); add its actual cost otherwise.

| Operation | Singly | Doubly | Circular |
| --- | --- | --- | --- |
| Construct an empty list | O(1) | O(1) | O(1) |
| Read head/tail/size; isEmpty | O(1) | O(1) | O(1) |
| Append; prepend | O(1) | O(1) | O(1) |
| Remove head | O(1) | O(1) | O(1) |
| Remove tail | O(n) | O(1) | O(n) |
| Remove known head by identity | O(1) | O(1) | O(1) |
| Remove known non-head member | O(n) | O(1) | O(n) |
| Reject a foreign/removed node | O(n) | O(1) | O(1) |
| Find by predicate | O(n) worst case | O(n) worst case | O(n) worst case, one lap |
| Traverse all nodes forward | O(n) | O(n) | O(n), one lap |
| Traverse all nodes backward | Not supported | O(n) | Not supported |
| Move a known member to head/tail | Not supported | O(1) | Not supported |
| Advance cursor with getNext | Not supported | Not supported | O(1) |
| Clear, detaching all links | O(n) | O(n) | O(n) |
| Create value snapshot | O(n) | O(n) | O(n) |

All lists require O(n) node storage, excluding payload-owned memory. Singly
linked lists add O(1) list metadata; doubly and circular lists also use O(n)
ownership lookup storage. Insertions allocate one O(1) node. Removals, movements,
searches, and clear use O(1) auxiliary space. Iterators use O(1) space and O(1)
per next call. `toArray()` allocates O(n) output space. Creating an iterator is
O(1); the O(n) traversal cost is paid when it is consumed.

Clear intentionally takes linear time so retained nodes no longer link to each
other. Dropping just the endpoints would be faster but would not provide this
detachment contract.

## Traversal, mutation, and snapshots

Iterators yield live nodes, not frozen snapshots. They begin observing the list
on the first `next()` call, as JavaScript generators do. Once iteration starts,
a structural insertion, removal, clear, or effective movement invalidates it.
Resuming it throws `Error('List changed during traversal or search')`, including
after yielding the last node. Failed removals, reads, and no-op movements do not
invalidate iteration. A completed iterator stays completed.

Search performs the same version check after every predicate call, including a
predicate that returns true. Predicates must not structurally modify the list.
Detected mutations are **not rolled back**: the attempted list operation has
already completed, and the list remains structurally valid. Breaking out of
iteration before modifying a list is supported. For mutation-heavy operations,
collect the relevant node handles first or use explicit endpoint operations.

`toArray()` returns a new array of values. Editing that array does not edit list
order; later list changes do not edit earlier snapshots. Object values are
shared references, so payload mutations remain visible in both places. For
visualization, inspect `head`, `tail`, `size`, `next`, and `prev`, or collect
`Array.from(list.traverse())`. Collected node handles still have live links; a
consumer needing an immutable historical graph must copy its own graph metadata.

## Verification

The tests check actual object identities and next/prev references, not only
value arrays. A bounded structural helper verifies endpoints, size, traversal
identity, and each link after operations. Circular tests verify self-links,
tail-to-head links, and exactly one-lap termination. Doubly linked tests verify
both directions and identity-preserving movement. Deterministic operation
sequences compare against independent array models used only in tests.

Coverage includes empty and singleton transitions, all removal positions,
duplicate values, invalid membership, generic primitives and objects, shallow
snapshots, clearing/reuse, and traversal/search mutation behavior. Existing
application route tests continue to run. No coverage-percentage tooling or new
dependencies were added.

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

Phase 3 now uses these unchanged lists in eight page replacement policies; see
the [algorithm guide](page-replacement-algorithms.md). Domain models and policy
logic live outside the generic structures. Simulation and visualization remain
pending.
