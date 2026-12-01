import { SinglyLinkedList } from '../data-structures/SinglyLinkedList'
import type { SinglyLinkedNode } from '../data-structures/nodes'
import type { PolicyMetadata } from '../models/PolicySnapshot'
import { PolicyBase } from './PolicyBase'
import type { PageSlot, Victim } from './PolicyBase'

export class FIFO extends PolicyBase<SinglyLinkedNode<PageSlot>> {
  readonly id = 'fifo'
  readonly displayName = 'First In, First Out'

  constructor(capacity: number) {
    super(capacity, new SinglyLinkedList<PageSlot>())
  }

  getMetadata(): PolicyMetadata {

    return { kind: this.id }
  }

  protected selectVictim(): Victim<SinglyLinkedNode<PageSlot>> {
    const node = this.requireHead()

    return { node, reason: { kind: 'oldest-loaded', loadedAt: node.value.page.loadedAt } }
  }
}
