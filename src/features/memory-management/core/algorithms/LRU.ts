import { DoublyLinkedList } from '../data-structures/DoublyLinkedList'
import type { DoublyLinkedNode } from '../data-structures/nodes'
import type { PolicyEvent } from '../models/PageAccessResult'
import type { PolicyMetadata } from '../models/PolicySnapshot'
import { PolicyBase } from './PolicyBase'
import type { PageSlot, Victim } from './PolicyBase'

export class LRU extends PolicyBase<DoublyLinkedNode<PageSlot>> {
  readonly id = 'lru'
  readonly displayName = 'Least Recently Used'
  #recency: DoublyLinkedList<PageSlot>

  constructor(capacity: number) {
    const list = new DoublyLinkedList<PageSlot>()
    super(capacity, list)
    this.#recency = list
  }

  getMetadata(): PolicyMetadata {

    return { kind: this.id }
  }

  protected onHit(node: DoublyLinkedNode<PageSlot>, events: PolicyEvent[]): void {
    if (node === this.#recency.tail) {
      return
    }

    const before = this.describeNode(node)
    this.#recency.moveToTail(node)
    events.push({ type: 'node-moved', before, after: this.describeNode(node) })
  }

  protected selectVictim(): Victim<DoublyLinkedNode<PageSlot>> {
    const node = this.requireHead()

    return { node, reason: { kind: 'least-recent', lastAccessAt: node.value.page.lastAccessAt } }
  }
}
