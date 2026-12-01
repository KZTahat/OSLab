import { SinglyLinkedList } from '../data-structures/SinglyLinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import type { PolicyEvent } from '../models/PageAccessResult'
import type { AccessContext } from './PageReplacementPolicy'
import type { PolicyMetadata } from '../models/PolicySnapshot'
import { PolicyBase } from './PolicyBase'
import type { PageSlot, Victim } from './PolicyBase'

export class SecondChance extends PolicyBase<SinglyLinkedNode<PageSlot>> {
  readonly id = 'second-chance'
  readonly displayName = 'Second Chance'

  constructor(capacity: number) {
    super(capacity, new SinglyLinkedList<PageSlot>())
  }

  getMetadata(): PolicyMetadata {

    return { kind: this.id }
  }

  protected selectVictim(
    _context: AccessContext | undefined,
    events: PolicyEvent[],
  ): Victim<SinglyLinkedNode<PageSlot>> {
    // Explicit endpoint operations: never mutate during a live list traversal.
    // At most n bits can be cleared before the next inspected head has R = 0.
    for (let inspected = 0; inspected <= this.list.size; inspected += 1) {
      const node = this.requireHead()
      const page = node.value.page
      const before = this.describeNode(node)
      events.push({ type: 'candidate-inspected', pageId: page.pageId, nodeId: before.nodeId, referenced: page.referenced })

      if (!page.referenced) {
        return { node, reason: { kind: 'reference-bit-zero' } }
      }

      page.referenced = false
      events.push({ type: 'reference-cleared', pageId: page.pageId, cause: this.id })
      this.list.removeHead()
      const rotated = this.list.append(node.value)
      this.lookup.set(page.pageId, rotated)
      const after = this.describeNode(rotated)
      events.push({ type: 'node-removed', node: before })
      events.push({ type: 'node-inserted', node: after })
      events.push({ type: 'second-chance', pageId: page.pageId, removedNodeId: before.nodeId, insertedNodeId: after.nodeId })
    }

    throw new Error('Second Chance failed to find an unreferenced page')
  }
}
